import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  fetchLiveRestaurantSnapshot,
  getOrCreateActiveSession,
  getTableRowByNumber,
} from "@/lib/dbHelpers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ success: true, mode: "MOCK", count: 0, requests: [] });
  }

  try {
    const snapshot = await fetchLiveRestaurantSnapshot();
    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      count: snapshot.serviceAlerts.length,
      requests: snapshot.serviceAlerts,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tableNumber, type } = body;

    const validTypes = ["WATER", "WAITER", "CALL_WAITER", "BILL", "CUTLERY"];
    if (!tableNumber || !type || !validTypes.includes(type)) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid payload. Required: tableNumber and type in [${validTypes.join(", ")}].`,
        },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json(
        {
          success: true,
          mode: "MOCK",
          request: {
            id: `alt-${Date.now()}`,
            tableNumber,
            type: type === "CALL_WAITER" ? "WAITER" : type,
            time: "Just now",
          },
        },
        { status: 201 }
      );
    }

    const tableRow = await getTableRowByNumber(Number(tableNumber));
    if (!tableRow) {
      return NextResponse.json(
        { success: false, error: `Table ${tableNumber} not found.` },
        { status: 404 }
      );
    }

    const session = await getOrCreateActiveSession(tableRow.id);

    const { data: inserted, error } = await supabase
      .from("service_requests")
      .insert({
        session_id: session.id,
        type,
        status: "PENDING",
      })
      .select("id, type, status, created_at")
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { success: false, error: error?.message || "Failed to create service request." },
        { status: 500 }
      );
    }

    // Flip session status to BILL_REQUESTED when guest requests bill / cash collection
    if (type === "BILL") {
      await supabase
        .from("table_sessions")
        .update({ status: "BILL_REQUESTED" })
        .eq("id", session.id);
    }

    return NextResponse.json(
      {
        success: true,
        mode: "SUPABASE",
        request: {
          id: inserted.id,
          tableNumber: tableRow.table_number,
          type: inserted.type === "CALL_WAITER" ? "WAITER" : inserted.type,
          status: inserted.status,
          time: "Just now",
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { alertId, status = "RESOLVED" } = body;

    if (!alertId || !["ACKNOWLEDGED", "RESOLVED"].includes(status)) {
      return NextResponse.json(
        { success: false, error: "Provide valid alertId and status (ACKNOWLEDGED | RESOLVED)." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK" });
    }

    const { error } = await supabase
      .from("service_requests")
      .update({ status })
      .eq("id", alertId);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, alertId, status });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
