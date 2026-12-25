import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MOCK_TABLES, MOCK_RESTAURANT } from "@/lib/mockData";
import { getOrCreateActiveSession } from "@/lib/dbHelpers";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { token: string } }
) {
  const token = params.token;

  if (!isSupabaseConfigured) {
    const table = MOCK_TABLES.find((t) => t.token === token);
    if (!table) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired QR code token." },
        { status: 404 }
      );
    }
    return NextResponse.json({
      success: true,
      mode: "MOCK",
      restaurant: MOCK_RESTAURANT,
      table,
    });
  }

  try {
    const { data: table, error: tableErr } = await supabase
      .from("tables")
      .select("id, table_number, capacity, qr_token, restaurant_id")
      .eq("qr_token", token)
      .single();

    if (tableErr || !table) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired QR code token." },
        { status: 404 }
      );
    }

    const { data: restaurant } = await supabase
      .from("restaurants")
      .select("id, name, address, gstin, service_charge_percent")
      .eq("id", table.restaurant_id)
      .single();

    const session = await getOrCreateActiveSession(table.id);

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      restaurant: restaurant
        ? {
            id: restaurant.id,
            name: restaurant.name,
            address: restaurant.address,
            gstin: restaurant.gstin,
            serviceChargePercent: restaurant.service_charge_percent ?? 0,
          }
        : MOCK_RESTAURANT,
      session: {
        id: session.id,
        status: session.status,
        guestCount: session.guest_count,
      },
      table: {
        id: table.id,
        tableNumber: table.table_number,
        capacity: table.capacity,
        token: table.qr_token,
        status: session.status === "BILL_REQUESTED" ? "BILL_REQUESTED" : "DINING",
        guestCount: session.guest_count,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// PATCH /api/tables/[token] -> Close active session & mark table free/clean
export async function PATCH(
  request: Request,
  { params }: { params: { token: string } }
) {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ success: true, mode: "MOCK" });
  }

  try {
    const body = await request.json().catch(() => ({}));
    if (body?.action !== "CLOSE_SESSION") {
      return NextResponse.json({ success: false, error: "Unsupported action." }, { status: 400 });
    }

    const { data: table, error: tableErr } = await supabase
      .from("tables")
      .select("id, table_number")
      .eq("qr_token", params.token)
      .single();

    if (tableErr || !table) {
      return NextResponse.json({ success: false, error: "Table not found." }, { status: 404 });
    }

    const { data: activeSessions } = await supabase
      .from("table_sessions")
      .select("id")
      .eq("table_id", table.id)
      .in("status", ["ACTIVE", "BILL_REQUESTED"]);

    const sessionIds = (activeSessions || []).map((s) => s.id);
    if (sessionIds.length > 0) {
      await supabase
        .from("service_requests")
        .update({ status: "RESOLVED" })
        .in("session_id", sessionIds)
        .in("status", ["PENDING", "ACKNOWLEDGED"]);

      await supabase
        .from("table_sessions")
        .update({ status: "CLOSED", closed_at: new Date().toISOString() })
        .in("id", sessionIds);
    }

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      tableNumber: table.table_number,
      closedSessions: sessionIds.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
