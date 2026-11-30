import { supabase, isSupabaseConfigured } from "./supabase";
import { MenuItem, Category, TableInfo, MOCK_CATEGORIES, MOCK_MENU_ITEMS, MOCK_TABLES, MOCK_RESTAURANT } from "./mockData";

/**
 * ==============================================================================
 * 🍽️ HEMA - Supabase Data Access & Realtime Subscription Layer
 *
 * This service automatically bridges the Frontend with Supabase when credentials
 * are configured, and gracefully falls back to local mock data when offline.
 * ==============================================================================
 */

// 1. Fetch Restaurant Info
export async function getRestaurantInfo() {
  if (!isSupabaseConfigured) {
    return MOCK_RESTAURANT;
  }

  const { data, error } = await supabase
    .from("restaurants")
    .select("*")
    .limit(1)
    .single();

  if (error || !data) {
    console.warn("Supabase fetch restaurant error, using mock:", error);
    return MOCK_RESTAURANT;
  }

  return {
    id: data.id,
    name: data.name,
    address: data.address,
    gstin: data.gstin,
    serviceChargePercent: data.service_charge_percent || 0,
  };
}

// 2. Fetch Categories
export async function getCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured) {
    return MOCK_CATEGORIES;
  }

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error || !data || data.length === 0) {
    return MOCK_CATEGORIES;
  }

  return data.map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon || "🍽️",
  }));
}

// 3. Fetch Menu Items (Optionally filtered by category)
export async function getMenuItems(categoryId?: string): Promise<MenuItem[]> {
  if (!isSupabaseConfigured) {
    if (!categoryId || categoryId === "all") return MOCK_MENU_ITEMS;
    return MOCK_MENU_ITEMS.filter((m) => m.categoryId === categoryId);
  }

  let query = supabase.from("menu_items").select("*").eq("is_available", true);
  if (categoryId && categoryId !== "all") {
    query = query.eq("category_id", categoryId);
  }

  const { data, error } = await query;
  if (error || !data || data.length === 0) {
    return MOCK_MENU_ITEMS;
  }

  return data.map((item) => ({
    id: item.id,
    categoryId: item.category_id,
    name: item.name,
    description: item.description || "",
    pricePaise: item.price_paise, // Stored as integer paise
    taxPercent: item.tax_percent || 5,
    isVeg: item.is_veg,
    isAvailable: item.is_available,
    badge: item.badge || undefined,
    prepTimeMinutes: item.prep_time_minutes || 15,
    imageUrl: item.image_url || undefined,
  }));
}

// 4. Fetch Table Info by Cryptographic QR Token
export async function getTableByToken(token: string): Promise<TableInfo | null> {
  if (!isSupabaseConfigured) {
    return MOCK_TABLES.find((t) => t.token === token) || MOCK_TABLES[1];
  }

  const { data, error } = await supabase
    .from("tables")
    .select("id, table_number, capacity, qr_token")
    .eq("qr_token", token)
    .single();

  if (error || !data) {
    console.warn("Table not found by token, using fallback:", error);
    return MOCK_TABLES.find((t) => t.token === token) || null;
  }

  return {
    id: data.id,
    tableNumber: data.table_number,
    capacity: data.capacity,
    token: data.qr_token,
    status: "FREE",
  };
}

