"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Play, RotateCcw, Volume2, Sparkles, CheckCircle2, ChefHat, UserCheck, Utensils, LayoutDashboard, QrCode } from "lucide-react";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { formatRupee } from "@/lib/money";
import { soundPlayer } from "@/lib/sound";

export default function SplitScreenDemoPage() {
  const {
    tables,
    orders,
    serviceAlerts,
    settledBills,
    placeOrder,
    markTicketReady,
    markTableServed,
    settleBill,
    markTableFree,
    initBroadcastSync,
  } = useRestaurantStore();

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const [simStep, setSimStep] = useState<string>("Ready to start simulation");
  const [isRunningSim, setIsRunningSim] = useState(false);

  // Active table for demo is Table 2
  const table2 = tables.find((t) => t.tableNumber === 2) || tables[1];
  const table2Orders = orders.filter((o) => o.tableNumber === 2);

  // Quick 1-Click Automated Walkthrough
  const runAutoSimulation = () => {
    if (isRunningSim) return;
    setIsRunningSim(true);

    // Step 1: Customer Places Order at Table 2
    setSimStep("Step 1/4: Customer scanning QR & placing order at Table 2...");
    const orderToken = placeOrder(2, [
      {
        item: {
          id: "item-paneer-tikka-dry",
          categoryId: "cat-indian-starters",
          name: "Paneer Tikka Dry",
          description: "100% Pure Veg tandoori paneer",
          pricePaise: 18500,
          taxPercent: 5,
          isVeg: true,
          isAvailable: true,
        },
        quantity: 1,
      },
      {
        item: {
          id: "item-butter-naan",
          categoryId: "cat-tandoori",
          name: "Butter Naan",
          description: "Fluffy buttery naan",
          pricePaise: 4000,
          taxPercent: 5,
          isVeg: true,
          isAvailable: true,
        },
        quantity: 2,
      },
    ]);

    // Step 2: Kitchen Receives & Cooks
    setTimeout(() => {
      setSimStep(`Step 2/4: Kitchen KDS received ${orderToken} • Chef marks Ready to Serve...`);
      const currentOrders = useRestaurantStore.getState().orders;
      const targetTicket = currentOrders.find((o) => o.tableNumber === 2);
      if (targetTicket) {
        markTicketReady(targetTicket.id);
      }
    }, 2800);

    // Step 3: Waiter Delivers to Table 2
    setTimeout(() => {
      setSimStep("Step 3/4: Waiter alerted by chime • Food delivered & marked Served...");
      markTableServed(2);
    }, 5500);

    // Step 4: Digital Bill Paid & Table Cleared
    setTimeout(() => {
      setSimStep("Step 4/4: Customer settles bill via UPI • Manager revenue updated!");
      // 1x Paneer Tikka Dry (18500) + 2x Butter Naan (8000) = 26500 + 5% GST (1325) = 27825 -> rounded ₹278.00 (27800 paise)
      settleBill(2, "UPI_QR", 27800, 3);
      setIsRunningSim(false);
      soundPlayer.playChime();
    }, 8200);
  };

  // Reset demo tables
  const handleReset = () => {
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((num) => {
      markTableFree(num);
    });
    setSimStep("All tables reset to vacant (Free).");
  };

  // Metrics
  const grossRevenuePaise = settledBills.reduce((acc, b) => acc + b.totalPaise, 0);
  const activeTablesCount = tables.filter((t) => t.status !== "FREE").length;

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      {/* Top Controller Bar */}
      <header className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-base font-black text-white flex items-center gap-2">
              4-in-1 Multi-Device Restaurant Simulator
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-400 border border-orange-500/30">
                Interactive Live Lab
              </span>
            </h1>
            <p className="text-xs text-slate-400">{simStep}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => soundPlayer.playChime()}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
            title="Test Audio Chime"
          >
            <Volume2 className="w-4 h-4 text-emerald-400" />
          </button>

          <button
            onClick={handleReset}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Floor</span>
          </button>

          <button
            onClick={runAutoSimulation}
            disabled={isRunningSim}
            className="px-4 py-2 bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white text-xs font-black rounded-xl shadow-lg shadow-orange-500/25 flex items-center gap-2 active:scale-95 transition-all disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>{isRunningSim ? "Simulating Loop..." : "🚀 Run Full E2E Loop"}</span>
          </button>
        </div>
      </header>

      {/* 4 Quadrants Grid */}
      <main className="flex-1 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Device 1: Customer Smartphone Mockup */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-400 flex items-center justify-center font-bold">
                <Utensils className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">Device 1: Customer Phone</h3>
                <p className="text-[11px] text-slate-400">Table 2 Guest Session</p>
              </div>
            </div>
            <span
              className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                table2.status === "FREE"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : table2.status === "READY"
                  ? "bg-amber-500/20 text-amber-300 animate-pulse"
                  : "bg-blue-500/20 text-blue-300"
              }`}
            >
              Status: {table2.status}
            </span>
          </div>

          {/* Customer Interactive Body */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-slate-300">Quick Test Order:</span>
                <span className="text-slate-500">Table 2</span>
              </div>
              <div className="p-2.5 bg-slate-900 rounded-xl text-xs flex justify-between items-center">
                <span>1x Paneer Tikka Dry (₹185) + 2x Butter Naan (₹80)</span>
                <span className="font-extrabold text-orange-400">₹265.00</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => {
                  placeOrder(2, [
                    {
                      item: {
                        id: "item-paneer-tikka-dry",
                        categoryId: "cat-indian-starters",
                        name: "Paneer Tikka Dry",
                        description: "100% Pure Veg tandoori paneer",
                        pricePaise: 18500,
                        taxPercent: 5,
                        isVeg: true,
                        isAvailable: true,
                      },
                      quantity: 1,
                    },
                    {
                      item: {
                        id: "item-butter-naan",
                        categoryId: "cat-tandoori",
                        name: "Butter Naan",
                        description: "Naan",
                        pricePaise: 4000,
                        taxPercent: 5,
                        isVeg: true,
                        isAvailable: true,
                      },
                      quantity: 2,
                    },
                  ]);
                }}
                className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all"
              >
                + Tap: Send Order to Kitchen (Table 2)
              </button>

              <button
                onClick={() => settleBill(2, "UPI_QR", 27800, 3)}
                className="w-full py-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-xl transition-all"
              >
                💳 Tap: Pay Table 2 Bill via UPI
              </button>
            </div>
          </div>
        </div>

        {/* Device 2: Kitchen Display System (KDS) */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold">
                <ChefHat className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">Device 2: Kitchen KDS Monitor</h3>
                <p className="text-[11px] text-slate-400">Cook Station Queue ({orders.length} tickets)</p>
              </div>
            </div>
            <Link
              href="/kitchen"
              target="_blank"
              className="text-xs text-emerald-400 hover:underline font-bold"
            >
              Open Full KDS ↗
            </Link>
          </div>

          {/* KDS Active Tickets Box */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 space-y-2 flex-1 overflow-y-auto max-h-56">
            {orders.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Kitchen queue is empty.</p>
            ) : (
              orders.slice(0, 3).map((ord) => (
                <div
                  key={ord.id}
                  className="p-2.5 bg-slate-900 rounded-xl border border-slate-800 text-xs flex items-center justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1.5 font-bold">
                      <span className="font-mono text-orange-400">{ord.orderToken}</span>
                      <span>Table {ord.tableNumber}</span>
                      <span className="text-[10px] text-slate-500">• {ord.items.length} items</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
                    </p>
                  </div>

                  {ord.overallStatus === "READY" ? (
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                      READY
                    </span>
                  ) : (
                    <button
                      onClick={() => markTicketReady(ord.id)}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-emerald-600 text-white font-extrabold text-[11px] rounded-lg transition-colors"
                    >
                      Mark Ready
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Device 3: Waiter Companion App */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center font-bold">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">Device 3: Waiter Floor App</h3>
                <p className="text-[11px] text-slate-400">Live 10-Table Grid</p>
              </div>
            </div>
            <Link
              href="/waiter"
              target="_blank"
              className="text-xs text-blue-400 hover:underline font-bold"
            >
              Open Floor Map ↗
            </Link>
          </div>

          {/* Mini Table Grid */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 flex-1">
            <div className="grid grid-cols-5 gap-2 text-center text-xs">
              {tables.map((tbl) => {
                const isReady = tbl.status === "READY";
                const isDining = tbl.status === "DINING";
                const isBill = tbl.status === "BILL_REQUESTED";

                return (
                  <button
                    key={tbl.id}
                    onClick={() => {
                      if (isReady) markTableServed(tbl.tableNumber);
                      else if (!isReady && tbl.status !== "FREE") markTableFree(tbl.tableNumber);
                    }}
                    className={`p-2 rounded-xl border text-[11px] font-bold transition-all ${
                      isReady
                        ? "bg-amber-500/20 border-amber-400 text-amber-300 animate-pulse"
                        : isDining
                        ? "bg-blue-500/20 border-blue-500 text-blue-300"
                        : isBill
                        ? "bg-rose-500/20 border-rose-500 text-rose-300"
                        : "bg-slate-900 border-slate-800 text-slate-500"
                    }`}
                  >
                    T{tbl.tableNumber}
                    <span className="block text-[9px] font-mono mt-0.5 opacity-80">
                      {tbl.status.slice(0, 4)}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-slate-500 text-center mt-3">
              Tap Table (blinking yellow) to deliver food & mark Served.
            </p>
          </div>
        </div>

        {/* Device 4: Manager Console */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
                <LayoutDashboard className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white">Device 4: Manager Analytics</h3>
                <p className="text-[11px] text-slate-400">Live Sales & Settlements</p>
              </div>
            </div>
            <Link
              href="/admin/dashboard"
              target="_blank"
              className="text-xs text-purple-400 hover:underline font-bold"
            >
              Open Manager View ↗
            </Link>
          </div>

          {/* Mini Manager Stats */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800/80 flex-1 space-y-3">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Live Sales</span>
                <span className="text-xl font-black text-emerald-400">
                  {formatRupee(grossRevenuePaise)}
                </span>
              </div>
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800">
                <span className="text-[10px] text-slate-400 block uppercase font-bold">Active Tables</span>
                <span className="text-xl font-black text-purple-300">
                  {activeTablesCount} / 10
                </span>
              </div>
            </div>

            <div className="p-2.5 bg-slate-900 rounded-xl text-[11px] text-slate-400 flex justify-between">
              <span>Settled Invoices Today:</span>
              <strong className="text-white font-mono">{settledBills.length} completed</strong>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
