import { create } from "zustand";
import { MenuItem } from "@/lib/mockData";
import { calculateGST, calculateServiceCharge } from "@/lib/money";

export interface CartItem {
  item: MenuItem;
  quantity: number;
  notes?: string;
  selectedModifiers?: string[];
}

interface CartStore {
  items: CartItem[];
  addItem: (item: MenuItem, notes?: string) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotalPaise: () => number;
  getGSTPaise: () => number;
  getTotalPaise: (applyServiceCharge?: boolean, servicePercent?: number) => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],

  addItem: (item, notes) => {
    set((state) => {
      const existingIndex = state.items.findIndex((ci) => ci.item.id === item.id);
      if (existingIndex > -1) {
        const updated = [...state.items];
        updated[existingIndex].quantity += 1;
        if (notes) updated[existingIndex].notes = notes;
        return { items: updated };
      }
      return { items: [...state.items, { item, quantity: 1, notes }] };
    });
  },

  removeItem: (itemId) => {
    set((state) => ({
      items: state.items.filter((ci) => ci.item.id !== itemId),
    }));
  },

  updateQuantity: (itemId, quantity) => {
    set((state) => {
      if (quantity <= 0) {
        return { items: state.items.filter((ci) => ci.item.id !== itemId) };
      }
      return {
        items: state.items.map((ci) =>
          ci.item.id === itemId ? { ...ci, quantity } : ci
        ),
      };
    });
  },

  clearCart: () => set({ items: [] }),

  getSubtotalPaise: () => {
    return get().items.reduce(
      (acc, ci) => acc + ci.item.pricePaise * ci.quantity,
      0
    );
  },

  getGSTPaise: () => {
    return get().items.reduce(
      (acc, ci) => acc + calculateGST(ci.item.pricePaise * ci.quantity, ci.item.taxPercent),
      0
    );
  },

  getTotalPaise: (applyServiceCharge = false, servicePercent = 0) => {
    const subtotal = get().getSubtotalPaise();
    const gst = get().getGSTPaise();
    const service = applyServiceCharge ? calculateServiceCharge(subtotal, servicePercent) : 0;
    return subtotal + gst + service;
  },

  getItemCount: () => {
    return get().items.reduce((acc, ci) => acc + ci.quantity, 0);
  },
}));
