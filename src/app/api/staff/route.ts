import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getActiveRestaurantId } from "@/lib/dbHelpers";
import { getServerStaffSession } from "@/lib/authSession";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({
      success: true,
      mode: "MOCK",
      staff: [
        { id: "stf-admin", name: "Rajesh Manager", role: "ADMIN", isActive: true },
        { id: "stf-cashier", name: "Priya Cashier", role: "CASHIER", isActive: true },
        { id: "stf-waiter", name: "Walter Floor", role: "WAITER", isActive: true },
        { id: "stf-kitchen", name: "Chef Sanjeev", role: "KITCHEN", isActive: true },
      ],
    });
  }

  try {
    let res = await supabase
      .from("staff")
      .select("id, name, role, is_active, created_at")
      .order("created_at", { ascending: true });

    if (res.error) {
      res = await supabase
        .from("staff")
        .select("id, name, role, created_at")
        .order("created_at", { ascending: true }) as typeof res;
    }

    if (res.error) {
      return NextResponse.json({ success: false, error: res.error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      staff: (res.data || []).map((s: Record<string, unknown>) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        isActive: s.is_active !== false,
        createdAt: s.created_at,
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = getServerStaffSession();
    if (session && session.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Only Admin can add staff members." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { name, role, pin } = body;
    const validRoles = ["ADMIN", "CASHIER", "WAITER", "KITCHEN"];

    if (!name || !String(name).trim() || !validRoles.includes(role) || !/^\d{4}$/.test(String(pin || ""))) {
      return NextResponse.json(
        { success: false, error: "Valid name, role (ADMIN|CASHIER|WAITER|KITCHEN), and 4-digit PIN required." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json(
        { success: true, mode: "MOCK", staff: { id: `stf-${Date.now()}`, name, role, isActive: true } },
        { status: 201 }
      );
    }

    const restaurantId = await getActiveRestaurantId();

    // Try bcrypt RPC first (from P3 migration), fall back to standard insert if not migrated yet
    const rpcRes = await supabase.rpc("rpc_upsert_staff", {
      p_name: String(name).trim(),
      p_role: role,
      p_pin: String(pin),
      p_restaurant_id: restaurantId,
    });

    if (!rpcRes.error && rpcRes.data) {
      return NextResponse.json(
        {
          success: true,
          mode: "SUPABASE",
          staff: {
            id: rpcRes.data.id,
            name: rpcRes.data.name,
            role: rpcRes.data.role,
            isActive: true,
          },
        },
        { status: 201 }
      );
    }

    const { data, error } = await supabase
      .from("staff")
      .insert({
        restaurant_id: restaurantId,
        name: String(name).trim(),
        role,
        pin_code: String(pin),
      })
      .select("id, name, role")
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: error?.message || "Failed to add staff." }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, mode: "SUPABASE", staff: { ...data, isActive: true } },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = getServerStaffSession();
    if (session && session.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Only Admin can update staff." }, { status: 403 });
    }

    const body = await request.json();
    const { id, isActive } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: "Staff id is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK" });
    }

    const { error } = await supabase
      .from("staff")
      .update({ is_active: Boolean(isActive) })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, id, isActive: Boolean(isActive) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
