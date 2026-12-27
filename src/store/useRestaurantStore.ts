import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  MOCK_TABLES,
  MOCK_CATEGORIES,
  MOCK_MENU_ITEMS,
  TableInfo,
  MenuItem,
  Category,
} from "@/lib/mockData";
import { KitchenTicket, KitchenOrderItem } from "@/components/kitchen/OrderTicketCard";
import { soundPlayer } from "@/lib/sound";
import { canTransition, OrderStatus, UserRole } from "@/lib/stateMachine";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export interface ServiceAlert {
  id: string;
  tableNumber: number;
  type: "WATER" | "WAITER" | "BILL" | "CUTLERY";
  time: string;
}

export interface SettledBillRecord {
  id: string;
  tableNumber: number;
  time: string;
  itemsCount: number;
  subtotalPaise: number;
  taxPaise: number;
  serviceChargePaise?: number;
  discountPaise?: number;
  roundOffPaise?: number;
  totalPaise: number;
  paymentMethod: "CASH" | "UPI_QR" | "CARD" | "ONLINE";
  status: "COMPLETED";
}

export interface StaffSession {
  id: string;
  name: string;
  role: "ADMIN" | "CASHIER" | "WAITER" | "KITCHEN";
}

export interface SplitPaymentLeg {
  method: "CASH" | "UPI_QR" | "CARD" | "ONLINE";
  amountPaise: number;
}

export interface BillBreakdownInput {
  subtotalPaise: number;
  taxPaise: number;
  serviceChargePaise?: number;
  discountPaise?: number;
  discountReason?: string;
  roundOffPaise?: number;
  payments?: SplitPaymentLeg[];
  staffPin?: string;
}

interface RestaurantStore {
  tables: TableInfo[];
  orders: KitchenTicket[];
  serviceAlerts: ServiceAlert[];
  settledBills: SettledBillRecord[];
  orderSequence: number;
  menuItems: MenuItem[];
  categories: Category[];
  staffSession: StaffSession | null;
  dataMode: "MOCK" | "SUPABASE";
  isSyncing: boolean;
  lastSyncedAt: number | null;

  // Order & Kitchen Actions
  placeOrder: (
    tableNumber: number,
    items: { item: MenuItem; quantity: number; notes?: string }[],
    orderNotes?: string
  ) => string;
  updateItemStatus: (
    ticketId: string,
    itemId: string,
    newStatus: "COOKING" | "READY"
  ) => void;
  cancelOrderItem: (
    ticketId: string,
    itemId: string,
    role: UserRole,
    reason?: string
  ) => { allowed: boolean; error?: string };
  voidTicket: (
    ticketId: string,
    reason: string,
    role?: UserRole
  ) => { allowed: boolean; error?: string };
  markTicketReady: (ticketId: string) => void;
  markTableServed: (tableNumber: number) => void;
  markTableFree: (tableNumber: number) => void;

  // Service Alerts & Billing
  createServiceAlert: (
    tableNumber: number,
    type: "WATER" | "WAITER" | "BILL" | "CUTLERY"
  ) => void;
  resolveServiceAlert: (alertId: string) => void;
  settleBill: (
    tableNumber: number,
    paymentMethod: "CASH" | "UPI_QR" | "CARD" | "ONLINE",
    amountPaise: number,
    itemsCount: number,
    breakdown?: BillBreakdownInput
  ) => string;

  // Menu & Category CRUD
  addMenuItem: (item: Omit<MenuItem, "id">) => MenuItem;
  updateMenuItem: (id: string, updates: Partial<MenuItem>) => void;
  deleteMenuItem: (id: string) => void;
  toggleMenuItemStock: (id: string) => void;
  addCategory: (name: string, icon?: string) => Category;
  deleteCategory: (id: string) => void;

  // Staff Terminal Session
  loginStaff: (pin: string) => StaffSession | null;
  setStaffSession: (session: StaffSession | null) => void;
  logoutStaff: () => void;

  resetDemoState: () => void;

  // Realtime Cloud Sync & Cross-Tab Listener
  syncFromServer: () => Promise<void>;
  initBroadcastSync: () => () => void;
}

