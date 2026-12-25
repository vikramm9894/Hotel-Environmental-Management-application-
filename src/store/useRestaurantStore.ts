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
  totalPaise: number;
  paymentMethod: "CASH" | "UPI_QR" | "ONLINE";
  status: "COMPLETED";
}

export interface StaffSession {
  id: string;
  name: string;
  role: "ADMIN" | "WAITER" | "KITCHEN";
}

export interface BillBreakdownInput {
  subtotalPaise: number;
  taxPaise: number;
  serviceChargePaise?: number;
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
    paymentMethod: "CASH" | "UPI_QR" | "ONLINE",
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
  logoutStaff: () => void;

  resetDemoState: () => void;

  // Realtime Broadcast Channel Listener
  initBroadcastSync: () => () => void;
}

const STAFF_DIRECTORY: Record<string, StaffSession> = {
  "1234": { id: "stf-admin", name: "Rajesh Manager", role: "ADMIN" },
  "5678": { id: "stf-waiter", name: "Walter Floor", role: "WAITER" },
  "9012": { id: "stf-kitchen", name: "Chef Sanjeev", role: "KITCHEN" },
};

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
          name: "Butter Chicken",
          quantity: 1,
          pricePaise: 34000,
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
          name: "Paneer Tikka",
          quantity: 1,
          pricePaise: 24000,
          taxPercent: 5,
          status: "READY",
        },
        {
          id: "it-4",
          name: "Chicken Hakka Noodles",
          quantity: 1,
          pricePaise: 25000,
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
          name: "Chili Paneer Gravy",
          quantity: 1,
          pricePaise: 23000,
          taxPercent: 5,
          status: "READY",
        },
        {
          id: "it-6",
          name: "Garlic Naan",
          quantity: 2,
          pricePaise: 5000,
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

// Global broadcast channel for cross-tab communication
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

export const useRestaurantStore = create<RestaurantStore>()(
  persist(
    (set, get) => ({
      ...createInitialState(),
      staffSession: null,

      // Place New Customer Order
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
      },

      // Waiter Marks Table Served
      markTableServed: (tableNumber) => {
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
      },

      // Mark Table Free & Clean
      markTableFree: (tableNumber) => {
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
      },

      // Resolve Service Alert
      resolveServiceAlert: (alertId) => {
        set((state) => ({
          serviceAlerts: state.serviceAlerts.filter((a) => a.id !== alertId),
        }));

        broadcastEvent("SERVICE_ALERT_RESOLVED", { alertId });
      },

      // Settle Bill (preserves optional exact integer breakdown when provided)
      settleBill: (tableNumber, paymentMethod, totalPaise, itemsCount, breakdown) => {
        const invoiceId = `INV-${Date.now().toString().slice(-4)}`;
        const subtotalPaise = breakdown?.subtotalPaise ?? Math.round((totalPaise * 100) / 105);
        const taxPaise = breakdown?.taxPaise ?? totalPaise - subtotalPaise;
        const serviceChargePaise = breakdown?.serviceChargePaise ?? 0;

        const newRecord: SettledBillRecord = {
          id: invoiceId,
          tableNumber,
          time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
          itemsCount,
          subtotalPaise,
          taxPaise,
          serviceChargePaise,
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
        return created;
      },

      updateMenuItem: (id, updates) => {
        set((state) => ({
          menuItems: state.menuItems.map((m) => (m.id === id ? { ...m, ...updates } : m)),
        }));
        broadcastEvent("MENU_UPDATED", { action: "UPDATE", id });
      },

      deleteMenuItem: (id) => {
        set((state) => ({
          menuItems: state.menuItems.filter((m) => m.id !== id),
        }));
        broadcastEvent("MENU_UPDATED", { action: "DELETE", id });
      },

      toggleMenuItemStock: (id) => {
        set((state) => ({
          menuItems: state.menuItems.map((m) =>
            m.id === id ? { ...m, isAvailable: !m.isAvailable } : m
          ),
        }));
        broadcastEvent("MENU_UPDATED", { action: "STOCK_TOGGLED", id });
      },

      addCategory: (name, icon = "🍽️") => {
        const created: Category = {
          id: `cat-${Date.now()}`,
          name: name.trim(),
          icon: icon.trim() || "🍽️",
        };
        set((state) => ({ categories: [...state.categories, created] }));
        broadcastEvent("CATEGORIES_UPDATED", { action: "ADD", id: created.id });
        return created;
      },

      deleteCategory: (id) => {
        set((state) => ({
          categories: state.categories.filter((c) => c.id !== id),
        }));
        broadcastEvent("CATEGORIES_UPDATED", { action: "DELETE", id });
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

      logoutStaff: () => {
        set({ staffSession: null });
        broadcastEvent("STAFF_LOGOUT");
      },

      // Reset Demo State back to pristine initial seed
      resetDemoState: () => {
        set({ ...createInitialState(), staffSession: null });
        if (typeof window !== "undefined") {
          localStorage.removeItem("hema_restaurant_storage");
          localStorage.removeItem("hema_cart_storage");
        }
        broadcastEvent("RESET_STATE");
      },

      // Cross-Tab Event Sync Hook
      initBroadcastSync: () => {
        if (typeof window === "undefined") return () => {};

        const rehydrateFromStorage = () => {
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

        return () => {
          broadcastChannel?.removeEventListener("message", rehydrateFromStorage);
          window.removeEventListener("storage", handleStorage);
        };
      },
    }),
    {
      name: "hema_restaurant_storage",
    }
  )
);
