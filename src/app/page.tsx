"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Utensils, ChefHat, UserCheck, LayoutDashboard, QrCode, ArrowRight, Sparkles, KeyRound, RotateCcw, Cloud } from "lucide-react";
import { MOCK_TABLES, MOCK_RESTAURANT } from "@/lib/mockData";
import { StaffPinModal } from "@/components/auth/StaffPinModal";
import { useRestaurantStore } from "@/store/useRestaurantStore";

export default function Home() {
  const [isStaffModalOpen, setIsStaffModalOpen] = useState(false);
  const [isResetDone, setIsResetDone] = useState(false);
  const { resetDemoState, initBroadcastSync, dataMode, isSyncing } = useRestaurantStore();

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const handleReset = () => {
    resetDemoState();
    setIsResetDone(true);
    setTimeout(() => setIsResetDone(false), 2000);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white p-4 sm:p-8 flex flex-col justify-between">
      {/* Header */}
      <div className="max-w-5xl mx-auto w-full pt-6 text-center space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
              dataMode === "SUPABASE"
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                : "bg-amber-500/20 text-amber-300 border-amber-500/30"
            }`}
          >
            <Cloud className={`w-3.5 h-3.5 ${isSyncing ? "animate-pulse" : ""}`} />
            <span>{dataMode === "SUPABASE" ? "Live Supabase Cloud" : "Local Demo Mode"}</span>
          </div>

          <button
            onClick={() => setIsStaffModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold border border-slate-700 transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5 text-orange-400" />
            <span>Staff Terminal PIN</span>
          </button>

          <Link
            href="/cashier"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/30 transition-all hover:scale-105"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Cashier Counter POS</span>
          </Link>

          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 transition-all hover:scale-105"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            <span>4-in-1 Live Simulator</span>
          </Link>

          <Link
            href="/admin/tables"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-xs font-bold border border-purple-500/30 transition-all hover:scale-105"
          >
            <QrCode className="w-3.5 h-3.5 text-purple-400" />
            <span>Print Standees (A6)</span>
          </Link>

          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold border border-rose-500/20 transition-all active:scale-95"
            title={
              dataMode === "SUPABASE"
                ? "Fetch latest live snapshot from Supabase Cloud"
                : "Reset store back to default 10 tables and demo orders"
            }
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isResetDone ? "animate-spin text-emerald-400" : "text-rose-400"}`} />
            <span>
              {isResetDone
                ? dataMode === "SUPABASE"
                  ? "Synced!"
                  : "State Reset!"
                : dataMode === "SUPABASE"
                ? "Refresh Live Data"
                : "Reset Demo State"}
            </span>
          </button>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-orange-400 bg-clip-text text-transparent">
          {MOCK_RESTAURANT.name}
        </h1>
        <p className="text-slate-400 text-sm sm:text-base max-w-xl mx-auto">
          HEMA Smart Restaurant System: Test and view all 4 real-time portals from this central control hub.
        </p>
      </div>

      {/* 4 Portals Grid */}
      <div className="max-w-5xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 gap-5 my-8">
        {/* 1. Customer PWA */}
        <div className="bg-slate-800/80 border border-slate-700/80 hover:border-orange-500/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-xl hover:shadow-orange-500/10 flex flex-col justify-between group">
          <div>
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 text-orange-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Utensils className="w-6 h-6" />
            </div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-bold text-white">1. Customer Web PWA</h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-medium">Mobile QR</span>
            </div>
            <p className="text-slate-400 text-sm mb-4">
              Scanned by guests. 100% Pure Veg digital menu, Mirchi Specials, synchronized cart, and live order status.
            </p>
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-700/60">
            <span className="text-xs text-slate-400 font-medium block">Select table to preview:</span>
            <div className="flex flex-wrap gap-2">
              {MOCK_TABLES.slice(0, 5).map((tbl) => (
                <Link
                  key={tbl.id}
                  href={`/table/${tbl.token}`}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-700/80 hover:bg-orange-500 text-slate-200 hover:text-white transition-colors"
                >
                  Table {tbl.tableNumber}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Kitchen Display System */}
        <Link
          href="/kitchen"
          className="bg-slate-800/80 border border-slate-700/80 hover:border-emerald-500/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-xl hover:shadow-emerald-500/10 flex flex-col justify-between group"
        >
          <div>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <ChefHat className="w-6 h-6" />
            </div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-bold text-white">2. Kitchen Display (KDS)</h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-medium">Chef Screen</span>
            </div>
            <p className="text-slate-400 text-sm mb-4">
              Real-time ticket cards for cooks, item-level Cooking / Ready state toggle, elapsed timers, and sound chimes.
            </p>
          </div>
          <div className="flex items-center text-emerald-400 text-sm font-semibold group-hover:translate-x-1 transition-transform">
            Open Kitchen Display <ArrowRight className="w-4 h-4 ml-1.5" />
          </div>
        </Link>

        {/* 3. Waiter Companion */}
        <Link
          href="/waiter"
          className="bg-slate-800/80 border border-slate-700/80 hover:border-blue-500/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/10 flex flex-col justify-between group"
        >
          <div>
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <UserCheck className="w-6 h-6" />
            </div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-bold text-white">3. Waiter Floor Map</h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-medium">Floor Staff</span>
            </div>
            <p className="text-slate-400 text-sm mb-4">
              Color-coded live floor layout (Free, Dining, Ready, Bill), waiter call alerts, and single-tap &quot;Mark as Served&quot;.
            </p>
          </div>
          <div className="flex items-center text-blue-400 text-sm font-semibold group-hover:translate-x-1 transition-transform">
            Open Waiter View <ArrowRight className="w-4 h-4 ml-1.5" />
          </div>
        </Link>

        {/* 4. Manager Console */}
        <Link
          href="/admin/dashboard"
          className="bg-slate-800/80 border border-slate-700/80 hover:border-purple-500/50 rounded-2xl p-6 transition-all duration-300 hover:shadow-xl hover:shadow-purple-500/10 flex flex-col justify-between group"
        >
          <div>
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <LayoutDashboard className="w-6 h-6" />
            </div>
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-xl font-bold text-white">4. Manager POS & Analytics</h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-medium">Admin & Owner</span>
            </div>
            <p className="text-slate-400 text-sm mb-4">
              Live gross revenue, bills settled counter, Cash vs UPI breakdown, dish stock availability toggle, and QR exporter.
            </p>
          </div>
          <div className="flex items-center text-purple-400 text-sm font-semibold group-hover:translate-x-1 transition-transform">
            Open Admin Dashboard <ArrowRight className="w-4 h-4 ml-1.5" />
          </div>
        </Link>
      </div>

      {/* Footer */}
      <div className="max-w-5xl mx-auto w-full text-center text-xs text-slate-500 pb-2">
        HEMA Platform • Built with Next.js 14, Tailwind CSS & Supabase • Designed for 2-Developer High Velocity
      </div>

      {/* Staff PIN Terminal Modal */}
      <StaffPinModal
        isOpen={isStaffModalOpen}
        onClose={() => setIsStaffModalOpen(false)}
      />
    </main>
  );
}
