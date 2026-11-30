import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MOCK_TABLES, TableInfo, MenuItem } from "@/lib/mockData";
import { KitchenTicket, KitchenOrderItem } from "@/components/kitchen/OrderTicketCard";
import { soundPlayer } from "@/lib/sound";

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
  totalPaise: number;
  paymentMethod: "CASH" | "UPI_QR" | "ONLINE";
  status: "COMPLETED";
}

interface RestaurantStore {
  tables: TableInfo[];
  orders: KitchenTicket[];
  serviceAlerts: ServiceAlert[];
  settledBills: SettledBillRecord[];
  orderSequence: number;

  // Actions
  placeOrder: (
    tableNumber: number,
    items: { item: MenuItem; quantity: number; notes?: string }[]
  ) => string;
  updateItemStatus: (
    ticketId: string,
    itemId: string,
    newStatus: "COOKING" | "READY"
  ) => void;
  markTicketReady: (ticketId: string) => void;
  markTableServed: (tableNumber: number) => void;
  markTableFree: (tableNumber: number) => void;
  createServiceAlert: (
    tableNumber: number,
    type: "WATER" | "WAITER" | "BILL" | "CUTLERY"
  ) => void;
  resolveServiceAlert: (alertId: string) => void;
  settleBill: (
    tableNumber: number,
    paymentMethod: "CASH" | "UPI_QR" | "ONLINE",
    amountPaise: number,
    itemsCount: number
  ) => string;
  resetDemoState: () => void;

  // Realtime Broadcast Channel Listener
  initBroadcastSync: () => () => void;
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
      tables: MOCK_TABLES,
      orderSequence: 104,
      serviceAlerts: [
        { id: "alt-1", tableNumber: 2, type: "WAITER", time: "2m ago" },
        { id: "alt-2", tableNumber: 7, type: "BILL", time: "5m ago" },
      ],
      orders: [
        {
          id: "ticket-102",
          orderToken: "K-102",
          tableNumber: 2,
          placedAt: new Date(Date.now() - 4 * 60 * 1000),
          overallStatus: "COOKING",
          items: [
            { id: "it-1", name: "Butter Chicken", quantity: 1, status: "COOKING", notes: "Extra spicy" },
            { id: "it-2", name: "Butter Naan", quantity: 2, status: "COOKING" },
          ],
        },
        {
          id: "ticket-099",
          orderToken: "K-099",
          tableNumber: 5,
          placedAt: new Date(Date.now() - 9 * 60 * 1000),
          overallStatus: "COOKING",
          items: [
            { id: "it-3", name: "Paneer Tikka", quantity: 1, status: "READY" },
            { id: "it-4", name: "Chicken Hakka Noodles", quantity: 1, status: "COOKING" },
          ],
        },
        {
          id: "ticket-100",
          orderToken: "K-100",
          tableNumber: 3,
          placedAt: new Date(Date.now() - 14 * 60 * 1000),
          overallStatus: "READY",
          items: [
            { id: "it-5", name: "Hara Bhara Kebab", quantity: 1, status: "READY" },
            { id: "it-6", name: "Veg Fried Rice", quantity: 1, status: "READY" },
          ],
        },
      ],
      settledBills: [
        { id: "INV-1018", tableNumber: 2, time: "18:02", itemsCount: 4, subtotalPaise: 73000, taxPaise: 3650, totalPaise: 76650, paymentMethod: "UPI_QR", status: "COMPLETED" },
        { id: "INV-1017", tableNumber: 5, time: "17:45", itemsCount: 3, subtotalPaise: 62000, taxPaise: 3100, totalPaise: 65100, paymentMethod: "ONLINE", status: "COMPLETED" },
        { id: "INV-1016", tableNumber: 3, time: "17:15", itemsCount: 6, subtotalPaise: 124000, taxPaise: 6200, totalPaise: 130200, paymentMethod: "CASH", status: "COMPLETED" },
        { id: "INV-1015", tableNumber: 7, time: "16:50", itemsCount: 2, subtotalPaise: 45000, taxPaise: 2250, totalPaise: 47250, paymentMethod: "UPI_QR", status: "COMPLETED" },
        { id: "INV-1014", tableNumber: 1, time: "16:20", itemsCount: 5, subtotalPaise: 98000, taxPaise: 4900, totalPaise: 102900, paymentMethod: "ONLINE", status: "COMPLETED" },
      ],

