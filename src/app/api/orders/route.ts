import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  fetchLiveRestaurantSnapshot,
  getOrCreateActiveSession,
  getTableRowByNumber,
} from "@/lib/dbHelpers";

export const dynamic = "force-dynamic";

// GET /api/orders -> Return all live active orders from Supabase
export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ success: true, mode: "MOCK", count: 0, orders: [] });
  }

  try {
    const snapshot = await fetchLiveRestaurantSnapshot();
    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      count: snapshot.orders.length,
      orders: snapshot.orders,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// POST /api/orders -> Atomic order placement via PostgreSQL rpc_place_order
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tableNumber, items, orderNotes } = body;

    if (!tableNumber || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Invalid payload: tableNumber and non-empty items array required." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      const orderToken = `K-${Date.now().toString().slice(-3)}`;
      return NextResponse.json(
        { success: true, mode: "MOCK", orderToken },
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

    // Fetch live menu items once to resolve IDs if client passed dish names or UUIDs
    const { data: dbMenu } = await supabase
      .from("menu_items")
      .select("id, name");

    const idSet = new Set((dbMenu || []).map((m) => m.id));
    const idByName = new Map(
      (dbMenu || []).map((m) => [m.name.toLowerCase(), m.id])
    );

    const rpcItems = items.map((it: { itemId?: string; name?: string; quantity?: number; notes?: string }, idx: number) => {
      let resolvedId = it.itemId && idSet.has(it.itemId) ? it.itemId : undefined;
      if (!resolvedId && it.name) {
        resolvedId = idByName.get(it.name.toLowerCase());
      }
      if (!resolvedId) {
        throw new Error(`Menu item '${it.name || it.itemId}' does not exist in Supabase menu_items.`);
      }

      const quantity = Math.max(1, parseInt(String(it.quantity ?? 1), 10) || 1);
      const notes =
        it.notes || (idx === 0 && typeof orderNotes === "string" && orderNotes.trim() ? orderNotes.trim() : null);

      return {
        item_id: resolvedId,
        quantity,
        notes,
      };
    });

    const { data, error } = await supabase.rpc("rpc_place_order", {
      p_session_id: session.id,
      p_items: rpcItems,
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 422 });
    }

    return NextResponse.json(
      {
        success: true,
        mode: "SUPABASE",
        orderId: data.order_id,
        orderToken: data.order_token_label,
        orderTokenSeq: data.order_token_seq,
        sessionId: session.id,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// PATCH /api/orders -> Update item or whole-ticket status via rpc_update_order_item_status
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { itemId, ticketId, action, status, staffId, cancelReason } = body;

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK" });
    }

    // Whole-ticket convenience actions (MARK_READY, VOID, SERVE)
    if (ticketId && action) {
      const targetStatus =
        action === "MARK_READY"
          ? "READY"
          : action === "SERVE"
          ? "SERVED"
          : action === "VOID"
          ? "CANCELLED"
          : null;

      if (!targetStatus) {
        return NextResponse.json({ success: false, error: "Invalid ticket action." }, { status: 400 });
      }

      const { data: ticketItems, error: fetchErr } = await supabase
        .from("order_items")
        .select("id, status")
        .eq("order_id", ticketId)
        .neq("status", "CANCELLED");

      if (fetchErr) {
        return NextResponse.json({ success: false, error: fetchErr.message }, { status: 500 });
      }

      for (const ti of ticketItems || []) {
        // Step through legal state transitions if needed for whole-ticket MARK_READY
        if (targetStatus === "READY" && (ti.status === "PLACED" || ti.status === "ACCEPTED")) {
          await supabase.rpc("rpc_update_order_item_status", {
            p_item_id: ti.id,
            p_new_status: "COOKING",
            p_staff_id: staffId || null,
            p_cancel_reason: null,
          });
        }
        if (targetStatus === "READY" && ti.status === "READY") continue;

        const { error: rpcErr } = await supabase.rpc("rpc_update_order_item_status", {
          p_item_id: ti.id,
          p_new_status: targetStatus,
          p_staff_id: staffId || null,
          p_cancel_reason: cancelReason || null,
        });
        if (rpcErr) {
          return NextResponse.json({ success: false, error: rpcErr.message }, { status: 422 });
        }
      }

      return NextResponse.json({ success: true, ticketId, newStatus: targetStatus });
    }

    // Single item status update
    if (!itemId || !status) {
      return NextResponse.json(
        { success: false, error: "Provide (itemId, status) or (ticketId, action)." },
        { status: 400 }
      );
    }

    const dbStatus = status === "NEW" ? "PLACED" : status;
    const { data, error } = await supabase.rpc("rpc_update_order_item_status", {
      p_item_id: itemId,
      p_new_status: dbStatus,
      p_staff_id: staffId || null,
      p_cancel_reason: cancelReason || null,
    });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 422 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
