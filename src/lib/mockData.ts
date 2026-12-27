import { MIRCHI_CATEGORIES, MIRCHI_MENU_ITEMS } from "@/lib/mirchiMenuData";

export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  pricePaise: number; // e.g. 18500 = ₹185.00
  taxPercent: number; // e.g. 5 = 5% GST
  isVeg: boolean; // Always true for 100% Pure Veg restaurant
  isAvailable: boolean;
  imageUrl?: string;
  badge?: string;
  prepTimeMinutes?: number;
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
}

export interface TableInfo {
  id: string;
  tableNumber: number;
  capacity: number;
  token: string;
  status: "FREE" | "DINING" | "READY" | "BILL_REQUESTED";
  guestCount?: number;
  activeOrderCount?: number;
}

export const MOCK_RESTAURANT = {
  id: "rest-001",
  name: "Mirchi Pure Veg",
  address: "Pure Veg Family Restaurant",
  gstin: "07AAAAA0000A1Z5",
  serviceChargePercent: 5, // optional CCPA compliant
};

export const MOCK_CATEGORIES: Category[] = MIRCHI_CATEGORIES;
export const MOCK_MENU_ITEMS: MenuItem[] = MIRCHI_MENU_ITEMS;

export const MOCK_TABLES: TableInfo[] = [
  { id: "tbl-1", tableNumber: 1, capacity: 4, token: "tbl-token-1", status: "FREE" },
  { id: "tbl-2", tableNumber: 2, capacity: 4, token: "tbl-token-2", status: "READY", guestCount: 2, activeOrderCount: 1 },
  { id: "tbl-3", tableNumber: 3, capacity: 2, token: "tbl-token-3", status: "DINING", guestCount: 2, activeOrderCount: 1 },
  { id: "tbl-4", tableNumber: 4, capacity: 6, token: "tbl-token-4", status: "FREE" },
  { id: "tbl-5", tableNumber: 5, capacity: 4, token: "tbl-token-5", status: "DINING", guestCount: 4, activeOrderCount: 2 },
  { id: "tbl-6", tableNumber: 6, capacity: 2, token: "tbl-token-6", status: "FREE" },
  { id: "tbl-7", tableNumber: 7, capacity: 4, token: "tbl-token-7", status: "BILL_REQUESTED", guestCount: 3, activeOrderCount: 1 },
  { id: "tbl-8", tableNumber: 8, capacity: 8, token: "tbl-token-8", status: "FREE" },
  { id: "tbl-9", tableNumber: 9, capacity: 4, token: "tbl-token-9", status: "DINING", guestCount: 2, activeOrderCount: 1 },
  { id: "tbl-10", tableNumber: 10, capacity: 4, token: "tbl-token-10", status: "FREE" },
];