const STAFF_DIRECTORY: Record<string, StaffSession> = {
  "1234": { id: "stf-admin", name: "Rajesh Manager", role: "ADMIN" },
  "2468": { id: "stf-cashier", name: "Priya Cashier", role: "CASHIER" },
  "5678": { id: "stf-waiter", name: "Walter Floor", role: "WAITER" },
  "9012": { id: "stf-kitchen", name: "Chef Sanjeev", role: "KITCHEN" },
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id?: string) => Boolean(id && UUID_REGEX.test(id));
const canCallBackend = () => typeof window !== "undefined" && isSupabaseConfigured;

function createInitialOrders(): KitchenTicket[] {
  return [
    {
      id: "ticket-102",
      orderToken: "K-102",
      tableNumber: 2,
      placedAt: new Date(Date.now() - 4 * 60 * 1000),
      overallStatus: "COOKING",
      items: [
        {
          id: "it-1",
          name: "Paneer Butter Masala",
          quantity: 1,
          pricePaise: 18500,
          taxPercent: 5,
          status: "COOKING",
          notes: "Extra spicy",
        },
        {
          id: "it-2",
          name: "Butter Naan",
          quantity: 2,
          pricePaise: 4000,
          taxPercent: 5,
          status: "COOKING",
        },
      ],
    },
    {
      id: "ticket-099",
      orderToken: "K-099",
      tableNumber: 5,
      placedAt: new Date(Date.now() - 9 * 60 * 1000),
      overallStatus: "COOKING",
      items: [
        {
          id: "it-3",
          name: "Paneer Tikka Dry",
          quantity: 1,
          pricePaise: 18500,
          taxPercent: 5,
          status: "READY",
        },
        {
          id: "it-4",
          name: "Veg. Hakka Noodles",
          quantity: 1,
          pricePaise: 15500,
          taxPercent: 5,
          status: "COOKING",
        },
      ],
    },
    {
      id: "ticket-100",
      orderToken: "K-100",
      tableNumber: 3,
      placedAt: new Date(Date.now() - 14 * 60 * 1000),
      overallStatus: "READY",
      items: [
        {
          id: "it-5",
          name: "Paneer Chilly Gravy",
          quantity: 1,
          pricePaise: 19000,
          taxPercent: 5,
          status: "READY",
        },
        {
          id: "it-6",
          name: "Butter Garlic Naan",
          quantity: 2,
          pricePaise: 7000,
          taxPercent: 5,
          status: "READY",
        },
      ],
    },
  ];
}

function createInitialState() {
  return {
    tables: MOCK_TABLES.map((t) => ({ ...t })),
    orderSequence: 104,
    serviceAlerts: [
      { id: "alt-1", tableNumber: 2, type: "WAITER" as const, time: "2m ago" },
      { id: "alt-2", tableNumber: 7, type: "BILL" as const, time: "5m ago" },
    ],
    orders: createInitialOrders(),
    settledBills: [
      { id: "INV-1018", tableNumber: 2, time: "18:02", itemsCount: 4, subtotalPaise: 73000, taxPaise: 3650, totalPaise: 76650, paymentMethod: "UPI_QR" as const, status: "COMPLETED" as const },
      { id: "INV-1017", tableNumber: 5, time: "17:45", itemsCount: 3, subtotalPaise: 62000, taxPaise: 3100, totalPaise: 65100, paymentMethod: "ONLINE" as const, status: "COMPLETED" as const },
      { id: "INV-1016", tableNumber: 3, time: "17:15", itemsCount: 6, subtotalPaise: 124000, taxPaise: 6200, totalPaise: 130200, paymentMethod: "CASH" as const, status: "COMPLETED" as const },
      { id: "INV-1015", tableNumber: 7, time: "16:50", itemsCount: 2, subtotalPaise: 45000, taxPaise: 2250, totalPaise: 47250, paymentMethod: "UPI_QR" as const, status: "COMPLETED" as const },
      { id: "INV-1014", tableNumber: 1, time: "16:20", itemsCount: 5, subtotalPaise: 98000, taxPaise: 4900, totalPaise: 102900, paymentMethod: "ONLINE" as const, status: "COMPLETED" as const },
    ],
    menuItems: MOCK_MENU_ITEMS.map((m) => ({ ...m })),
    categories: MOCK_CATEGORIES.map((c) => ({ ...c })),
  };
}

