import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getActiveSessionForTable, getTableRowByNumber } from "@/lib/dbHelpers";

// POST /api/bills/generate -> Generate/fetch unpaid GST bill receipt for Waiter to hand to guest
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tableNumber, applyServiceCharge = false, discountPaise = 0, discountReason } = body;

    if (!tableNumber) {
      return NextResponse.json(
        { success: false, error: "tableNumber is required." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({
        success: true,
        mode: "MOCK",
        invoiceNumber: `INV-T${tableNumber}`,
      });
    }

    const tableRow = await getTableRowByNumber(Number(tableNumber));
    if (!tableRow) {
      return NextResponse.json({ success: false, error: `Table ${tableNumber} not found.` }, { status: 404 });
    }

    const session = await getActiveSessionForTable(tableRow.id);
    if (!session) {
      return NextResponse.json(
        { success: false, error: `No active session on Table ${tableNumber}.` },
        { status: 404 }
      );
    }

    let billRes = await supabase.rpc("rpc_create_bill", {
      p_session_id: session.id,
      p_apply_service_charge: Boolean(applyServiceCharge),
      p_discount_paise: Math.max(0, Math.round(Number(discountPaise) || 0)),
      p_discount_reason: discountReason || null,
    });

    if (billRes.error && billRes.error.message.includes("rpc_create_bill")) {
      billRes = await supabase.rpc("rpc_create_bill", {
        p_session_id: session.id,
        p_apply_service_charge: Boolean(applyServiceCharge),
      });
    }

    if (billRes.error || !billRes.data) {
      return NextResponse.json(
        { success: false, error: billRes.error?.message || "Failed to generate receipt." },
        { status: 422 }
      );
    }

    await supabase
      .from("table_sessions")
      .update({ status: "BILL_REQUESTED" })
      .eq("id", session.id);

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      bill: billRes.data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
