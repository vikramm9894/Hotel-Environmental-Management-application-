export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  pricePaise: number; // e.g. 24000 = ₹240.00
  taxPercent: number; // e.g. 5 = 5% GST
  isVeg: boolean;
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
  name: "Spice Garden Bistro",
  address: "Sector 18, Commercial Hub",
  gstin: "07AAAAA0000A1Z5",
  serviceChargePercent: 5, // optional CCPA compliant
};

export const MOCK_CATEGORIES: Category[] = [
  { id: "cat-starters", name: "Starters", icon: "🍢" },
  { id: "cat-main-indian", name: "Main Course - Indian", icon: "🍛" },
  { id: "cat-chinese", name: "Chinese Cuisine", icon: "🥡" },
  { id: "cat-breads", name: "Breads & Rice", icon: "🫓" },
  { id: "cat-beverages", name: "Beverages", icon: "🥤" },
];

export const MOCK_MENU_ITEMS: MenuItem[] = [
  {
    id: "item-1",
    categoryId: "cat-starters",
    name: "Paneer Tikka",
    description: "Fresh cottage cheese marinated in spiced curd, charred to perfection in tandoor.",
    pricePaise: 24000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 15,
    badge: "Bestseller",
    imageUrl: "https://images.unsplash.com/photo-1599488615731-7e5c2823ff28?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-2",
    categoryId: "cat-starters",
    name: "Honey Chili Potato",
    description: "Crispy fried potatoes tossed in sweet & spicy honey chili garlic glaze.",
    pricePaise: 18000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 12,
    imageUrl: "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-3",
    categoryId: "cat-main-indian",
    name: "Paneer Butter Masala",
    description: "Soft paneer cubes simmered in a rich, buttery tomato cashew gravy.",
    pricePaise: 28000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 20,
    badge: "Chef Special",
    imageUrl: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-4",
    categoryId: "cat-main-indian",
    name: "Butter Chicken",
    description: "Tender roasted chicken tikka cooked in velvety spiced tomato and makhani cream sauce.",
    pricePaise: 34000,
    taxPercent: 5,
    isVeg: false,
    isAvailable: true,
    prepTimeMinutes: 20,
    badge: "Must Try",
    imageUrl: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-5",
    categoryId: "cat-main-indian",
    name: "Dal Makhani",
    description: "Slow cooked whole black lentils and kidney beans enriched with white butter and cream.",
    pricePaise: 22000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 15,
    imageUrl: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-6",
    categoryId: "cat-chinese",
    name: "Veg Manchurian Dry",
    description: "Crispy vegetable balls tossed in fragrant soy, ginger and green chili sauce.",
    pricePaise: 19000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 15,
    imageUrl: "https://images.unsplash.com/photo-1512058564366-18510be2db19?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-7",
    categoryId: "cat-chinese",
    name: "Chili Paneer Gravy",
    description: "Cottage cheese cubes with bell peppers and onions in spicy dark soy sauce.",
    pricePaise: 23000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 15,
    imageUrl: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=500&auto=format&fit=crop&q=60",
  },
  {
    id: "item-8",
    categoryId: "cat-breads",
    name: "Butter Naan",
    description: "Traditional tandoor-baked leavened flatbread brushed with melted salted butter.",
    pricePaise: 4000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 5,
  },
  {
    id: "item-9",
    categoryId: "cat-breads",
    name: "Garlic Naan",
    description: "Crispy tandoori flatbread infused with roasted minced garlic and coriander.",
    pricePaise: 5000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 5,
  },
  {
    id: "item-10",
    categoryId: "cat-beverages",
    name: "Fresh Lime Soda",
    description: "Chilled sparkling soda with freshly squeezed lime, mint, and rock salt.",
    pricePaise: 7000,
    taxPercent: 5,
    isVeg: true,
    isAvailable: true,
    prepTimeMinutes: 5,
  },
];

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
