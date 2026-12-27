import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { getActiveSessionForTable, getTableRowByNumber } from "@/lib/dbHelpers";

// POST /api/tables/transfer -> Shift active dining session from one table to another
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fromTable = Number(body?.fromTable);
    const toTable = Number(body?.toTable);

    if (!fromTable || !toTable || fromTable === toTable) {
      return NextResponse.json(
        { success: false, error: "Provide two distinct table numbers (fromTable, toTable)." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK", fromTable, toTable });
    }

    const [src, dst] = await Promise.all([
      getTableRowByNumber(fromTable),
      getTableRowByNumber(toTable),
    ]);

    if (!src || !dst) {
      return NextResponse.json({ success: false, error: "Source or target table not found." }, { status: 404 });
    }

    const srcSession = await getActiveSessionForTable(src.id);
    if (!srcSession) {
      return NextResponse.json(
        { success: false, error: `Table ${fromTable} has no active session to shift.` },
        { status: 404 }
      );
    }

    const dstSession = await getActiveSessionForTable(dst.id);
    if (dstSession) {
      return NextResponse.json(
        { success: false, error: `Table ${toTable} is currently occupied. Free it first.` },
        { status: 409 }
      );
    }

    const { error } = await supabase
      .from("table_sessions")
      .update({ table_id: dst.id })
      .eq("id", srcSession.id);

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      message: `Shifted guests & orders from Table ${fromTable} to Table ${toTable}.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
