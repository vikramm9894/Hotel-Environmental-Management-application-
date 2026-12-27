"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChefHat, Volume2, PlusCircle, ArrowLeft, AlertTriangle, X } from "lucide-react";
import { OrderTicketCard, KitchenTicket } from "@/components/kitchen/OrderTicketCard";
import { soundPlayer } from "@/lib/sound";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";

export default function KitchenDisplayPage() {
  // Live digital clock
  const [currentTime, setCurrentTime] = useState<string>("");
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [filter, setFilter] = useState<"ACTIVE" | "COOKING" | "READY" | "HISTORY">("ACTIVE");

  // Void Modal State
  const [voidTarget, setVoidTarget] = useState<KitchenTicket | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidError, setVoidError] = useState("");

  const {
    orders,
    updateItemStatus,
    markTicketReady,
    placeOrder,
    voidTicket,
    initBroadcastSync,
  } = useRestaurantStore();

  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(new Date().toLocaleTimeString("en-IN", { hour12: true }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Listen for real-time order events from other tabs
  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  // Test / Enable Sound
  const handleEnableSound = () => {
    soundPlayer.playChime();
    setAudioEnabled(true);
  };

  // Open Void Confirmation Modal
  const handleRequestVoidTicket = (ticketId: string) => {
    const ticket = orders.find((o) => o.id === ticketId) || null;
    setVoidTarget(ticket);
    setVoidReason("");
    setVoidError("");
  };

  // Confirm Ticket Void via Store
  const handleConfirmVoid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    const res = voidTicket(voidTarget.id, voidReason, "KITCHEN");
    if (!res.allowed) {
      setVoidError(res.error || "Unable to void ticket.");
      return;
    }
    setVoidTarget(null);
    setVoidReason("");
  };

  // Simulate new incoming live order from customer
  const handleSimulateNewOrder = () => {
    const randomTables = [1, 4, 6, 7, 8, 9, 10];
    const chosenTable = randomTables[Math.floor(Math.random() * randomTables.length)];

    placeOrder(chosenTable, [
      {
        item: {
          id: `item-sim-${Date.now()}`,
          categoryId: "cat-main-indian",
          name: "Paneer Butter Masala",
          description: "100% Pure Veg • Fresh paneer gravy",
          pricePaise: 18500,
          taxPercent: 5,
          isVeg: true,
          isAvailable: true,
        },
        quantity: 1,
      },
      {
        item: {
          id: `item-sim-2-${Date.now()}`,
          categoryId: "cat-breads",
          name: "Garlic Naan",
          description: "Crispy tandoori flatbread",
          pricePaise: 5000,
          taxPercent: 5,
          isVeg: true,
          isAvailable: true,
        },
        quantity: 2,
        notes: "Extra crispy",
      },
    ]);
  };

  const activeOrders = orders.filter(
    (t) => t.overallStatus !== "SERVED" && t.overallStatus !== "CANCELLED"
  );
  const cookingOrders = activeOrders.filter((t) => t.overallStatus !== "READY");
  const readyOrders = activeOrders.filter((t) => t.overallStatus === "READY");
  const historyOrders = orders.filter(
    (t) => t.overallStatus === "SERVED" || t.overallStatus === "CANCELLED"
  );

  const filteredTickets =
    filter === "ACTIVE"
      ? activeOrders
      : filter === "COOKING"
      ? cookingOrders
      : filter === "READY"
      ? readyOrders
      : historyOrders;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Top KDS Bar */}
      <header className="bg-slate-950 border-b border-slate-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Back to Hub"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
              <ChefHat className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                Kitchen Display System (KDS)
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              </h1>
              <p className="text-xs text-slate-400">Live Cook Station • Chef Screen</p>
            </div>
          </div>
        </div>

        {/* Filter Badges */}
        <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-2xl border border-slate-800">
          <button
            onClick={() => setFilter("ACTIVE")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "ACTIVE"
                ? "bg-slate-700 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Active ({activeOrders.length})
          </button>
          <button
            onClick={() => setFilter("COOKING")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "COOKING"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Cooking ({cookingOrders.length})
          </button>
          <button
            onClick={() => setFilter("READY")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "READY"
                ? "bg-emerald-500 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Ready ({readyOrders.length})
          </button>
          <button
            onClick={() => setFilter("HISTORY")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "HISTORY"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            History ({historyOrders.length})
          </button>
        </div>

        {/* Controls: Auth, Audio, Simulation, Clock */}
        <div className="flex items-center gap-3">
          <StaffAuthBar variant="dark" />
          <button
            onClick={handleEnableSound}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-all ${
              audioEnabled
                ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                : "bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse"
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{audioEnabled ? "Chime Active (Test)" : "Click to Enable Audio"}</span>
          </button>

          <button
            onClick={handleSimulateNewOrder}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/20 flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Simulate New Order</span>
          </button>

          {/* Clock */}
          <div className="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-white font-mono text-sm font-extrabold hidden sm:block">
            {currentTime || "12:00:00 PM"}
          </div>
        </div>
      </header>

      {/* Main Ticket Grid */}
      <main className="p-6 flex-1 overflow-x-auto">
        {filteredTickets.length === 0 ? (
          <div className="h-96 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-slate-800 text-slate-500 flex items-center justify-center text-3xl">
              🍳
            </div>
            <h3 className="text-lg font-bold text-slate-300">No kitchen orders in this view</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              Click &quot;+ Simulate New Order&quot; above to test new orders arriving with audio chimes.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredTickets.map((ticket) => (
              <OrderTicketCard
                key={ticket.id}
                ticket={ticket}
                onUpdateItemStatus={updateItemStatus}
                onMarkTicketReady={markTicketReady}
                onVoidTicket={handleRequestVoidTicket}
              />
            ))}
          </div>
        )}
      </main>

      {/* Audit-Logged Void Ticket Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-rose-400">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="font-extrabold text-base text-white">
                  Void Ticket {voidTarget.orderToken} (Table {voidTarget.tableNumber})
                </h3>
              </div>
              <button
                onClick={() => setVoidTarget(null)}
                className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmVoid} className="space-y-3 text-xs">
              <p className="text-slate-400">
                Please select or enter a cancellation reason for kitchen audit accountability:
              </p>

              <div className="flex flex-wrap gap-1.5">
                {["Out of ingredients", "Guest changed mind", "Duplicate ticket"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setVoidReason(preset);
                      setVoidError("");
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold border border-slate-700"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={voidReason}
                onChange={(e) => {
                  setVoidReason(e.target.value);
                  setVoidError("");
                }}
                placeholder="Enter cancellation reason..."
                className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />

              {voidError && <p className="text-rose-400 font-bold">{voidError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVoidTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold hover:bg-slate-700"
                >
                  Keep Ticket
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold rounded-xl shadow-md shadow-rose-600/20"
                >
                  Confirm Void
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
