"use client";

import React, { useState } from "react";
import Link from "next/link";
import { UserCheck, Bell, CheckCircle2, ArrowLeft, RefreshCw, Sparkles, Droplets, Receipt, Utensils, AlertCircle } from "lucide-react";
import { MOCK_TABLES, TableInfo } from "@/lib/mockData";
import { soundPlayer } from "@/lib/sound";

interface ServiceAlert {
  id: string;
  tableNumber: number;
  type: "WATER" | "WAITER" | "BILL" | "CUTLERY";
  time: string;
}

export default function WaiterFloorPage() {
  const [tables, setTables] = useState<TableInfo[]>(MOCK_TABLES);
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(null);

  // Active mock waiter alerts
  const [alerts, setAlerts] = useState<ServiceAlert[]>([
    { id: "alt-1", tableNumber: 2, type: "WAITER", time: "2m ago" },
    { id: "alt-2", tableNumber: 7, type: "BILL", time: "5m ago" },
    { id: "alt-3", tableNumber: 5, type: "WATER", time: "1m ago" },
  ]);

  // Mark a ready table as served
  const handleMarkServed = (tableId: string) => {
    soundPlayer.playChime();
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: "DINING" } : t))
    );
    setSelectedTable(null);
  };

  // Mark table as clean/free
  const handleMarkFree = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId ? { ...t, status: "FREE", guestCount: 0, activeOrderCount: 0 } : t
      )
    );
    setSelectedTable(null);
  };

  // Resolve a service request
  const handleResolveAlert = (alertId: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  };

  // Status counters
  const readyCount = tables.filter((t) => t.status === "READY").length;
  const diningCount = tables.filter((t) => t.status === "DINING").length;
  const billCount = tables.filter((t) => t.status === "BILL_REQUESTED").length;
  const freeCount = tables.filter((t) => t.status === "FREE").length;

  return (
    <div className="min-h-screen bg-slate-100 pb-20">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 sticky top-0 z-30 shadow-xs">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-sm font-extrabold text-slate-900 leading-tight">Live Floor Map</h1>
                <p className="text-[11px] text-slate-400">Waiter & Service Console</p>
              </div>
            </div>
          </div>

          {/* Alerts Counter Badge */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200 flex items-center gap-1">
              <Bell className="w-3.5 h-3.5" />
              <span>{alerts.length} calls</span>
            </span>
          </div>
        </div>

        {/* Legend Summary Bar */}
        <div className="max-w-md mx-auto mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-600">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Free ({freeCount})
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            Dining ({diningCount})
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            Ready ({readyCount})
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Bill ({billCount})
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto p-4 space-y-4">
        {/* Active Ready Pickup Banner */}
        {readyCount > 0 && (
          <div className="p-3.5 bg-amber-500 text-white rounded-2xl shadow-lg shadow-amber-500/20 flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5" />
              <div>
                <h3 className="font-extrabold text-sm">Food Ready in Kitchen!</h3>
                <p className="text-xs text-amber-100">
                  {readyCount} {readyCount === 1 ? "table needs" : "tables need"} pickup now.
                </p>
              </div>
            </div>
            <button
              onClick={() => soundPlayer.playChime()}
              className="px-3 py-1 bg-white text-amber-900 font-extrabold text-xs rounded-xl shadow-xs"
            >
              View
            </button>
          </div>
        )}

        {/* Live Service Requests Feed */}
        {alerts.length > 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Active Guest Calls ({alerts.length})
            </h3>
            <div className="space-y-2">
              {alerts.map((alt) => (
                <div
                  key={alt.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5 font-bold text-slate-800">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-[11px]">
                      Table {alt.tableNumber}
                    </span>
                    <span>
                      {alt.type === "WATER" && "Needs Water 🚰"}
                      {alt.type === "WAITER" && "Called Waiter 🙋‍♂️"}
                      {alt.type === "BILL" && "Requested Bill 🧾"}
                      {alt.type === "CUTLERY" && "Needs Cutlery 🍴"}
                    </span>
                  </div>
                  <button
                    onClick={() => handleResolveAlert(alt.id)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 hover:bg-emerald-200 font-extrabold text-[11px] transition-colors"
                  >
                    Done
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Floor Table Grid (2 columns matching video floor plan) */}
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Tables Layout (1–10)
            </h2>
            <span className="text-[11px] text-slate-400">Tap table to manage</span>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {tables.map((tbl) => {
              const isReady = tbl.status === "READY";
              const isDining = tbl.status === "DINING";
              const isBill = tbl.status === "BILL_REQUESTED";
              const isFree = tbl.status === "FREE";

              let borderColor = "border-emerald-300 bg-emerald-50/40 text-emerald-950";
              let badgeColor = "bg-emerald-100 text-emerald-800";
              let statusLabel = "Free";

              if (isReady) {
                borderColor = "border-amber-400 bg-amber-50 ring-2 ring-amber-400/30 text-amber-950 animate-pulse";
                badgeColor = "bg-amber-500 text-white";
                statusLabel = "READY";
              } else if (isDining) {
                borderColor = "border-blue-300 bg-blue-50/40 text-blue-950";
                badgeColor = "bg-blue-100 text-blue-800";
                statusLabel = "Dining";
              } else if (isBill) {
                borderColor = "border-rose-400 bg-rose-50 text-rose-950";
                badgeColor = "bg-rose-500 text-white";
                statusLabel = "Bill Req";
              }

              return (
                <button
                  key={tbl.id}
                  onClick={() => setSelectedTable(tbl)}
                  className={`p-4 rounded-2xl border-2 text-left transition-all active:scale-95 flex flex-col justify-between h-28 relative overflow-hidden shadow-xs hover:shadow-md ${borderColor}`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                        Table
                      </span>
                      <span className="text-2xl font-black text-slate-900 leading-none">
                        {tbl.tableNumber}
                      </span>
                    </div>

                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${badgeColor}`}>
                      {statusLabel}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500 font-medium">
                    {isFree ? (
                      <span>Capacity: {tbl.capacity}</span>
                    ) : (
                      <span>{tbl.guestCount || 2} guests seated</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>

      {/* Selected Table Drawer / Modal */}
      {selectedTable && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl space-y-4 animate-in slide-in-from-bottom">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-slate-900 text-lg">
                  Table {selectedTable.tableNumber} Slip
                </h3>
                <p className="text-xs text-slate-400">Status: {selectedTable.status}</p>
              </div>
              <button
                onClick={() => setSelectedTable(null)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            {/* If Ready to Serve */}
            {selectedTable.status === "READY" && (
              <div className="space-y-3">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1">
                  <p className="font-extrabold text-amber-900">Food Ready for Table {selectedTable.tableNumber}:</p>
                  <p className="text-amber-800">• 1x Butter Chicken</p>
                  <p className="text-amber-800">• 2x Butter Naan</p>
                </div>

                <button
                  onClick={() => handleMarkServed(selectedTable.id)}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark as Served</span>
                </button>
              </div>
            )}

            {/* If Dining or Bill */}
            {selectedTable.status !== "READY" && selectedTable.status !== "FREE" && (
              <div className="space-y-2">
                <button
                  onClick={() => handleMarkServed(selectedTable.id)}
                  className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl"
                >
                  Add Items / Modify Table
                </button>
                <button
                  onClick={() => handleMarkFree(selectedTable.id)}
                  className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl"
                >
                  Mark Table Empty & Clean
                </button>
              </div>
            )}

            {/* If Free */}
            {selectedTable.status === "FREE" && (
              <p className="text-center text-xs text-slate-500 py-2">
                Table is currently vacant and clean for new guests.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
