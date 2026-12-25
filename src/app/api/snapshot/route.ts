import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase";
import { fetchLiveRestaurantSnapshot } from "@/lib/dbHelpers";

export const dynamic = "force-dynamic";

// GET /api/snapshot -> Full live restaurant snapshot for initial load & reconnect sync
export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({
      success: true,
      mode: "MOCK",
      snapshot: null,
    });
  }

  try {
    const snapshot = await fetchLiveRestaurantSnapshot();
    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      snapshot,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
