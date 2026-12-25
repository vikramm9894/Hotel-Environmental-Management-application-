import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const FALLBACK_STAFF: Record<string, { id: string; name: string; role: "ADMIN" | "WAITER" | "KITCHEN" }> = {
  "1234": { id: "stf-admin", name: "Rajesh Manager", role: "ADMIN" },
  "5678": { id: "stf-waiter", name: "Walter Floor", role: "WAITER" },
  "9012": { id: "stf-kitchen", name: "Chef Sanjeev", role: "KITCHEN" },
};

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const pin = String(body?.pin || "").trim();

    if (!/^\d{4}$/.test(pin)) {
      return NextResponse.json(
        { valid: false, error: "PIN must be exactly 4 numeric digits." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      const staff = FALLBACK_STAFF[pin];
      if (!staff) {
        return NextResponse.json({ valid: false, error: "Invalid PIN." }, { status: 401 });
      }
      return NextResponse.json({ valid: true, mode: "MOCK", staff });
    }

    const { data, error } = await supabase.rpc("rpc_verify_staff_pin", {
      p_pin: pin,
    });

    if (error) {
      return NextResponse.json({ valid: false, error: error.message }, { status: 500 });
    }

    if (!data?.valid) {
      return NextResponse.json({ valid: false, error: "Invalid staff PIN code." }, { status: 401 });
    }

    return NextResponse.json({
      valid: true,
      mode: "SUPABASE",
      staff: data.staff,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ valid: false, error: message }, { status: 500 });
  }
}