// 5. Submit Order to Supabase (With Frozen Price Snapshots)
export async function submitOrderToSupabase(
  tableId: string,
  tableNumber: number,
  items: { item: MenuItem; quantity: number; notes?: string }[]
) {
  if (!isSupabaseConfigured) {
    console.log("Supabase not configured, handled via useRestaurantStore.");
    return `K-${Date.now().toString().slice(-3)}`;
  }

  try {
    // 1. Get or create active session
    let sessionId: string;
    const { data: session } = await supabase
      .from("table_sessions")
      .select("id")
      .eq("table_id", tableId)
      .eq("status", "ACTIVE")
      .single();

    if (session?.id) {
      sessionId = session.id;
    } else {
      const { data: newSession, error: sErr } = await supabase
        .from("table_sessions")
        .insert({ table_id: tableId, status: "ACTIVE", guest_count: 2 })
        .select("id")
        .single();
      if (sErr) throw sErr;
      sessionId = newSession.id;
    }

    // 2. Create order record
    const orderSeq = Math.floor(100 + Math.random() * 900);
    const { data: orderData, error: oErr } = await supabase
      .from("orders")
      .insert({ session_id: sessionId, order_token_seq: orderSeq })
      .select("id")
      .single();

    if (oErr) throw oErr;

    // 3. Insert order items with FROZEN price snapshot (critical for billing)
    const orderItemsPayload = items.map((ci) => ({
      order_id: orderData.id,
      item_id: ci.item.id.startsWith("item-custom") ? null : ci.item.id,
      name_snapshot: ci.item.name,
      price_snapshot_paise: ci.item.pricePaise, // Frozen price
      tax_percent_snapshot: ci.item.taxPercent || 5,
      quantity: ci.quantity,
      customer_notes: ci.notes || null,
      status: "PLACED",
    }));

    const { error: itemsErr } = await supabase
      .from("order_items")
      .insert(orderItemsPayload);

    if (itemsErr) throw itemsErr;

    return `K-${orderSeq}`;
  } catch (e) {
    console.error("Failed to submit order to Supabase:", e);
    return `K-${Date.now().toString().slice(-3)}`;
  }
}

// 6. Realtime Subscription: Listen for Kitchen Orders
export function subscribeToRealtimeOrders(onNewOrder: (payload: any) => void) {
  if (!isSupabaseConfigured) return () => {};

  const channel = supabase
    .channel("hema_kds_channel")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "orders" },
      (payload) => {
        onNewOrder(payload.new);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// 7. Realtime Subscription: Listen for Waiter Calls
export function subscribeToWaiterCalls(onCall: (payload: any) => void) {
  if (!isSupabaseConfigured) return () => {};

  const channel = supabase
    .channel("hema_waiter_channel")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "service_requests" },
      (payload) => {
        onCall(payload.new);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

// 8. Create Service Request (Water, Waiter, Bill, Cutlery)
export async function createServiceRequestInSupabase(
  tableId: string,
  type: "CALL_WAITER" | "WATER" | "BILL" | "CUTLERY"
) {
  if (!isSupabaseConfigured) {
    return { success: true, mode: "MOCK" };
  }

  try {
    // Get active table session
    const { data: session } = await supabase
      .from("table_sessions")
      .select("id")
      .eq("table_id", tableId)
      .eq("status", "ACTIVE")
      .single();

    if (!session) {
      console.warn("No active session for table", tableId);
      return { success: false, error: "No active table session found." };
    }

    const { data, error } = await supabase
      .from("service_requests")
      .insert({
        session_id: session.id,
        type,
        status: "PENDING",
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, data };
  } catch (err: any) {
    console.error("Failed to create service request in Supabase:", err);
    return { success: false, error: err.message };
  }
}

// 9. Update Order Item Status via Database RPC (Enforces State Machine)
export async function updateOrderItemStatusInSupabase(
  itemId: string,
  newStatus: "ACCEPTED" | "COOKING" | "READY" | "SERVED" | "CANCELLED",
  staffId?: string,
  cancelReason?: string
) {
  if (!isSupabaseConfigured) {
    return { success: true, mode: "MOCK" };
  }

  try {
    const { data, error } = await supabase.rpc("rpc_update_order_item_status", {
      p_item_id: itemId,
      p_new_status: newStatus,
      p_staff_id: staffId || null,
      p_cancel_reason: cancelReason || null,
    });

    if (error) throw error;
    return { success: true, data };
  } catch (err: any) {
    console.error("RPC rpc_update_order_item_status failed:", err);
    return { success: false, error: err.message };
  }
}

// 10. Settle Bill via Database RPC (Verifies Staff PIN, records payment in paise, closes session)
export async function settleBillInSupabase(
  billId: string,
  paymentMethod: "CASH" | "UPI_QR" | "ONLINE",
  staffPin: string
) {
  if (!isSupabaseConfigured) {
    return { success: true, mode: "MOCK" };
  }

  try {
    const { data, error } = await supabase.rpc("rpc_settle_bill", {
      p_bill_id: billId,
      p_payment_method: paymentMethod,
      p_staff_pin: staffPin,
    });

    if (error) throw error;
    return { success: true, data };
  } catch (err: any) {
    console.error("RPC rpc_settle_bill failed:", err);
    return { success: false, error: err.message };
  }
}

