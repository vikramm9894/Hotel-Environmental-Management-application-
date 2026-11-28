"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ChefHat, Bell, Volume2, PlusCircle, ArrowLeft, RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { OrderTicketCard, KitchenTicket, KitchenOrderItem } from "@/components/kitchen/OrderTicketCard";
import { soundPlayer } from "@/lib/sound";

export default function KitchenDisplayPage() {
  // Live digital clock
  const [currentTime, setCurrentTime] = useState<string>("");
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [filter, setFilter] = useState<"ALL" | "COOKING" | "READY">("ALL");

  useEffect(() => {
    const updateTime = () => {
      setCurrentTime(new Date().toLocaleTimeString("en-IN", { hour12: true }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Initial tickets matching the video demonstration
  const [tickets, setTickets] = useState<KitchenTicket[]>([
    {
      id: "ticket-102",
      orderToken: "K-102",
      tableNumber: 2,
      placedAt: new Date(Date.now() - 4 * 60 * 1000), // 4 mins ago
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
      placedAt: new Date(Date.now() - 9 * 60 * 1000), // 9 mins ago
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
      placedAt: new Date(Date.now() - 14 * 60 * 1000), // 14 mins ago
      overallStatus: "READY",
      items: [
        { id: "it-5", name: "Hara Bhara Kebab", quantity: 1, status: "READY" },
        { id: "it-6", name: "Veg Fried Rice", quantity: 1, status: "READY" },
      ],
    },
  ]);

  // Test / Enable Sound
  const handleEnableSound = () => {
    soundPlayer.playChime();
    setAudioEnabled(true);
  };

  // Update item status
  const handleUpdateItemStatus = (
    ticketId: string,
    itemId: string,
    newStatus: "COOKING" | "READY"
  ) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        const updatedItems = t.items.map((it) =>
          it.id === itemId ? { ...it, status: newStatus } : it
        );
        const allReady = updatedItems.every((it) => it.status === "READY");
        return {
          ...t,
          items: updatedItems,
          overallStatus: allReady ? "READY" : "COOKING",
        };
      })
    );
  };

  // Mark all items ready
  const handleMarkTicketReady = (ticketId: string) => {
    soundPlayer.playChime();
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          overallStatus: "READY",
          items: t.items.map((it) => ({ ...it, status: "READY" as const })),
        };
      })
    );
  };

  // Void/Remove ticket
  const handleVoidTicket = (ticketId: string) => {
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
  };

  // Simulate new incoming live order from customer
  const handleSimulateNewOrder = () => {
    soundPlayer.playChime();
    const nextNum = 103 + tickets.length;
    const randomTables = [1, 4, 6, 7, 8, 9, 10];
    const chosenTable = randomTables[Math.floor(Math.random() * randomTables.length)];

    const newTicket: KitchenTicket = {
      id: `ticket-${nextNum}`,
      orderToken: `K-${nextNum}`,
      tableNumber: chosenTable,
      placedAt: new Date(),
      overallStatus: "NEW",
      items: [
        { id: `it-sim-1-${Date.now()}`, name: "Paneer Butter Masala", quantity: 1, status: "NEW" },
        { id: `it-sim-2-${Date.now()}`, name: "Garlic Naan", quantity: 2, status: "NEW", notes: "Crispy" },
      ],
    };

    setTickets((prev) => [newTicket, ...prev]);
  };

  // Filtered tickets
  const filteredTickets = tickets.filter((t) => {
    if (filter === "COOKING") return t.overallStatus !== "READY";
    if (filter === "READY") return t.overallStatus === "READY";
    return true;
  });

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
            onClick={() => setFilter("ALL")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "ALL"
                ? "bg-slate-700 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            All ({tickets.length})
          </button>
          <button
            onClick={() => setFilter("COOKING")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "COOKING"
                ? "bg-amber-500 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Cooking ({tickets.filter((t) => t.overallStatus !== "READY").length})
          </button>
          <button
            onClick={() => setFilter("READY")}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
              filter === "READY"
                ? "bg-emerald-500 text-white shadow-xs"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Ready ({tickets.filter((t) => t.overallStatus === "READY").length})
          </button>
        </div>

        {/* Controls: Audio, Simulation, Clock */}
        <div className="flex items-center gap-3">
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
            <h3 className="text-lg font-bold text-slate-300">No active kitchen orders</h3>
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
                onUpdateItemStatus={handleUpdateItemStatus}
                onMarkTicketReady={handleMarkTicketReady}
                onVoidTicket={handleVoidTicket}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
