"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Plus,
  Search,
  Trash2,
  Edit2,
  Flame,
  Clock,
  FolderKanban,
  Upload,
  X,
} from "lucide-react";
import { MenuItem } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { FoodVegBadge } from "@/components/customer/FoodVegBadge";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";
import { useRestaurantStore } from "@/store/useRestaurantStore";

export default function AdminMenuPage() {
  const {
    menuItems,
    categories,
    addMenuItem,
    updateMenuItem,
    deleteMenuItem,
    toggleMenuItemStock,
    addCategory,
    deleteCategory,
    initBroadcastSync,
  } = useRestaurantStore();

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Category Form State
  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState("🍲");
  const [catError, setCatError] = useState("");

  // Create / Edit Dish Form State
  const [dishName, setDishName] = useState("");
  const [dishCategoryId, setDishCategoryId] = useState(categories[0]?.id || "");
  const [dishPriceRupees, setDishPriceRupees] = useState("");
  const [dishDesc, setDishDesc] = useState("");
  const [dishIsVeg, setDishIsVeg] = useState(true);
  const [dishBadge, setDishBadge] = useState("");
  const [dishPrepTime, setDishPrepTime] = useState("15");
  const [dishImageUrl, setDishImageUrl] = useState("");

  const openCreateModal = () => {
    setEditingItemId(null);
    setDishName("");
    setDishCategoryId(categories[0]?.id || "");
    setDishPriceRupees("");
    setDishDesc("");
    setDishIsVeg(true);
    setDishBadge("");
    setDishPrepTime("15");
    setDishImageUrl("");
    setIsDishModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setEditingItemId(item.id);
    setDishName(item.name);
    setDishCategoryId(item.categoryId);
    setDishPriceRupees(String(Math.round(item.pricePaise / 100)));
    setDishDesc(item.description);
    setDishIsVeg(item.isVeg);
    setDishBadge(item.badge || "");
    setDishPrepTime(String(item.prepTimeMinutes || 15));
    setDishImageUrl(item.imageUrl || "");
    setIsDishModalOpen(true);
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDishImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishName.trim() || !dishPriceRupees) return;

    const pricePaise = Math.round(parseFloat(dishPriceRupees) * 100);
    const payload = {
      categoryId: dishCategoryId || categories[0]?.id || "cat-starters",
      name: dishName.trim(),
      description: dishDesc.trim() || "Delicious freshly prepared dish.",
      pricePaise,
      taxPercent: 5,
      isVeg: dishIsVeg,
      isAvailable: true,
      badge: dishBadge.trim() || undefined,
      prepTimeMinutes: parseInt(dishPrepTime, 10) || 15,
      imageUrl:
        dishImageUrl.trim() ||
        "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=500&auto=format&fit=crop&q=60",
    };

    if (editingItemId) {
      updateMenuItem(editingItemId, payload);
    } else {
      addMenuItem(payload);
    }

    setIsDishModalOpen(false);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    addCategory(catName, catIcon);
    setCatName("");
    setCatError("");
  };

  const handleDeleteCategory = (catId: string) => {
    const hasDishes = menuItems.some((m) => m.categoryId === catId);
    if (hasDishes) {
      setCatError("Move or delete dishes in this category first before removing it.");
      return;
    }
    deleteCategory(catId);
    if (selectedCategory === catId) setSelectedCategory("all");
    setCatError("");
  };

  const filteredItems = menuItems.filter((it) => {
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
            <p className="text-xs text-slate-400">
              Live-synced with Customer Mobile Menu ({menuItems.length} dishes)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StaffAuthBar variant="dark" />

          <Link
            href="/admin/dashboard"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-colors"
          >
            Operations Dashboard
          </Link>

          <button
            onClick={() => setIsCategoryModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 border border-amber-500/20 flex items-center gap-1.5 transition-colors"
          >
            <FolderKanban className="w-4 h-4" />
            <span>Categories ({categories.length})</span>
          </button>

          <button
            onClick={openCreateModal}
            className="px-4 py-2 bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-rose-600/20 flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Dish</span>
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
              All Dishes ({menuItems.length})
            </button>
            {categories.map((cat) => (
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

        {/* Dishes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                item.isAvailable
                  ? "bg-slate-800/90 border-slate-700/80 shadow-md"
                  : "bg-slate-800/40 border-slate-800 opacity-65"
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

                {item.imageUrl && (
                  <div className="w-full h-28 rounded-xl overflow-hidden bg-slate-900 mb-2.5 relative">
                    {item.imageUrl.startsWith("data:") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    ) : (
                      <Image
                        src={item.imageUrl}
                        alt={item.name}
                        fill
                        className="object-cover"
                        sizes="360px"
                      />
                    )}
                  </div>
                )}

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
                <button
                  onClick={() => toggleMenuItemStock(item.id)}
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

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditModal(item)}
                    className="p-1.5 text-slate-400 hover:text-amber-400 rounded-lg hover:bg-slate-700 transition-colors"
                    title="Edit Dish"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteMenuItem(item.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-slate-700 transition-colors"
                    title="Remove Dish"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {/* Create / Edit Dish Modal */}
      {isDishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4 text-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base text-white">
                {editingItemId ? "Edit Menu Dish" : "Add New Dish to Menu"}
              </h3>
              <button
                onClick={() => setIsDishModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDish} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Dish Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Crispy Corn Bhel"
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Price in ₹ *</label>
                  <input
                    type="number"
                    required
                    step="1"
                    min="1"
                    placeholder="e.g. 220"
                    value={dishPriceRupees}
                    onChange={(e) => setDishPriceRupees(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Category</label>
                  <select
                    value={dishCategoryId}
                    onChange={(e) => setDishCategoryId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Dietary Type</label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setDishIsVeg(true)}
                      className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1 border transition-all ${
                        dishIsVeg
                          ? "bg-emerald-600 border-emerald-500 text-white"
                          : "bg-slate-800 border-slate-700 text-slate-400"
                      }`}
                    >
                      <FoodVegBadge isVeg={true} />
                      <span>Veg</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDishIsVeg(false)}
                      className={`flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1 border transition-all ${
                        !dishIsVeg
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

              <div className="space-y-1">
                <label className="font-bold text-slate-300">Description</label>
                <textarea
                  rows={2}
                  placeholder="Ingredients, preparation style, flavors..."
                  value={dishDesc}
                  onChange={(e) => setDishDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Photo URL + File Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Photo URL or Upload</label>
                  <input
                    type="text"
                    placeholder="https://... or upload below"
                    value={dishImageUrl}
                    onChange={(e) => setDishImageUrl(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <label className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer border border-slate-700">
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>Pick Image File</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Highlight Badge & Prep Time (min)</label>
                  <input
                    type="text"
                    placeholder="e.g. Chef Special"
                    value={dishBadge}
                    onChange={(e) => setDishBadge(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white mb-1.5 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={dishPrepTime}
                    onChange={(e) => setDishPrepTime(e.target.value)}
                    className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsDishModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl shadow-md shadow-rose-600/20"
                >
                  {editingItemId ? "Save Changes" : "Save & Publish to Menu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-base text-white">Manage Menu Categories</h3>
              <button
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="flex gap-2 text-xs">
              <input
                type="text"
                value={catIcon}
                onChange={(e) => setCatIcon(e.target.value)}
                className="w-12 text-center bg-slate-800 border border-slate-700 rounded-xl px-2 py-2"
                maxLength={4}
              />
              <input
                type="text"
                required
                placeholder="New category name (e.g. Desserts)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl"
              >
                Add
              </button>
            </form>

            {catError && (
              <p className="text-xs text-rose-400 font-bold bg-rose-500/10 p-2 rounded-xl border border-rose-500/20">
                {catError}
              </p>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {categories.map((cat) => {
                const count = menuItems.filter((m) => m.categoryId === cat.id).length;
                return (
                  <div
                    key={cat.id}
                    className="p-2.5 bg-slate-800/80 border border-slate-700 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 font-bold">
                      <span>{cat.icon}</span>
                      <span>{cat.name}</span>
                      <span className="text-slate-400 font-normal">({count} dishes)</span>
                    </div>
                    <button
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-slate-700"
                      title="Delete Category"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