      // Place New Customer Order
      placeOrder: (tableNumber, cartItems) => {
        const nextSeq = get().orderSequence + 1;
        const orderToken = `K-${nextSeq}`;

        const kitchenItems: KitchenOrderItem[] = cartItems.map((ci, idx) => ({
          id: `ki-${Date.now()}-${idx}`,
          name: ci.item.name,
          quantity: ci.quantity,
          notes: ci.notes,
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
              ? { ...t, status: "DINING", guestCount: t.guestCount || 2, activeOrderCount: (t.activeOrderCount || 0) + 1 }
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
          let isAllReady = false;

          const updatedOrders = state.orders.map((t) => {
            if (t.id !== ticketId) return t;
            affectedTableNumber = t.tableNumber;
            const updatedItems = t.items.map((it) =>
              it.id === itemId ? { ...it, status: newStatus } : it
            );
            isAllReady = updatedItems.every((it) => it.status === "READY");
            return {
              ...t,
              items: updatedItems,
              overallStatus: isAllReady ? ("READY" as const) : ("COOKING" as const),
            };
          });

          const updatedTables = state.tables.map((t) =>
            t.tableNumber === affectedTableNumber
              ? { ...t, status: isAllReady ? ("READY" as const) : ("DINING" as const) }
              : t
          );

          return { orders: updatedOrders, tables: updatedTables };
        });

        broadcastEvent("ITEM_STATUS_CHANGED", { ticketId, itemId, newStatus });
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
              items: t.items.map((it) => ({ ...it, status: "READY" as const })),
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
            o.tableNumber === tableNumber ? { ...o, overallStatus: "SERVED" } : o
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
        }));

        broadcastEvent("TABLE_FREED", { tableNumber });
      },

      // Create Service Alert (Water, Waiter, Bill)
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

      // Settle Bill
      settleBill: (tableNumber, paymentMethod, totalPaise, itemsCount) => {
        const invoiceId = `INV-${Date.now().toString().slice(-4)}`;
        const subtotalPaise = Math.round((totalPaise * 100) / 105);
        const taxPaise = totalPaise - subtotalPaise;

        const newRecord: SettledBillRecord = {
          id: invoiceId,
          tableNumber,
          time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
          itemsCount,
          subtotalPaise,
          taxPaise,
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
        }));

        broadcastEvent("BILL_SETTLED", newRecord);
        return invoiceId;
      },

      // Reset Demo State back to pristine initial seed
      resetDemoState: () => {
        set({
          tables: MOCK_TABLES,
          orderSequence: 104,
          serviceAlerts: [
            { id: "alt-1", tableNumber: 2, type: "WAITER", time: "2m ago" },
            { id: "alt-2", tableNumber: 7, type: "BILL", time: "5m ago" },
          ],
          orders: [
            {
              id: "ticket-102",
              orderToken: "K-102",
              tableNumber: 2,
              placedAt: new Date(Date.now() - 4 * 60 * 1000),
              overallStatus: "COOKING",
              items: [
                { id: "it-1", name: "Butter Chicken", quantity: 1, status: "COOKING", notes: "Extra spicy" },
                { id: "it-2", name: "Butter Naan", quantity: 2, status: "COOKING" },
              ],
            },
            {
              id: "ticket-099",
              orderToken: "K-099",
              tableNumber: 5,
              placedAt: new Date(Date.now() - 9 * 60 * 1000),
              overallStatus: "COOKING",
              items: [
                { id: "it-3", name: "Paneer Tikka", quantity: 1, status: "READY" },
                { id: "it-4", name: "Chicken Hakka Noodles", quantity: 1, status: "COOKING" },
              ],
            },
            {
              id: "ticket-100",
              orderToken: "K-100",
              tableNumber: 3,
              placedAt: new Date(Date.now() - 14 * 60 * 1000),
              overallStatus: "READY",
              items: [
                { id: "it-5", name: "Hara Bhara Kebab", quantity: 1, status: "READY" },
                { id: "it-6", name: "Veg Fried Rice", quantity: 1, status: "READY" },
              ],
            },
          ],
          settledBills: [
            { id: "INV-1018", tableNumber: 2, time: "18:02", itemsCount: 4, subtotalPaise: 73000, taxPaise: 3650, totalPaise: 76650, paymentMethod: "UPI_QR", status: "COMPLETED" },
            { id: "INV-1017", tableNumber: 5, time: "17:45", itemsCount: 3, subtotalPaise: 62000, taxPaise: 3100, totalPaise: 65100, paymentMethod: "ONLINE", status: "COMPLETED" },
            { id: "INV-1016", tableNumber: 3, time: "17:15", itemsCount: 6, subtotalPaise: 124000, taxPaise: 6200, totalPaise: 130200, paymentMethod: "CASH", status: "COMPLETED" },
            { id: "INV-1015", tableNumber: 7, time: "16:50", itemsCount: 2, subtotalPaise: 45000, taxPaise: 2250, totalPaise: 47250, paymentMethod: "UPI_QR", status: "COMPLETED" },
            { id: "INV-1014", tableNumber: 1, time: "16:20", itemsCount: 5, subtotalPaise: 98000, taxPaise: 4900, totalPaise: 102900, paymentMethod: "ONLINE", status: "COMPLETED" },
          ],
        });
        if (typeof window !== "undefined") {
          localStorage.removeItem("hema_restaurant_storage");
        }
        broadcastEvent("RESET_STATE");
      },

      // Cross-Tab Event Sync Hook
      initBroadcastSync: () => {
        if (!broadcastChannel) return () => {};

        const handleMessage = () => {
          // Re-hydrate store from localStorage whenever another tab mutates data
          const raw = localStorage.getItem("hema_restaurant_storage");
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              if (parsed?.state) {
                // Ensure Date objects are re-instantiated
                if (parsed.state.orders) {
                  parsed.state.orders = parsed.state.orders.map((o: KitchenTicket) => ({
                    ...o,
                    placedAt: new Date(o.placedAt),
                  }));
                }
                set(parsed.state);
              }
            } catch (e) {
              console.warn("Failed to parse storage sync:", e);
            }
          }
        };

        broadcastChannel.addEventListener("message", handleMessage);
        return () => {
          broadcastChannel?.removeEventListener("message", handleMessage);
        };
      },
    }),
    {
      name: "hema_restaurant_storage",
    }
  )
);
