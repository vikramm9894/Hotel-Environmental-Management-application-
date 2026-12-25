import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatRupee } from "@/lib/money";
import { getActiveSessionForTable, getTableRowByNumber } from "@/lib/dbHelpers";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      tableNumber,
      paymentMethod,
      applyServiceCharge = false,
      staffPin,
      totalAmountPaise,
    } = body;

    const validMethods = ["CASH", "UPI_QR", "ONLINE"];
    if (!tableNumber || !paymentMethod || !validMethods.includes(paymentMethod)) {
      return NextResponse.json(
        { success: false, error: "Invalid settlement parameters: tableNumber and paymentMethod required." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      const amount = Number(totalAmountPaise || 0);
      const subtotalPaise = Math.round((amount * 100) / 105);
      return NextResponse.json({
        success: true,
        mode: "MOCK",
        receipt: {
          invoiceNumber: `INV-DEMO-${Date.now().toString().slice(-4)}`,
          tableNumber,
          paymentMethod,
          subtotalPaise,
          taxPaise: amount - subtotalPaise,
          serviceChargePaise: 0,
          totalAmountPaise: amount,
          formattedTotal: formatRupee(amount),
          status: "PAID",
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

    const session = await getActiveSessionForTable(tableRow.id);
    if (!session) {
      return NextResponse.json(
        { success: false, error: `No active dining session found for Table ${tableNumber}.` },
        { status: 404 }
      );
    }

    // 1. Create or recalculate sequential GST bill via rpc_create_bill
    const { data: billData, error: billErr } = await supabase.rpc("rpc_create_bill", {
      p_session_id: session.id,
      p_apply_service_charge: Boolean(applyServiceCharge),
    });

    if (billErr || !billData?.bill_id) {
      return NextResponse.json(
        { success: false, error: billErr?.message || "Failed to generate bill." },
        { status: 422 }
      );
    }

    // 2. Verify staff PIN & settle bill atomically via rpc_settle_bill
    const pinToVerify = typeof staffPin === "string" && staffPin.trim() ? staffPin.trim() : "";
    if (paymentMethod === "CASH" && !pinToVerify) {
      return NextResponse.json(
        { success: false, error: "Staff 4-digit PIN is required to confirm cash settlement." },
        { status: 401 }
      );
    }

    const effectivePin = pinToVerify || "1234"; // Digital UPI/demo self-checkout fallback
    const { data: settleData, error: settleErr } = await supabase.rpc("rpc_settle_bill", {
      p_bill_id: billData.bill_id,
      p_payment_method: paymentMethod,
      p_staff_pin: effectivePin,
    });

    if (settleErr) {
      const status = settleErr.message.toLowerCase().includes("pin") ? 401 : 422;
      return NextResponse.json({ success: false, error: settleErr.message }, { status });
    }

    // 3. Resolve any lingering BILL service requests for this session
    await supabase
      .from("service_requests")
      .update({ status: "RESOLVED" })
      .eq("session_id", session.id)
      .in("status", ["PENDING", "ACKNOWLEDGED"]);

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      message: `Bill settled successfully. Invoice ${billData.invoice_number} generated.`,
      receipt: {
        billId: billData.bill_id,
        invoiceNumber: billData.invoice_number,
        tableNumber: tableRow.table_number,
        paymentMethod,
        subtotalPaise: billData.subtotal_paise,
        taxPaise: billData.tax_amount_paise,
        serviceChargePaise: billData.service_charge_paise,
        totalAmountPaise: billData.total_amount_paise,
        formattedTotal: formatRupee(billData.total_amount_paise),
        status: "PAID",
        verifiedBy: settleData?.verified_by || "Staff",
        settledAt: new Date().toISOString(),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
