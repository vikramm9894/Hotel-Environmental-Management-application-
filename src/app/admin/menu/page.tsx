"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Plus, Search, Trash2, Edit2, Check, X, Flame, Clock } from "lucide-react";
import { MOCK_MENU_ITEMS, MOCK_CATEGORIES, MenuItem } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { FoodVegBadge } from "@/components/customer/FoodVegBadge";

export default function AdminMenuPage() {
  const [items, setItems] = useState<MenuItem[]>(MOCK_MENU_ITEMS);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // New Dish Form State
  const [newName, setNewName] = useState("");
  const [newCategoryId, setNewCategoryId] = useState(MOCK_CATEGORIES[0].id);
  const [newPriceRupees, setNewPriceRupees] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [newBadge, setNewBadge] = useState("");
  const [newPrepTime, setNewPrepTime] = useState("15");
  const [newImageUrl, setNewImageUrl] = useState("");

  // Toggle Stock Availability
  const handleToggleStock = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, isAvailable: !it.isAvailable } : it))
    );
  };

  // Delete Item
  const handleDeleteItem = (itemId: string) => {
    setItems((prev) => prev.filter((it) => it.id !== itemId));
  };

  // Add Item
  const handleSaveNewItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPriceRupees) return;

    const pricePaise = Math.round(parseFloat(newPriceRupees) * 100);

    const newItem: MenuItem = {
      id: `item-custom-${Date.now()}`,
      categoryId: newCategoryId,
      name: newName.trim(),
      description: newDesc.trim() || "Delicious freshly prepared dish.",
      pricePaise,
      taxPercent: 5,
      isVeg: newIsVeg,
      isAvailable: true,
      badge: newBadge.trim() || undefined,
      prepTimeMinutes: parseInt(newPrepTime) || 15,
      imageUrl:
        newImageUrl.trim() ||
        "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60",
    };

    setItems((prev) => [newItem, ...prev]);
    setIsAddModalOpen(false);

    // Reset Form
    setNewName("");
    setNewPriceRupees("");
    setNewDesc("");
    setNewBadge("");
    setNewImageUrl("");
  };

  // Filtered Items
  const filteredItems = items.filter((it) => {
    if (selectedCategory !== "all" && it.categoryId !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return it.name.toLowerCase().includes(q) || it.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col pb-20">
      {/* Header */}
      <header className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
              Menu & Catalog Manager
            </h1>
            <p className="text-xs text-slate-400">Manage dishes, prices, and live stock availability</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/admin/dashboard"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-colors"
          >
            Operations Dashboard
          </Link>

          <button
            onClick={() => setIsAddModalOpen(true)}
            className="px-4 py-2 bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-rose-600/20 flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add New Dish</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto w-full p-6 space-y-6 flex-1">
        {/* Filters and Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-800/80 p-3 rounded-2xl border border-slate-700/80">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setSelectedCategory("all")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                selectedCategory === "all"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              All Dishes ({items.length})
            </button>
            {MOCK_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1 ${
                  selectedCategory === cat.id
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search dishes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>

        {/* Dishes Table / Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                item.isAvailable
                  ? "bg-slate-800/90 border-slate-700/80 shadow-md"
                  : "bg-slate-800/40 border-slate-800 opacity-60"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <FoodVegBadge isVeg={item.isVeg} />
                    <h3 className="font-extrabold text-sm text-white leading-tight">{item.name}</h3>
                  </div>
                  <span className="font-mono font-black text-sm text-rose-400 shrink-0">
                    {formatRupee(item.pricePaise)}
                  </span>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">
                  {item.description}
                </p>

                <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-3">
                  {item.badge && (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-400 font-bold border border-rose-500/20">
                      <Flame className="w-3 h-3" />
                      {item.badge}
                    </span>
                  )}
                  {item.prepTimeMinutes && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.prepTimeMinutes} mins
                    </span>
                  )}
                </div>
              </div>

              {/* Action Bar */}
              <div className="pt-3 border-t border-slate-700/60 flex items-center justify-between">
                {/* Stock Toggle Switch */}
                <button
                  onClick={() => handleToggleStock(item.id)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                    item.isAvailable
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      item.isAvailable ? "bg-emerald-400 animate-pulse" : "bg-rose-500"
                    }`}
                  />
                  <span>{item.isAvailable ? "In Stock" : "Sold Out"}</span>
                </button>

                {/* Delete Button */}
                <button
                  onClick={() => handleDeleteItem(item.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-slate-700 transition-colors"
                  title="Remove Dish"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Add New Dish Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base text-white">Add New Dish to Menu</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveNewItem} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                {/* Dish Name */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Dish Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Crispy Corn Bhel"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                {/* Price in Rupees */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Price in ₹ *</label>
                  <input
                    type="number"
                    required
                    step="1"
                    min="1"
                    placeholder="e.g. 220"
                    value={newPriceRupees}
                    onChange={(e) => setNewPriceRupees(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Category Dropdown */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Category</label>
                  <select
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {MOCK_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Veg / Non-Veg Toggle */}
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Dietary Type</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNewIsVeg(true)}
                      className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1 border transition-all ${
                        newIsVeg
                          ? "bg-emerald-600 border-emerald-500 text-white"
                          : "bg-slate-800 border-slate-700 text-slate-400"
                      }`}
                    >
                      <FoodVegBadge isVeg={true} />
                      <span>Veg</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewIsVeg(false)}
                      className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1 border transition-all ${
                        !newIsVeg
                          ? "bg-rose-600 border-rose-500 text-white"
                          : "bg-slate-800 border-slate-700 text-slate-400"
                      }`}
                    >
                      <FoodVegBadge isVeg={false} />
                      <span>Non-Veg</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="font-bold text-slate-300">Description</label>
                <textarea
                  rows={2}
                  placeholder="Ingredients, preparation style, flavors..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Image URL & Badge */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Photo URL (Optional)</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Highlight Badge</label>
                  <input
                    type="text"
                    placeholder="e.g. Chef Special, Must Try"
                    value={newBadge}
                    onChange={(e) => setNewBadge(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl shadow-md shadow-rose-600/20"
                >
                  Save & Publish to Menu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
