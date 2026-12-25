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