function mapKitchenStatusToMachine(status: KitchenOrderItem["status"]): OrderStatus {
  if (status === "NEW") return "PLACED";
  return status;
}

function deriveOverallTicketStatus(
  items: KitchenOrderItem[],
  currentOverall: KitchenTicket["overallStatus"]
): KitchenTicket["overallStatus"] {
  const active = items.filter((it) => it.status !== "CANCELLED");
  if (active.length === 0) return "CANCELLED";
  if (currentOverall === "SERVED") return "SERVED";
  if (active.every((it) => it.status === "READY")) return "READY";
  if (active.some((it) => it.status === "COOKING" || it.status === "READY")) return "COOKING";
  return "NEW";
}

function deriveTableStatus(
  table: TableInfo,
  updatedOrders: KitchenTicket[]
): TableInfo["status"] {
  if (table.status === "BILL_REQUESTED") return "BILL_REQUESTED";
  const tableOrders = updatedOrders.filter(
    (o) => o.tableNumber === table.tableNumber && o.overallStatus !== "CANCELLED"
  );
  if (tableOrders.length === 0) return "FREE";
  if (tableOrders.some((o) => o.overallStatus === "READY")) return "READY";
  return "DINING";
}

// Global broadcast channel for same-browser cross-tab communication
let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  broadcastChannel = new BroadcastChannel("hema_restaurant_realtime");
}

function broadcastEvent(type: string, payload?: unknown) {
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type, payload, timestamp: Date.now() });
    } catch (e) {
      console.warn("Broadcast postMessage error:", e);
    }
  }
}

// Singleton Realtime WebSocket subscription manager
let activeRealtimeRefCount = 0;
let activeRealtimeChannel: ReturnType<typeof supabase.channel> | null = null;
let realtimeDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRealtimeSync(syncFn: () => Promise<void>) {
  if (realtimeDebounceTimer) clearTimeout(realtimeDebounceTimer);
  realtimeDebounceTimer = setTimeout(() => {
    void syncFn();
  }, 150);
}

async function apiMutate(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: Record<string, unknown>,
  onDone?: () => void
) {
  try {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      console.warn(`Supabase API ${method} ${url} warning:`, errData?.error || res.status);
    }
  } catch (err) {
    console.warn(`Supabase API ${method} ${url} network error:`, err);
  } finally {
    onDone?.();
  }
}

