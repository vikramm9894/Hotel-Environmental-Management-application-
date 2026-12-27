import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { Category, MenuItem, TableInfo } from "@/lib/mockData";
import type { KitchenOrderItem, KitchenTicket } from "@/components/kitchen/OrderTicketCard";
import type { ServiceAlert, SettledBillRecord } from "@/store/useRestaurantStore";

/**
 * Shared Server-Side Supabase Helpers
 * Keeps all Next.js API route handlers concise, type-safe, and aligned with
 * the PostgreSQL schema & RPCs defined in supabase/schema.sql.
 */

export function mapDbItemStatusToUi(status: string): KitchenOrderItem["status"] {
  if (status === "PLACED" || status === "ACCEPTED") return "NEW";
  if (status === "SERVED") return "READY";
  if (status === "COOKING" || status === "READY" || status === "CANCELLED") {
    return status;
  }
  return "NEW";
}

export function deriveTicketOverallFromDb(
  dbItems: Array<{ status: string }>
): KitchenTicket["overallStatus"] {
  const active = dbItems.filter((i) => i.status !== "CANCELLED");
  if (active.length === 0) return "CANCELLED";
  if (active.every((i) => i.status === "SERVED")) return "SERVED";
  if (active.every((i) => i.status === "READY" || i.status === "SERVED")) return "READY";
  if (active.some((i) => i.status === "COOKING" || i.status === "READY")) return "COOKING";
  return "NEW";
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function normalizeAlertType(dbType: string): ServiceAlert["type"] {
  if (dbType === "CALL_WAITER" || dbType === "WAITER") return "WAITER";
  if (dbType === "WATER" || dbType === "BILL" || dbType === "CUTLERY") return dbType;
  return "WAITER";
}

export async function getActiveRestaurantId(): Promise<string> {
  const { data, error } = await supabase
    .from("restaurants")
    .select("id")
    .eq("is_active", true)
    .limit(1)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "No active restaurant configured in Supabase.");
  }
  return data.id;
}

export async function getTableRowByNumber(tableNumber: number) {
  const { data, error } = await supabase
    .from("tables")
    .select("id, table_number, capacity, qr_token")
    .eq("table_number", tableNumber)
    .single();

  if (error || !data) return null;
  return data;
}

export async function getActiveSessionForTable(tableId: string) {
  const { data } = await supabase
    .from("table_sessions")
    .select("id, table_id, status, guest_count, opened_at")
    .eq("table_id", tableId)
    .in("status", ["ACTIVE", "BILL_REQUESTED"])
    .order("opened_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data || null;
}

export async function getOrCreateActiveSession(tableId: string, guestCount = 2) {
  const existing = await getActiveSessionForTable(tableId);
  if (existing) return existing;

  const { data: created, error } = await supabase
    .from("table_sessions")
    .insert({ table_id: tableId, status: "ACTIVE", guest_count: guestCount })
    .select("id, table_id, status, guest_count, opened_at")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Unable to open table session.");
  }
  return created;
}

