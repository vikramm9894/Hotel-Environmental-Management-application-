import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  SESSION_COOKIE_NAME,
  StaffRole,
  getServerStaffSession,
  signStaffSession,
} from "@/lib/authSession";

const FALLBACK_STAFF: Record<string, { id: string; name: string; role: StaffRole }> = {
  "1234": { id: "stf-admin", name: "Rajesh Manager", role: "ADMIN" },
  "2468": { id: "stf-cashier", name: "Priya Cashier", role: "CASHIER" },
  "5678": { id: "stf-waiter", name: "Walter Floor", role: "WAITER" },
  "9012": { id: "stf-kitchen", name: "Chef Sanjeev", role: "KITCHEN" },
};

function attachSessionCookie(
  res: NextResponse,
  staff: { id: string; name: string; role: StaffRole }
) {
  const token = signStaffSession(staff);
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12, // 12-hour shift
  });
  return res;
}

// GET /api/auth/pin -> Inspect active signed HTTP-only staff session
export async function GET() {
  const session = getServerStaffSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, staff: null });
  }
  return NextResponse.json({
    authenticated: true,
    staff: {
      id: session.id,
      name: session.name,
      role: session.role,
    },
  });
}

// POST /api/auth/pin -> Verify 4-digit PIN & issue signed HTTP-only session cookie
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
      return attachSessionCookie(
        NextResponse.json({ valid: true, mode: "MOCK", staff }),
        staff
      );
    }

    const { data, error } = await supabase.rpc("rpc_verify_staff_pin", {
      p_pin: pin,
    });

    if (error) {
      return NextResponse.json({ valid: false, error: error.message }, { status: 500 });
    }

    if (!data?.valid || !data?.staff) {
      return NextResponse.json(
        { valid: false, error: "Invalid staff PIN code." },
        { status: 401 }
      );
    }

    const staff = data.staff as { id: string; name: string; role: StaffRole };
    return attachSessionCookie(
      NextResponse.json({ valid: true, mode: "SUPABASE", staff }),
      staff
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ valid: false, error: message }, { status: 500 });
  }
}

// DELETE /api/auth/pin -> Clear HTTP-only staff session cookie (Lock Terminal)
export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
