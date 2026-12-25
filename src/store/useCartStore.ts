import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MenuItem } from "@/lib/mockData";
import { calculateGST, calculateServiceCharge } from "@/lib/money";

export interface CartItem {
  item: MenuItem;
  quantity: number;
  notes?: string;
  selectedModifiers?: string[];
}

export const EMPTY_CART_ITEMS: CartItem[] = [];

interface CartStore {
  cartsByTable: Record<string, CartItem[]>;
  getItems: (tableToken?: string) => CartItem[];
  addItem: (item: MenuItem, tableToken?: string, notes?: string) => void;
  removeItem: (itemId: string, tableToken?: string) => void;
  updateQuantity: (itemId: string, quantity: number, tableToken?: string) => void;
  clearCart: (tableToken?: string) => void;
  getSubtotalPaise: (tableToken?: string) => number;
  getGSTPaise: (tableToken?: string) => number;
  getTotalPaise: (
    applyServiceCharge?: boolean,
    servicePercent?: number,
    tableToken?: string
  ) => number;
  getItemCount: (tableToken?: string) => number;
  initCartBroadcastSync: () => () => void;
}

let cartBroadcast: BroadcastChannel | null = null;
if (typeof window !== "undefined" && "BroadcastChannel" in window) {
  cartBroadcast = new BroadcastChannel("hema_cart_realtime");
}

function broadcastCartChange(tableToken: string) {
  if (!cartBroadcast) return;
  try {
    cartBroadcast.postMessage({ type: "CART_UPDATED", tableToken, timestamp: Date.now() });
  } catch (e) {
    console.warn("Cart broadcast error:", e);
  }
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      cartsByTable: {},

      getItems: (tableToken = "default") => {
        return get().cartsByTable[tableToken] ?? EMPTY_CART_ITEMS;
      },

      addItem: (item, tableToken = "default", notes) => {
        set((state) => {
          const current = state.cartsByTable[tableToken] ?? [];
          const existingIndex = current.findIndex((ci) => ci.item.id === item.id);
          let nextItems: CartItem[];

          if (existingIndex > -1) {
            nextItems = current.map((ci, idx) =>
              idx === existingIndex
                ? { ...ci, quantity: ci.quantity + 1, notes: notes ?? ci.notes }
                : ci
            );
          } else {
            nextItems = [...current, { item, quantity: 1, notes }];
          }

          return {
            cartsByTable: {
              ...state.cartsByTable,
              [tableToken]: nextItems,
            },
          };
        });
        broadcastCartChange(tableToken);
      },

      removeItem: (itemId, tableToken = "default") => {
        set((state) => {
          const current = state.cartsByTable[tableToken] ?? [];
          return {
            cartsByTable: {
              ...state.cartsByTable,
              [tableToken]: current.filter((ci) => ci.item.id !== itemId),
            },
          };
        });
        broadcastCartChange(tableToken);
      },

      updateQuantity: (itemId, quantity, tableToken = "default") => {
        set((state) => {
          const current = state.cartsByTable[tableToken] ?? [];
          const nextItems =
            quantity <= 0
              ? current.filter((ci) => ci.item.id !== itemId)
              : current.map((ci) => (ci.item.id === itemId ? { ...ci, quantity } : ci));

          return {
            cartsByTable: {
              ...state.cartsByTable,
              [tableToken]: nextItems,
            },
          };
        });
        broadcastCartChange(tableToken);
      },

      clearCart: (tableToken = "default") => {
        set((state) => {
          const updated = { ...state.cartsByTable };
          delete updated[tableToken];
          return { cartsByTable: updated };
        });
        broadcastCartChange(tableToken);
      },

      getSubtotalPaise: (tableToken = "default") => {
        const current = get().cartsByTable[tableToken] ?? [];
        return current.reduce((acc, ci) => acc + ci.item.pricePaise * ci.quantity, 0);
      },

      getGSTPaise: (tableToken = "default") => {
        const current = get().cartsByTable[tableToken] ?? [];
        return current.reduce(
          (acc, ci) => acc + calculateGST(ci.item.pricePaise * ci.quantity, ci.item.taxPercent),
          0
        );
      },

      getTotalPaise: (
        applyServiceCharge = false,
        servicePercent = 0,
        tableToken = "default"
      ) => {
        const subtotal = get().getSubtotalPaise(tableToken);
        const gst = get().getGSTPaise(tableToken);
        const service = applyServiceCharge ? calculateServiceCharge(subtotal, servicePercent) : 0;
        return subtotal + gst + service;
      },

      getItemCount: (tableToken = "default") => {
        const current = get().cartsByTable[tableToken] ?? [];
        return current.reduce((acc, ci) => acc + ci.quantity, 0);
      },

      initCartBroadcastSync: () => {
        if (typeof window === "undefined") return () => {};

        const rehydrate = () => {
          const raw = localStorage.getItem("hema_cart_storage");
          if (!raw) return;
          try {
            const parsed = JSON.parse(raw);
            if (parsed?.state?.cartsByTable) {
              set({ cartsByTable: parsed.state.cartsByTable });
            }
          } catch (e) {
            console.warn("Cart storage sync error:", e);
          }
        };

        const handleStorage = (event: StorageEvent) => {
          if (event.key === "hema_cart_storage") {
            rehydrate();
          }
        };

        cartBroadcast?.addEventListener("message", rehydrate);
        window.addEventListener("storage", handleStorage);

        return () => {
          cartBroadcast?.removeEventListener("message", rehydrate);
          window.removeEventListener("storage", handleStorage);
        };
      },
    }),
    {
      name: "hema_cart_storage",
    }
  )
);
