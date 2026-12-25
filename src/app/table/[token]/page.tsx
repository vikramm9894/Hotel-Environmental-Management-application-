"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Search, Bell, ShoppingBag, ArrowRight, ChefHat, Receipt } from "lucide-react";
import { MOCK_RESTAURANT, MOCK_TABLES } from "@/lib/mockData";
import { MenuItemCard } from "@/components/customer/MenuItemCard";
import { CartDrawer } from "@/components/customer/CartDrawer";
import { CallWaiterModal } from "@/components/customer/CallWaiterModal";
import { useCartStore, EMPTY_CART_ITEMS } from "@/store/useCartStore";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { getOrdersForTable } from "@/lib/billing";
import { formatRupee } from "@/lib/money";

export default function CustomerMenuPage() {
  const params = useParams();
  const token = (params?.token as string) || "tbl-token-2";

  const { tables, menuItems, categories, orders, initBroadcastSync } = useRestaurantStore();
  const initCartBroadcastSync = useCartStore((s) => s.initCartBroadcastSync);
  const cartItems = useCartStore((s) => s.cartsByTable[token] ?? EMPTY_CART_ITEMS);

  useEffect(() => {
    const cleanupStore = initBroadcastSync();
    const cleanupCart = initCartBroadcastSync();
    return () => {
      cleanupStore();
      cleanupCart();
    };
  }, [initBroadcastSync, initCartBroadcastSync]);

  // Find table or default to Table 2
  const table = useMemo(() => {
    return tables.find((t) => t.token === token) || MOCK_TABLES[1];
  }, [tables, token]);

  const activeOrders = useMemo(
    () => getOrdersForTable(orders, table.tableNumber),
    [orders, table.tableNumber]
  );

  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [vegFilter, setVegFilter] = useState<"ALL" | "VEG" | "NON_VEG">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCallWaiterOpen, setIsCallWaiterOpen] = useState(false);

  const itemCount = cartItems.reduce((acc, ci) => acc + ci.quantity, 0);
  const totalPaise = cartItems.reduce((acc, ci) => acc + ci.item.pricePaise * ci.quantity, 0);

  // Filtered Menu Items (synced live with Admin Menu Manager)
  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      // Category filter
      if (activeCategory !== "all" && item.categoryId !== activeCategory) {
        return false;
      }
      // Veg/Non-Veg filter
      if (vegFilter === "VEG" && !item.isVeg) return false;
      if (vegFilter === "NON_VEG" && item.isVeg) return false;
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(query);
        const matchDesc = item.description.toLowerCase().includes(query);
        if (!matchName && !matchDesc) return false;
      }
      return true;
    });
  }, [menuItems, activeCategory, vegFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-rose-600 font-extrabold text-base">🍽️</span>
              <h1 className="font-extrabold text-slate-900 text-base leading-tight">
                {MOCK_RESTAURANT.name}
              </h1>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                Table {table.tableNumber}
              </span>
              <span className="text-[11px] text-slate-400">Digital Menu</span>
            </div>
          </div>

          {/* Quick Actions Header */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsCallWaiterOpen(true)}
              className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors active:scale-95"
            >
              <Bell className="w-3.5 h-3.5 text-amber-500" />
              <span>Staff</span>
            </button>
            <Link
              href={`/table/${token}/status`}
              className="relative p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              title="Track Active Orders"
            >
              <ChefHat className="w-4 h-4 text-emerald-600" />
              {activeOrders.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-black flex items-center justify-center">
                  {activeOrders.length}
                </span>
              )}
            </Link>
            <Link
              href={`/table/${token}/bill`}
              className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              title="View Table Bill & Pay"
            >
              <Receipt className="w-4 h-4 text-indigo-600" />
            </Link>
          </div>
        </div>

        {/* Search Bar */}
        <div className="max-w-md mx-auto px-4 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search dishes, drinks, desserts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-100 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-rose-500 transition-all border border-transparent focus:border-rose-500"
            />
          </div>
        </div>

        {/* Veg / Non-Veg Quick Filter Pills */}
        <div className="max-w-md mx-auto px-4 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setVegFilter("ALL")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 ${
              vegFilter === "ALL"
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Items
          </button>
          <button
            onClick={() => setVegFilter(vegFilter === "VEG" ? "ALL" : "VEG")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
              vegFilter === "VEG"
                ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                : "bg-white border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
            Pure Veg
          </button>
          <button
            onClick={() => setVegFilter(vegFilter === "NON_VEG" ? "ALL" : "NON_VEG")}
            className={`px-3 py-1 rounded-full text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border ${
              vegFilter === "NON_VEG"
                ? "bg-rose-600 border-rose-600 text-white shadow-sm"
                : "bg-white border-rose-300 text-rose-700 hover:bg-rose-50"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
            Non-Veg
          </button>
        </div>

        {/* Category Horizontal Scrolling Tabs */}
        <div className="max-w-md mx-auto px-4 flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-slate-100 py-2">
          <button
            onClick={() => setActiveCategory("all")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeCategory === "all"
                ? "bg-rose-50 text-rose-600 border border-rose-200 shadow-xs"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            🔥 All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 ${
                activeCategory === cat.id
                  ? "bg-rose-50 text-rose-600 border border-rose-200 shadow-xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.name}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Main Dishes List */}
      <main className="max-w-md mx-auto px-4 pt-4 space-y-3">
        {filteredItems.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <div className="text-4xl">🔍</div>
            <p className="text-slate-700 font-bold text-sm">No dishes found</p>
            <p className="text-slate-400 text-xs">Try selecting a different category or filter</p>
          </div>
        ) : (
          filteredItems.map((item) => (
            <MenuItemCard key={item.id} item={item} tableToken={token} />
          ))
        )}
      </main>

      {/* Floating Bottom Cart Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 max-w-md mx-auto z-40 animate-in slide-in-from-bottom duration-300">
          <button
            onClick={() => setIsCartOpen(true)}
            className="w-full bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white rounded-2xl p-3.5 shadow-xl shadow-rose-500/30 flex items-center justify-between active:scale-98 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center font-extrabold text-sm">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-xs text-white/90 font-medium">
                  {itemCount} {itemCount === 1 ? "dish" : "dishes"} selected
                </p>
                <p className="font-extrabold text-base leading-none mt-0.5">
                  {formatRupee(totalPaise)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 font-bold text-sm bg-white/10 px-3 py-1.5 rounded-xl">
              <span>View Cart</span>
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>
      )}

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        tableToken={token}
        tableNumber={table.tableNumber}
      />

      {/* Call Waiter Modal */}
      <CallWaiterModal
        isOpen={isCallWaiterOpen}
        onClose={() => setIsCallWaiterOpen(false)}
        tableNumber={table.tableNumber}
      />
    </div>
  );
}
