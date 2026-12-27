import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatRupee } from "@/lib/money";
import { getActiveSessionForTable, getTableRowByNumber } from "@/lib/dbHelpers";
import { getServerStaffSession } from "@/lib/authSession";

// POST /api/bills/settle -> STRICT Cashier/Admin-only settlement endpoint
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      tableNumber,
      paymentMethod,
      payments,
      applyServiceCharge = false,
      discountPaise = 0,
      discountReason,
      staffPin,
      totalAmountPaise,
    } = body;

    const validMethods = ["CASH", "UPI_QR", "CARD", "ONLINE"];
    const hasSplitPayments = Array.isArray(payments) && payments.length > 0;
    const normalizedPayments: Array<{ method: string; amountPaise: number }> = hasSplitPayments
      ? payments.map((p: { method?: string; amountPaise?: number }) => ({
          method: String(p?.method || ""),
          amountPaise: Math.round(Number(p?.amountPaise) || 0),
        }))
      : [];

    if (hasSplitPayments) {
      const allValid = normalizedPayments.every(
        (p) => validMethods.includes(p.method) && p.amountPaise > 0
      );
      if (!tableNumber || !allValid) {
        return NextResponse.json(
          { success: false, error: "Invalid split payments array. Each entry requires valid method and positive amountPaise." },
          { status: 400 }
        );
      }
    } else if (!tableNumber || !paymentMethod || !validMethods.includes(paymentMethod)) {
      return NextResponse.json(
        { success: false, error: "Invalid settlement parameters: tableNumber and paymentMethod required." },
        { status: 400 }
      );
    }

    const primaryMethod = hasSplitPayments ? normalizedPayments[0].method : paymentMethod;

    const sessionCookie = getServerStaffSession();
    const pinToVerify = typeof staffPin === "string" && staffPin.trim() ? staffPin.trim() : "";

    // Enforce authorization: must hold verified CASHIER/ADMIN cookie OR provide valid CASHIER/ADMIN PIN
    if (!sessionCookie && !pinToVerify) {
      return NextResponse.json(
        {
          success: false,
          error: "Cashier or Admin authorization required to settle bills. Customers cannot mark bills as PAID.",
        },
        { status: 401 }
      );
    }

    if (sessionCookie && sessionCookie.role !== "ADMIN" && sessionCookie.role !== "CASHIER" && !pinToVerify) {
      return NextResponse.json(
        {
          success: false,
          error: `Only Cashier or Admin can settle bills (your role: ${sessionCookie.role}).`,
        },
        { status: 403 }
      );
    }

    if (!isSupabaseConfigured) {
      const amount = Number(totalAmountPaise || 0);
      const subtotalPaise = Math.round((amount * 100) / 105);
      const taxPaise = amount - subtotalPaise;
      const cgstPaise = Math.floor(taxPaise / 2);
      return NextResponse.json({
        success: true,
        mode: "MOCK",
        receipt: {
          invoiceNumber: `INV-DEMO-${Date.now().toString().slice(-4)}`,
          tableNumber,
          paymentMethod: primaryMethod,
          payments: hasSplitPayments ? normalizedPayments : [{ method: primaryMethod, amountPaise: amount }],
          subtotalPaise,
          taxPaise,
          cgstPaise,
          sgstPaise: taxPaise - cgstPaise,
          serviceChargePaise: 0,
          roundOffPaise: 0,
          totalAmountPaise: amount,
          formattedTotal: formatRupee(amount),
          status: "PAID",
          verifiedBy: sessionCookie?.name || "Cashier",
          settledAt: new Date().toISOString(),
        },
      });
    }

    const tableRow = await getTableRowByNumber(Number(tableNumber));
    if (!tableRow) {
      return NextResponse.json(
        { success: false, error: `Table ${tableNumber} not found.` },
        { status: 404 }
      );
    }

    const tableSession = await getActiveSessionForTable(tableRow.id);
    if (!tableSession) {
      return NextResponse.json(
        { success: false, error: `No active dining session found for Table ${tableNumber}.` },
        { status: 404 }
      );
    }

    // 1. Validate PIN if supplied (and verify Cashier/Admin role strictly)
    let verifiedStaff = sessionCookie;
    if (pinToVerify) {
      const { data: pinData, error: pinErr } = await supabase.rpc("rpc_verify_staff_pin", {
        p_pin: pinToVerify,
      });
      if (pinErr || !pinData?.valid || !pinData?.staff) {
        return NextResponse.json(
          { success: false, error: "Invalid Cashier/Admin PIN code." },
          { status: 401 }
        );
      }
      if (pinData.staff.role !== "ADMIN" && pinData.staff.role !== "CASHIER") {
        return NextResponse.json(
          {
            success: false,
            error: `Only Cashier or Admin can settle bills (your role: ${pinData.staff.role}).`,
          },
          { status: 403 }
        );
      }
      verifiedStaff = pinData.staff;
    }

    if (!verifiedStaff) {
      return NextResponse.json(
        { success: false, error: "Unauthorized settlement attempt." },
        { status: 401 }
      );
    }

    // 2. Create or update sequential GST bill (supports both P1 4-arg and legacy 2-arg rpc_create_bill)
    let billRes = await supabase.rpc("rpc_create_bill", {
      p_session_id: tableSession.id,
      p_apply_service_charge: Boolean(applyServiceCharge),
      p_discount_paise: Math.max(0, Math.round(Number(discountPaise) || 0)),
      p_discount_reason: discountReason || null,
    });

    if (billRes.error && billRes.error.message.includes("rpc_create_bill")) {
      billRes = await supabase.rpc("rpc_create_bill", {
        p_session_id: tableSession.id,
        p_apply_service_charge: Boolean(applyServiceCharge),
      });
    }

    const billData = billRes.data;
    if (billRes.error || !billData?.bill_id) {
      return NextResponse.json(
        { success: false, error: billRes.error?.message || "Failed to generate bill." },
        { status: 422 }
      );
    }

    // 3. Record payment(s) & close session
    let settledInvoice = billData.invoice_number;

    if (hasSplitPayments) {
      const splitTotal = normalizedPayments.reduce((sum, p) => sum + p.amountPaise, 0);
      if (splitTotal !== billData.total_amount_paise) {
        return NextResponse.json(
          {
            success: false,
            error: `Split payment total (${formatRupee(splitTotal)}) does not match bill total (${formatRupee(billData.total_amount_paise)}).`,
          },
          { status: 400 }
        );
      }

      const paymentRows = normalizedPayments.map((p) => ({
        bill_id: billData.bill_id,
        amount_paise: p.amountPaise,
        payment_method: p.method,
        verified_by_staff_id: verifiedStaff.id,
      }));
      const { error: payErr } = await supabase.from("payments").insert(paymentRows);
      if (payErr) {
        return NextResponse.json({ success: false, error: payErr.message }, { status: 500 });
      }
      await supabase.from("bills").update({ status: "PAID" }).eq("id", billData.bill_id);
      await supabase
        .from("table_sessions")
        .update({ status: "CLOSED", closed_at: new Date().toISOString() })
        .eq("id", tableSession.id);
      await supabase.from("audit_logs").insert({
        staff_id: verifiedStaff.id,
        action: "BILL_SETTLED_SPLIT",
        details: {
          bill_id: billData.bill_id,
          invoice_number: settledInvoice,
          amount_paise: billData.total_amount_paise,
          discount_paise: billData.discount_paise || 0,
          discount_reason: discountReason || null,
          payments: normalizedPayments,
          role: verifiedStaff.role,
        },
      });
    } else if (pinToVerify) {
      const { data: settleData, error: settleErr } = await supabase.rpc("rpc_settle_bill", {
        p_bill_id: billData.bill_id,
        p_payment_method: primaryMethod,
        p_staff_pin: pinToVerify,
      });
      if (settleErr) {
        const status = settleErr.message.toLowerCase().includes("role") ? 403 : 422;
        return NextResponse.json({ success: false, error: settleErr.message }, { status });
      }
      settledInvoice = settleData?.invoice_number || settledInvoice;
    } else {
      // Cookie-verified Cashier/Admin settlement (no PIN re-entry required during active shift)
      const { error: payErr } = await supabase.from("payments").insert({
        bill_id: billData.bill_id,
        amount_paise: billData.total_amount_paise,
        payment_method: primaryMethod,
        verified_by_staff_id: verifiedStaff.id,
      });
      if (payErr) {
        return NextResponse.json({ success: false, error: payErr.message }, { status: 500 });
      }
      await supabase.from("bills").update({ status: "PAID" }).eq("id", billData.bill_id);
      await supabase
        .from("table_sessions")
        .update({ status: "CLOSED", closed_at: new Date().toISOString() })
        .eq("id", tableSession.id);
      await supabase.from("audit_logs").insert({
        staff_id: verifiedStaff.id,
        action: "BILL_SETTLED",
        details: {
          bill_id: billData.bill_id,
          invoice_number: settledInvoice,
          amount_paise: billData.total_amount_paise,
          discount_paise: billData.discount_paise || 0,
          discount_reason: discountReason || null,
          method: primaryMethod,
          role: verifiedStaff.role,
        },
      });
    }

    // 4. Resolve pending guest calls for this closed session
    await supabase
      .from("service_requests")
      .update({ status: "RESOLVED" })
      .eq("session_id", tableSession.id)
      .in("status", ["PENDING", "ACKNOWLEDGED"]);

    const taxPaise = billData.tax_amount_paise ?? 0;
    const cgstPaise = billData.cgst_paise ?? Math.floor(taxPaise / 2);
    const sgstPaise = billData.sgst_paise ?? taxPaise - cgstPaise;

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      message: `Bill settled by ${verifiedStaff.name}. Invoice ${settledInvoice}.`,
      receipt: {
        billId: billData.bill_id,
        invoiceNumber: settledInvoice,
        tableNumber: tableRow.table_number,
        paymentMethod: primaryMethod,
        payments: hasSplitPayments ? normalizedPayments : [{ method: primaryMethod, amountPaise: billData.total_amount_paise }],
        subtotalPaise: billData.subtotal_paise,
        discountPaise: billData.discount_paise || 0,
        taxPaise,
        cgstPaise,
        sgstPaise,
        serviceChargePaise: billData.service_charge_paise || 0,
        roundOffPaise: billData.round_off_paise || 0,
        totalAmountPaise: billData.total_amount_paise,
        formattedTotal: formatRupee(billData.total_amount_paise),
        status: "PAID",
        verifiedBy: verifiedStaff.name,
        verifiedRole: verifiedStaff.role,
        settledAt: new Date().toISOString(),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
