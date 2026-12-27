"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { LayoutDashboard, TrendingUp, Users, CheckCircle2, QrCode, ArrowLeft, DollarSign, Wallet, CreditCard, Banknote, Printer, UtensilsCrossed } from "lucide-react";
import { MOCK_RESTAURANT } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";

export default function ManagerDashboardPage() {
  const [activeTab, setActiveTab] = useState<"OVERVIEW" | "QR_CODES">("OVERVIEW");
  const [originUrl, setOriginUrl] = useState("http://localhost:3000");
  const { tables, settledBills, initBroadcastSync } = useRestaurantStore();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginUrl(window.location.origin);
    }
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  // Dynamic live metrics
  const grossRevenuePaise = settledBills.reduce((acc, b) => acc + b.totalPaise, 0);
  const billsSettledCount = settledBills.length;
  const activeTablesCount = tables.filter((t) => t.status !== "FREE").length;
  const totalTables = tables.length;

  // Dynamic payment breakdown
  const cashTotal = settledBills.filter((b) => b.paymentMethod === "CASH").reduce((a, b) => a + b.totalPaise, 0);
  const upiTotal = settledBills.filter((b) => b.paymentMethod === "UPI_QR").reduce((a, b) => a + b.totalPaise, 0);
  const cardTotal = settledBills.filter((b) => b.paymentMethod === "CARD" || b.paymentMethod === "ONLINE").reduce((a, b) => a + b.totalPaise, 0);

  const paymentBreakdown = [
    { method: "CASH", label: "Cash", amountPaise: cashTotal, txCount: settledBills.filter((b) => b.paymentMethod === "CASH").length, icon: Banknote, color: "text-emerald-500 bg-emerald-50" },
    { method: "UPI_QR", label: "UPI QR", amountPaise: upiTotal, txCount: settledBills.filter((b) => b.paymentMethod === "UPI_QR").length, icon: Wallet, color: "text-purple-500 bg-purple-50" },
    { method: "CARD", label: "Card / Online", amountPaise: cardTotal, txCount: settledBills.filter((b) => b.paymentMethod === "CARD" || b.paymentMethod === "ONLINE").length, icon: CreditCard, color: "text-blue-500 bg-blue-50" },
  ];

  // Recent transactions table (first 5)
  const recentBills = settledBills.slice(0, 8);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Top Admin Header */}
      <header className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold">
              <LayoutDashboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white">
                {MOCK_RESTAURANT.name} • Manager Console
              </h1>
              <p className="text-xs text-slate-400">Operations & Sales Overview</p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs & Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <StaffAuthBar variant="dark" />
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-2xl border border-slate-800">
            <button
              onClick={() => setActiveTab("OVERVIEW")}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold transition-all ${
                activeTab === "OVERVIEW"
                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Sales Overview
            </button>
            <button
              onClick={() => setActiveTab("QR_CODES")}
              className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                activeTab === "QR_CODES"
                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR Quick Preview</span>
            </button>
          </div>

          <Link
            href="/cashier"
            className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 hover:text-white text-xs font-extrabold border border-amber-500/30 transition-all flex items-center gap-1.5"
          >
            <Banknote className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cashier Counter</span>
          </Link>

          <Link
            href="/admin/tables"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-purple-300 hover:text-white text-xs font-extrabold border border-purple-500/20 transition-all flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Standee Studio</span>
          </Link>

          <Link
            href="/admin/menu"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-white text-xs font-extrabold border border-amber-500/20 transition-all flex items-center gap-1.5"
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Menu Manager</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-6 max-w-7xl mx-auto w-full space-y-6 flex-1">
        {activeTab === "OVERVIEW" ? (
          <>
            {/* Top 3 Metric Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Gross Revenue */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  <span>Paid Gross Revenue</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl sm:text-4xl font-black text-emerald-400 tracking-tight">
                  {formatRupee(grossRevenuePaise)}
                </div>
                <p className="text-xs text-slate-400 mt-2">From verified settled bills today</p>
              </div>

              {/* Bills Settled */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  <span>Bills Settled</span>
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                  {billsSettledCount}
                </div>
                <p className="text-xs text-slate-400 mt-2">100% transactions completed</p>
              </div>

              {/* Active Tables */}
              <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider mb-2">
                  <span>Active Dining Tables</span>
                  <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-3xl sm:text-4xl font-black text-purple-300 tracking-tight">
                  {activeTablesCount} / {totalTables}
                </div>
                <p className="text-xs text-slate-400 mt-2">Currently dining guests on floor</p>
              </div>
            </div>

            {/* Payment Settlement Breakdown */}
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300">
                Settlement by Payment Method
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {paymentBreakdown.map((pm) => {
                  const Icon = pm.icon;
                  return (
                    <div
                      key={pm.method}
                      className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700/60 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${pm.color}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-white">{pm.label}</h4>
                          <p className="text-xs text-slate-400">{pm.txCount} transactions</p>
                        </div>
                      </div>
                      <span className="font-extrabold text-base text-white">
                        {formatRupee(pm.amountPaise)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Settled Transactions Table */}
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300">
                  Recent Restaurant Orders & Invoices
                </h2>
                <span className="text-xs text-slate-400">
                  Showing last {recentBills.length} completed
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/60 text-slate-400 uppercase tracking-wider text-[11px] font-extrabold">
                    <tr>
                      <th className="py-3 px-4 rounded-l-xl">Invoice</th>
                      <th className="py-3 px-4">Table</th>
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right rounded-r-xl">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/50">
                    {recentBills.map((bill) => (
                      <tr key={bill.id} className="hover:bg-slate-700/30 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-200">{bill.id}</td>
                        <td className="py-3.5 px-4 font-bold text-white">Table {bill.tableNumber}</td>
                        <td className="py-3.5 px-4 text-slate-400">{bill.time}</td>
                        <td className="py-3.5 px-4 font-semibold text-slate-300">{bill.paymentMethod}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-extrabold">
                            {bill.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-white text-sm">
                          {formatRupee(bill.totalPaise)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          /* Table QR Generator Tab */
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-white">Table QR Codes Preview</h2>
                <p className="text-xs text-slate-400">
                  Live scannable links for Tables 1 to 10. Use the A6 Print Studio for custom Wi-Fi standees.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/admin/tables"
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-700 text-purple-300 font-extrabold text-xs rounded-xl border border-purple-500/30 flex items-center gap-2 transition-all"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Open A6 Print Studio</span>
                </Link>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs rounded-xl flex items-center gap-2 shadow-md transition-all"
                >
                  <Printer className="w-4 h-4" />
                  <span>Quick Print</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {tables.map((tbl) => {
                const tableUrl = `${originUrl}/table/${tbl.token}`;
                const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=6&data=${encodeURIComponent(
                  tableUrl
                )}`;
                return (
                  <Link
                    key={tbl.id}
                    href={`/table/${tbl.token}`}
                    target="_blank"
                    className="bg-white text-slate-900 rounded-2xl p-4 text-center space-y-2.5 shadow-md border border-slate-200 hover:scale-[1.02] transition-transform"
                  >
                    <p className="text-[11px] font-extrabold text-rose-600 uppercase tracking-widest">
                      {MOCK_RESTAURANT.name}
                    </p>
                    <div className="w-28 h-28 mx-auto bg-white rounded-xl p-1 border border-slate-200 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrSrc}
                        alt={`Table ${tbl.tableNumber} QR`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="font-black text-lg text-slate-900 leading-tight">
                      TABLE {tbl.tableNumber}
                    </div>
                    <p className="text-[10px] font-semibold text-slate-400">
                      Tap to preview menu ↗
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