export const useRestaurantStore = create<RestaurantStore>()(
  persist(
    (set, get) => ({
      ...createInitialState(),
      staffSession: null,
      dataMode: isSupabaseConfigured ? "SUPABASE" : "MOCK",
      isSyncing: false,
      lastSyncedAt: null,

      // Pull full live snapshot from /api/snapshot (Supabase Cloud)
      syncFromServer: async () => {
        if (!canCallBackend()) return;
        set({ isSyncing: true });
        try {
          const res = await fetch("/api/snapshot", { cache: "no-store" });
          if (!res.ok) return;
          const payload = await res.json();
          if (payload?.mode === "SUPABASE" && payload?.snapshot) {
            const snap = payload.snapshot;
            const parsedOrders: KitchenTicket[] = (snap.orders || []).map(
              (o: KitchenTicket & { placedAt: string | Date }) => ({
                ...o,
                placedAt: new Date(o.placedAt),
              })
            );
            set({
              tables: snap.tables || [],
              orders: parsedOrders,
              serviceAlerts: snap.serviceAlerts || [],
              settledBills: snap.settledBills || [],
              categories: snap.categories || [],
              menuItems: snap.menuItems || [],
              dataMode: "SUPABASE",
              lastSyncedAt: Date.now(),
            });
          }
        } catch (err) {
          console.warn("Snapshot sync failed (using cached state):", err);
        } finally {
          set({ isSyncing: false });
        }
      },

      // Place New Customer Order (Optimistic UI + atomic Supabase rpc_place_order)
      placeOrder: (tableNumber, cartItems, orderNotes) => {
        const nextSeq = get().orderSequence + 1;
        const orderToken = `K-${nextSeq}`;
        const trimmedOrderNotes = orderNotes?.trim();

        const kitchenItems: KitchenOrderItem[] = cartItems.map((ci, idx) => ({
          id: `ki-${Date.now()}-${idx}`,
          name: ci.item.name,
          quantity: ci.quantity,
          pricePaise: ci.item.pricePaise,
          taxPercent: ci.item.taxPercent ?? 5,
          notes: ci.notes || (idx === 0 && trimmedOrderNotes ? trimmedOrderNotes : undefined),
          status: "NEW",
        }));

        const newTicket: KitchenTicket = {
          id: `ticket-${nextSeq}`,
          orderToken,
          tableNumber,
          placedAt: new Date(),
          items: kitchenItems,
          overallStatus: "NEW",
        };

        set((state) => ({
          orderSequence: nextSeq,
          orders: [newTicket, ...state.orders],
          tables: state.tables.map((t) =>
            t.tableNumber === tableNumber
              ? {
                  ...t,
                  status: t.status === "BILL_REQUESTED" ? "BILL_REQUESTED" : "DINING",
                  guestCount: t.guestCount || 2,
                  activeOrderCount: (t.activeOrderCount || 0) + 1,
                }
              : t
          ),
        }));

        soundPlayer.playChime();
        broadcastEvent("ORDER_PLACED", { orderToken, tableNumber });

        if (canCallBackend()) {
          void apiMutate(
            "/api/orders",
            "POST",
            {
              tableNumber,
              orderNotes: trimmedOrderNotes,
              items: cartItems.map((ci) => ({
                itemId: ci.item.id,
                name: ci.item.name,
                quantity: ci.quantity,
                notes: ci.notes,
              })),
            },
            () => void get().syncFromServer()
          );
        }

        return orderToken;
      },

      // Update Item Status in Kitchen
      updateItemStatus: (ticketId, itemId, newStatus) => {
        set((state) => {
          let affectedTableNumber = 0;

          const updatedOrders = state.orders.map((t) => {
            if (t.id !== ticketId) return t;
            affectedTableNumber = t.tableNumber;
            const updatedItems = t.items.map((it) =>
              it.id === itemId ? { ...it, status: newStatus } : it
            );
            return {
              ...t,
              items: updatedItems,
              overallStatus: deriveOverallTicketStatus(updatedItems, t.overallStatus),
            };
          });

          const updatedTables = state.tables.map((t) =>
            t.tableNumber === affectedTableNumber
              ? { ...t, status: deriveTableStatus(t, updatedOrders) }
              : t
          );

          return { orders: updatedOrders, tables: updatedTables };
        });

        broadcastEvent("ITEM_STATUS_CHANGED", { ticketId, itemId, newStatus });

        if (canCallBackend() && isUuid(itemId)) {
          const staffId = get().staffSession?.id;
          void apiMutate(
            "/api/orders",
            "PATCH",
            {
              itemId,
              status: newStatus,
              staffId: isUuid(staffId) ? staffId : undefined,
            },
            () => void get().syncFromServer()
          );
        }
      },

      // Cancel single order item enforcing finite state machine
      cancelOrderItem: (ticketId, itemId, role, reason) => {
        const ticket = get().orders.find((o) => o.id === ticketId);
        const item = ticket?.items.find((it) => it.id === itemId);
        if (!ticket || !item) {
          return { allowed: false, error: "Order item not found." };
        }

        const machineStatus = mapKitchenStatusToMachine(item.status);
        const check = canTransition(machineStatus, "CANCELLED", role);
        if (!check.allowed) {
          return check;
        }

        set((state) => {
          const updatedOrders = state.orders.map((t) => {
            if (t.id !== ticketId) return t;
            const updatedItems = t.items.map((it) =>
              it.id === itemId
                ? {
                    ...it,
                    status: "CANCELLED" as const,
                    cancelledReason: reason || "Cancelled by guest",
                  }
                : it
            );
            return {
              ...t,
              items: updatedItems,
              overallStatus: deriveOverallTicketStatus(updatedItems, t.overallStatus),
            };
          });

          const updatedTables = state.tables.map((t) =>
            t.tableNumber === ticket.tableNumber
              ? { ...t, status: deriveTableStatus(t, updatedOrders) }
              : t
          );

          return { orders: updatedOrders, tables: updatedTables };
        });

        broadcastEvent("ITEM_CANCELLED", { ticketId, itemId });

        if (canCallBackend() && isUuid(itemId)) {
          const staffId = get().staffSession?.id;
          void apiMutate(
            "/api/orders",
            "PATCH",
            {
              itemId,
              status: "CANCELLED",
              cancelReason: reason || "Cancelled by guest",
              staffId: isUuid(staffId) ? staffId : undefined,
            },
            () => void get().syncFromServer()
          );
        }

        return { allowed: true };
      },

      // Void an entire kitchen ticket with mandatory reason (Staff authorization)
      voidTicket: (ticketId, reason, role = "KITCHEN") => {
        if (role !== "KITCHEN" && role !== "ADMIN" && role !== "WAITER") {
          return { allowed: false, error: "Only staff can void a kitchen ticket." };
        }
        if (!reason.trim()) {
          return { allowed: false, error: "Please provide a reason before voiding." };
        }

        const ticket = get().orders.find((o) => o.id === ticketId);
        if (!ticket) {
          return { allowed: false, error: "Ticket not found." };
        }

        set((state) => {
          const updatedOrders = state.orders.map((t) => {
            if (t.id !== ticketId) return t;
            return {
              ...t,
              overallStatus: "CANCELLED" as const,
              items: t.items.map((it) =>
                it.status === "CANCELLED"
                  ? it
                  : { ...it, status: "CANCELLED" as const, cancelledReason: reason.trim() }
              ),
            };
          });

          const updatedTables = state.tables.map((t) =>
            t.tableNumber === ticket.tableNumber
              ? { ...t, status: deriveTableStatus(t, updatedOrders) }
              : t
          );

          return { orders: updatedOrders, tables: updatedTables };
        });

        broadcastEvent("TICKET_VOIDED", { ticketId, reason });

        if (canCallBackend() && isUuid(ticketId)) {
          const staffId = get().staffSession?.id;
          void apiMutate(
            "/api/orders",
            "PATCH",
            {
              ticketId,
              action: "VOID",
              cancelReason: reason.trim(),
              staffId: isUuid(staffId) ? staffId : undefined,
            },
            () => void get().syncFromServer()
          );
        }

        return { allowed: true };
      },

      // Mark Entire Ticket Ready in Kitchen
      markTicketReady: (ticketId) => {
        let tableNum = 0;
        set((state) => {
          const updatedOrders = state.orders.map((t) => {
            if (t.id !== ticketId) return t;
            tableNum = t.tableNumber;
            return {
              ...t,
              overallStatus: "READY" as const,
              items: t.items.map((it) =>
                it.status === "CANCELLED" ? it : { ...it, status: "READY" as const }
              ),
            };
          });

          const updatedTables = state.tables.map((t) =>
            t.tableNumber === tableNum ? { ...t, status: "READY" as const } : t
          );

          return { orders: updatedOrders, tables: updatedTables };
        });

        soundPlayer.playChime();
        broadcastEvent("TICKET_READY", { ticketId, tableNumber: tableNum });

        if (canCallBackend() && isUuid(ticketId)) {
          void apiMutate(
            "/api/orders",
            "PATCH",
            { ticketId, action: "MARK_READY" },
            () => void get().syncFromServer()
          );
        }
      },

      // Waiter Marks Table Served
      markTableServed: (tableNumber) => {
        const ticketsToServe = get().orders.filter(
          (o) =>
            o.tableNumber === tableNumber &&
            o.overallStatus !== "CANCELLED" &&
            o.overallStatus !== "SERVED" &&
            isUuid(o.id)
        );

        set((state) => ({
          tables: state.tables.map((t) =>
            t.tableNumber === tableNumber ? { ...t, status: "DINING" } : t
          ),
          orders: state.orders.map((o) =>
            o.tableNumber === tableNumber && o.overallStatus !== "CANCELLED"
              ? { ...o, overallStatus: "SERVED" }
              : o
          ),
        }));

        soundPlayer.playChime();
        broadcastEvent("TABLE_SERVED", { tableNumber });

        if (canCallBackend() && ticketsToServe.length > 0) {
          void Promise.all(
            ticketsToServe.map((t) =>
              fetch("/api/orders", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ticketId: t.id, action: "SERVE" }),
              })
            )
          ).finally(() => void get().syncFromServer());
        }
      },

      // Mark Table Free & Clean
      markTableFree: (tableNumber) => {
        const tableInfo = get().tables.find((t) => t.tableNumber === tableNumber);
        set((state) => ({
          tables: state.tables.map((t) =>
            t.tableNumber === tableNumber
              ? { ...t, status: "FREE", guestCount: 0, activeOrderCount: 0 }
              : t
          ),
          orders: state.orders.filter((o) => o.tableNumber !== tableNumber),
          serviceAlerts: state.serviceAlerts.filter((a) => a.tableNumber !== tableNumber),
        }));

        broadcastEvent("TABLE_FREED", { tableNumber });

        if (canCallBackend() && tableInfo?.token) {
          void apiMutate(
            `/api/tables/${encodeURIComponent(tableInfo.token)}`,
            "PATCH",
            { action: "CLOSE_SESSION" },
            () => void get().syncFromServer()
          );
        }
      },

      // Create Service Alert (Water, Waiter, Bill, Cutlery)
      createServiceAlert: (tableNumber, type) => {
        const newAlert: ServiceAlert = {
          id: `alt-${Date.now()}`,
          tableNumber,
          type,
          time: "Just now",
        };

        set((state) => ({
          serviceAlerts: [newAlert, ...state.serviceAlerts],
          tables: state.tables.map((t) =>
            t.tableNumber === tableNumber && type === "BILL"
              ? { ...t, status: "BILL_REQUESTED" }
              : t
          ),
        }));

        soundPlayer.playChime();
        broadcastEvent("SERVICE_ALERT_CREATED", newAlert);

        if (canCallBackend()) {
          void apiMutate(
            "/api/service-requests",
            "POST",
            { tableNumber, type },
            () => void get().syncFromServer()
          );
        }
      },

      // Resolve Service Alert
      resolveServiceAlert: (alertId) => {
        set((state) => ({
          serviceAlerts: state.serviceAlerts.filter((a) => a.id !== alertId),
        }));

        broadcastEvent("SERVICE_ALERT_RESOLVED", { alertId });

        if (canCallBackend() && isUuid(alertId)) {
          void apiMutate(
            "/api/service-requests",
            "PATCH",
            { alertId, status: "RESOLVED" },
            () => void get().syncFromServer()
          );
        }
      },

      // Settle Bill (Cashier/Admin verified via HTTP-only session cookie or explicit staffPin)
      settleBill: (tableNumber, paymentMethod, totalPaise, itemsCount, breakdown) => {
        const invoiceId = `INV-${Date.now().toString().slice(-4)}`;
        const subtotalPaise = breakdown?.subtotalPaise ?? Math.round((totalPaise * 100) / 105);
        const taxPaise = breakdown?.taxPaise ?? totalPaise - subtotalPaise;
        const serviceChargePaise = breakdown?.serviceChargePaise ?? 0;
        const discountPaise = breakdown?.discountPaise ?? 0;
        const roundOffPaise = breakdown?.roundOffPaise ?? 0;

        const newRecord: SettledBillRecord = {
          id: invoiceId,
          tableNumber,
          time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
          itemsCount,
          subtotalPaise,
          taxPaise,
          serviceChargePaise,
          discountPaise,
          roundOffPaise,
          totalPaise,
          paymentMethod,
          status: "COMPLETED",
        };

        set((state) => ({
          settledBills: [newRecord, ...state.settledBills],
          tables: state.tables.map((t) =>
            t.tableNumber === tableNumber
              ? { ...t, status: "FREE", guestCount: 0, activeOrderCount: 0 }
              : t
          ),
          orders: state.orders.filter((o) => o.tableNumber !== tableNumber),
          serviceAlerts: state.serviceAlerts.filter(
            (a) => !(a.tableNumber === tableNumber && a.type === "BILL")
          ),
        }));

        broadcastEvent("BILL_SETTLED", newRecord);

        if (canCallBackend()) {
          void apiMutate(
            "/api/bills/settle",
            "POST",
            {
              tableNumber,
              paymentMethod,
              payments: breakdown?.payments,
              applyServiceCharge: serviceChargePaise > 0,
              discountPaise,
              discountReason: breakdown?.discountReason,
              staffPin: breakdown?.staffPin,
            },
            () => void get().syncFromServer()
          );
        }

        return invoiceId;
      },

      // Menu & Category CRUD Actions
      addMenuItem: (item) => {
        const created: MenuItem = {
          ...item,
          id: `item-custom-${Date.now()}`,
        };
        set((state) => ({ menuItems: [created, ...state.menuItems] }));
        broadcastEvent("MENU_UPDATED", { action: "ADD", id: created.id });

        if (canCallBackend()) {
          void apiMutate(
            "/api/menu",
            "POST",
            {
              categoryId: item.categoryId,
              name: item.name,
              description: item.description,
              pricePaise: item.pricePaise,
              taxPercent: item.taxPercent,
              isVeg: item.isVeg,
              isAvailable: item.isAvailable,
              badge: item.badge,
              prepTimeMinutes: item.prepTimeMinutes,
              imageUrl: item.imageUrl,
            },
            () => void get().syncFromServer()
          );
        }

        return created;
      },

      updateMenuItem: (id, updates) => {
        set((state) => ({
          menuItems: state.menuItems.map((m) => (m.id === id ? { ...m, ...updates } : m)),
        }));
        broadcastEvent("MENU_UPDATED", { action: "UPDATE", id });

        if (canCallBackend() && isUuid(id)) {
          void apiMutate(
            "/api/menu",
            "PATCH",
            { id, ...updates },
            () => void get().syncFromServer()
          );
        }
      },

      deleteMenuItem: (id) => {
        set((state) => ({
          menuItems: state.menuItems.filter((m) => m.id !== id),
        }));
        broadcastEvent("MENU_UPDATED", { action: "DELETE", id });

        if (canCallBackend() && isUuid(id)) {
          void apiMutate(
            `/api/menu?id=${encodeURIComponent(id)}`,
            "DELETE",
            undefined,
            () => void get().syncFromServer()
          );
        }
      },

      toggleMenuItemStock: (id) => {
        const current = get().menuItems.find((m) => m.id === id);
        const nextAvail = current ? !current.isAvailable : true;

        set((state) => ({
          menuItems: state.menuItems.map((m) =>
            m.id === id ? { ...m, isAvailable: nextAvail } : m
          ),
        }));
        broadcastEvent("MENU_UPDATED", { action: "STOCK_TOGGLED", id });

        if (canCallBackend() && isUuid(id)) {
          void apiMutate(
            "/api/menu",
            "PATCH",
            { id, isAvailable: nextAvail },
            () => void get().syncFromServer()
          );
        }
      },

      addCategory: (name, icon = "🍽️") => {
        const created: Category = {
          id: `cat-${Date.now()}`,
          name: name.trim(),
          icon: icon.trim() || "🍽️",
        };
        set((state) => ({ categories: [...state.categories, created] }));
        broadcastEvent("CATEGORIES_UPDATED", { action: "ADD", id: created.id });

        if (canCallBackend()) {
          void apiMutate(
            "/api/categories",
            "POST",
            { name: created.name, icon: created.icon },
            () => void get().syncFromServer()
          );
        }

        return created;
      },

      deleteCategory: (id) => {
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
        }));
        broadcastEvent("CATEGORIES_UPDATED", { action: "DELETE", id });

        if (canCallBackend() && isUuid(id)) {
          void apiMutate(
            `/api/categories?id=${encodeURIComponent(id)}`,
            "DELETE",
            undefined,
            () => void get().syncFromServer()
          );
        }
      },

      // Staff Terminal Session Actions
      loginStaff: (pin) => {
        const found = STAFF_DIRECTORY[pin] || null;
        if (found) {
          set({ staffSession: found });
          broadcastEvent("STAFF_LOGIN", { role: found.role });
        }
        return found;
      },

      setStaffSession: (session) => {
        set({ staffSession: session });
        broadcastEvent("STAFF_LOGIN", { role: session?.role || null });
      },

      logoutStaff: () => {
        set({ staffSession: null });
        broadcastEvent("STAFF_LOGOUT");
        if (typeof window !== "undefined") {
          void fetch("/api/auth/pin", { method: "DELETE" }).catch(() => {});
        }
      },

      // Reset Demo State (in Supabase mode, refreshes live snapshot instead of wiping cloud data)
      resetDemoState: () => {
        if (canCallBackend() && get().dataMode === "SUPABASE") {
          void get().syncFromServer();
          return;
        }
        set({ ...createInitialState(), staffSession: null });
        if (typeof window !== "undefined") {
          localStorage.removeItem("hema_restaurant_storage");
          localStorage.removeItem("hema_cart_storage");
        }
        broadcastEvent("RESET_STATE");
      },

      // Cross-Tab + Supabase Cloud Realtime Event Sync Hook
      initBroadcastSync: () => {
        if (typeof window === "undefined") return () => {};

        const rehydrateFromStorage = () => {
          // Avoid overwriting live cloud snapshot with stale local storage when Supabase mode is active
          if (get().dataMode === "SUPABASE") return;
          const raw = localStorage.getItem("hema_restaurant_storage");
          if (!raw) return;
          try {
            const parsed = JSON.parse(raw);
            if (parsed?.state) {
              const incoming = { ...parsed.state };
              if (incoming.orders) {
                incoming.orders = incoming.orders.map((o: KitchenTicket) => ({
                  ...o,
                  placedAt: new Date(o.placedAt),
                }));
              }
              set(incoming);
            }
          } catch (e) {
            console.warn("Failed to parse storage sync:", e);
          }
        };

        const handleStorage = (event: StorageEvent) => {
          if (event.key === "hema_restaurant_storage") {
            rehydrateFromStorage();
          }
        };

        broadcastChannel?.addEventListener("message", rehydrateFromStorage);
        window.addEventListener("storage", handleStorage);

        // Live Supabase Cloud Snapshot & Realtime WebSocket Subscription
        let subscribedCloud = false;
        if (isSupabaseConfigured) {
          subscribedCloud = true;
          void get().syncFromServer();

          activeRealtimeRefCount += 1;
          if (!activeRealtimeChannel) {
            const tables = [
              "orders",
              "order_items",
              "service_requests",
              "table_sessions",
              "bills",
              "menu_items",
              "categories",
            ];
            let channel = supabase.channel("hema_live_sync");
            for (const table of tables) {
              channel = channel.on(
                "postgres_changes",
                { event: "*", schema: "public", table },
                (payload) => {
                  if (
                    payload.eventType === "INSERT" &&
                    (table === "orders" || table === "service_requests")
                  ) {
                    soundPlayer.playChime();
                  }
                  scheduleRealtimeSync(() => get().syncFromServer());
                }
              );
            }
            activeRealtimeChannel = channel.subscribe();
          }
        }

        return () => {
          broadcastChannel?.removeEventListener("message", rehydrateFromStorage);
          window.removeEventListener("storage", handleStorage);

          if (subscribedCloud) {
            activeRealtimeRefCount = Math.max(0, activeRealtimeRefCount - 1);
            if (activeRealtimeRefCount === 0 && activeRealtimeChannel) {
              void supabase.removeChannel(activeRealtimeChannel);
              activeRealtimeChannel = null;
            }
          }
        };
      },
    }),
    {
      name: "hema_restaurant_storage",
    }
  )
);