export async function fetchLiveRestaurantSnapshot() {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured.");
  }

  const [
    tablesRes,
    categoriesRes,
    menuRes,
    sessionsRes,
    ordersRes,
    alertsRes,
    billsRes,
  ] = await Promise.all([
    supabase
      .from("tables")
      .select("id, table_number, capacity, qr_token")
      .order("table_number", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, icon, sort_order")
      .order("sort_order", { ascending: true }),
    supabase
      .from("menu_items")
      .select(
        "id, category_id, name, description, price_paise, tax_percent, is_veg, is_available, badge, prep_time_minutes, image_url"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("table_sessions")
      .select("id, table_id, status, guest_count")
      .in("status", ["ACTIVE", "BILL_REQUESTED"]),
    supabase
      .from("orders")
      .select(
        "id, session_id, order_token_seq, created_at, order_items(id, name_snapshot, price_snapshot_paise, tax_percent_snapshot, quantity, customer_notes, status, cancelled_reason)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("service_requests")
      .select("id, session_id, type, status, created_at")
      .in("status", ["PENDING", "ACKNOWLEDGED"])
      .order("created_at", { ascending: false }),
    supabase
      .from("bills")
      .select(
        "id, session_id, invoice_number, subtotal_paise, tax_amount_paise, service_charge_paise, total_amount_paise, status, created_at, payments(payment_method), table_sessions(table_id, tables(table_number))"
      )
      .eq("status", "PAID")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  if (tablesRes.error) throw tablesRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (menuRes.error) throw menuRes.error;
  if (sessionsRes.error) throw sessionsRes.error;
  if (ordersRes.error) throw ordersRes.error;
  if (alertsRes.error) throw alertsRes.error;
  if (billsRes.error) throw billsRes.error;

  const tableById = new Map((tablesRes.data || []).map((t) => [t.id, t]));
  const sessionById = new Map((sessionsRes.data || []).map((s) => [s.id, s]));
  const activeSessionByTableId = new Map(
    (sessionsRes.data || []).map((s) => [s.table_id, s])
  );

  // Build active orders ONLY for currently open table sessions
  const orders: KitchenTicket[] = [];
  for (const row of ordersRes.data || []) {
    const session = sessionById.get(row.session_id);
    if (!session) continue;
    const tableRow = tableById.get(session.table_id);
    if (!tableRow) continue;

    const rawItems = (row.order_items || []) as Array<{
      id: string;
      name_snapshot: string;
      price_snapshot_paise: number;
      tax_percent_snapshot: number;
      quantity: number;
      customer_notes: string | null;
      status: string;
      cancelled_reason: string | null;
    }>;

    const items: KitchenOrderItem[] = rawItems.map((it) => ({
      id: it.id,
      name: it.name_snapshot,
      quantity: it.quantity,
      pricePaise: it.price_snapshot_paise,
      taxPercent: it.tax_percent_snapshot,
      notes: it.customer_notes || undefined,
      status: mapDbItemStatusToUi(it.status),
      cancelledReason: it.cancelled_reason || undefined,
    }));

    orders.push({
      id: row.id,
      orderToken: `K-${row.order_token_seq}`,
      tableNumber: tableRow.table_number,
      placedAt: new Date(row.created_at),
      items,
      overallStatus: deriveTicketOverallFromDb(rawItems),
    });
  }

  // Derive live table statuses from open sessions + active orders
  const tables: TableInfo[] = (tablesRes.data || []).map((t) => {
    const activeSession = activeSessionByTableId.get(t.id);
    const tableOrders = orders.filter(
      (o) => o.tableNumber === t.table_number && o.overallStatus !== "CANCELLED"
    );

    let status: TableInfo["status"] = "FREE";
    if (activeSession?.status === "BILL_REQUESTED") {
      status = "BILL_REQUESTED";
    } else if (tableOrders.some((o) => o.overallStatus === "READY")) {
      status = "READY";
    } else if (activeSession || tableOrders.length > 0) {
      status = "DINING";
    }

    return {
      id: t.id,
      tableNumber: t.table_number,
      capacity: t.capacity,
      token: t.qr_token,
      status,
      guestCount: activeSession ? activeSession.guest_count : 0,
      activeOrderCount: tableOrders.length,
    };
  });

  const serviceAlerts: ServiceAlert[] = (alertsRes.data || [])
    .map((a) => {
      const session = sessionById.get(a.session_id);
      const tableRow = session ? tableById.get(session.table_id) : undefined;
      if (!tableRow) return null;
      return {
        id: a.id,
        tableNumber: tableRow.table_number,
        type: normalizeAlertType(a.type),
        time: formatRelativeTime(a.created_at),
      };
    })
    .filter((x): x is ServiceAlert => x !== null);

  const settledBills: SettledBillRecord[] = (billsRes.data || []).map((b) => {
    const payments = (b.payments || []) as Array<{ payment_method: string }>;
    const sessionJoin = b.table_sessions as unknown as {
      tables?: { table_number?: number } | null;
    } | null;
    const rawMethod = payments[0]?.payment_method || "UPI_QR";
    const method: SettledBillRecord["paymentMethod"] =
      rawMethod === "CASH" || rawMethod === "ONLINE" || rawMethod === "CARD"
        ? rawMethod
        : "UPI_QR";

    return {
      id: b.invoice_number || b.id.slice(0, 8),
      tableNumber: sessionJoin?.tables?.table_number || 0,
      time: new Date(b.created_at).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      itemsCount: 0,
      subtotalPaise: b.subtotal_paise,
      taxPaise: b.tax_amount_paise,
      serviceChargePaise: b.service_charge_paise || 0,
      totalPaise: b.total_amount_paise,
      paymentMethod: method,
      status: "COMPLETED",
    };
  });

  const categories: Category[] = (categoriesRes.data || []).map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon || "🍽️",
  }));

  const menuItems: MenuItem[] = (menuRes.data || []).map((m) => ({
    id: m.id,
    categoryId: m.category_id,
    name: m.name,
    description: m.description || "",
    pricePaise: m.price_paise,
    taxPercent: m.tax_percent || 5,
    isVeg: m.is_veg,
    isAvailable: m.is_available,
    badge: m.badge || undefined,
    prepTimeMinutes: m.prep_time_minutes || 15,
    imageUrl: m.image_url || undefined,
  }));

  return {
    tables,
    orders,
    serviceAlerts,
    settledBills,
    categories,
    menuItems,
  };
}
