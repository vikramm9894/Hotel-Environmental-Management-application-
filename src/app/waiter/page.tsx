"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  UserCheck,
  Bell,
  CheckCircle2,
  ArrowLeft,
  Banknote,
  QrCode,
  CreditCard,
  ExternalLink,
  Receipt,
  Sparkles,
  Lock,
  Printer,
} from "lucide-react";
import { MOCK_RESTAURANT, TableInfo } from "@/lib/mockData";
import { soundPlayer } from "@/lib/sound";
import { formatRupee } from "@/lib/money";
import {
  computeTableBill,
  getOrdersForTable,
  getReadyItemsForTable,
} from "@/lib/billing";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";

export default function WaiterFloorPage() {
  const {
    tables,
    orders,
    serviceAlerts,
    staffSession,
    markTableServed,
    markTableFree,
    resolveServiceAlert,
    settleBill,
    initBroadcastSync,
  } = useRestaurantStore();

  const canSettle = staffSession?.role === "ADMIN" || staffSession?.role === "CASHIER";

  const [selectedTableNumber, setSelectedTableNumber] = useState<number | null>(null);
  const [settlementMethod, setSettlementMethod] = useState<"CASH" | "UPI_QR" | "CARD">("CASH");
  const [applyServiceCharge, setApplyServiceCharge] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Sync real-time updates across open tabs
  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const selectedTable: TableInfo | null =
    selectedTableNumber !== null
      ? tables.find((t) => t.tableNumber === selectedTableNumber) || null
      : null;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  // Mark a ready table as served
  const handleMarkServed = (tableNumber: number) => {
    markTableServed(tableNumber);
    setSelectedTableNumber(null);
    showToast(`Table ${tableNumber} marked as Served!`);
  };

  // Mark table as clean/free
  const handleMarkFree = (tableNumber: number) => {
    markTableFree(tableNumber);
    setSelectedTableNumber(null);
    showToast(`Table ${tableNumber} cleared & set to Free.`);
  };

  // Resolve a service request
  const handleResolveAlert = (alertId: string) => {
    resolveServiceAlert(alertId);
  };

  // Waiter/Cashier confirms Cash or UPI settlement
  const handleConfirmSettlement = () => {
    if (!selectedTable) return;
    const bill = computeTableBill(
      orders,
      selectedTable.tableNumber,
      applyServiceCharge,
      MOCK_RESTAURANT.serviceChargePercent
    );

    if (bill.items.length === 0) return;

    const invoiceId = settleBill(
      selectedTable.tableNumber,
      settlementMethod,
      bill.totalAmountPaise,
      bill.itemsCount,
      {
        subtotalPaise: bill.subtotalPaise,
        taxPaise: bill.gstPaise,
        serviceChargePaise: bill.serviceChargePaise,
      }
    );

    soundPlayer.playChime();
    setSelectedTableNumber(null);
    setApplyServiceCharge(false);
    showToast(
      `Table ${selectedTable.tableNumber} settled (${invoiceId}) • ${formatRupee(bill.totalAmountPaise)} via ${settlementMethod}`
    );
  };

  const handleOpenFirstReadyTable = () => {
    const firstReady = tables.find((t) => t.status === "READY");
    if (firstReady) {
      setSelectedTableNumber(firstReady.tableNumber);
    } else {
      soundPlayer.playChime();
    }
  };

  // Status counters
  const readyCount = tables.filter((t) => t.status === "READY").length;
  const diningCount = tables.filter((t) => t.status === "DINING").length;
  const billCount = tables.filter((t) => t.status === "BILL_REQUESTED").length;
  const freeCount = tables.filter((t) => t.status === "FREE").length;

  // Derived data for selected table modal
  const selectedReadyItems = selectedTable
    ? getReadyItemsForTable(orders, selectedTable.tableNumber)
    : [];
  const selectedActiveOrders = selectedTable
    ? getOrdersForTable(orders, selectedTable.tableNumber)
    : [];
  const selectedBill = selectedTable
    ? computeTableBill(
        orders,
        selectedTable.tableNumber,
        applyServiceCharge,
        MOCK_RESTAURANT.serviceChargePercent
      )
    : null;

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

          {/* Auth & Alerts Counter Badge */}
          <div className="flex items-center gap-2">
            <StaffAuthBar variant="light" />
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 border border-rose-200 flex items-center gap-1">
              <Bell className="w-3.5 h-3.5" />
              <span>{serviceAlerts.length} calls</span>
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
        {toastMsg && (
          <div className="p-3 bg-emerald-600 text-white text-xs font-extrabold rounded-2xl shadow-lg flex items-center gap-2 animate-in fade-in">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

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
              onClick={handleOpenFirstReadyTable}
              className="px-3 py-1 bg-white text-amber-900 font-extrabold text-xs rounded-xl shadow-xs hover:bg-amber-50"
            >
              View
            </button>
          </div>
        )}

        {/* Live Service Requests Feed */}
        {serviceAlerts.length > 0 && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200 space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Active Guest Calls ({serviceAlerts.length})
            </h3>
            <div className="space-y-2">
              {serviceAlerts.map((alt) => (
                <div
                  key={alt.id}
                  className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs"
                >
                  <button
                    onClick={() => setSelectedTableNumber(alt.tableNumber)}
                    className="flex items-center gap-2.5 font-bold text-slate-800 text-left hover:text-blue-700"
                  >
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-[11px]">
                      Table {alt.tableNumber}
                    </span>
                    <span>
                      {alt.type === "WATER" && "Needs Water 🚰"}
                      {alt.type === "WAITER" && "Called Waiter 🙋‍♂️"}
                      {alt.type === "BILL" && "Requested Bill / Cash 🧾"}
                      {alt.type === "CUTLERY" && "Needs Cutlery 🍴"}
                    </span>
                  </button>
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

        {/* Floor Table Grid */}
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
                borderColor = "border-rose-400 bg-rose-50 text-rose-950 ring-2 ring-rose-400/30";
                badgeColor = "bg-rose-500 text-white";
                statusLabel = "Bill Req";
              }

              return (
                <button
                  key={tbl.id}
                  onClick={() => setSelectedTableNumber(tbl.tableNumber)}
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

      {/* Selected Table Slip & Settlement Modal */}
      {selectedTable && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-slate-900 text-lg">
                  Table {selectedTable.tableNumber} Slip
                </h3>
                <p className="text-xs text-slate-400">Status: {selectedTable.status}</p>
              </div>
              <button
                onClick={() => setSelectedTableNumber(null)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 flex items-center justify-center"
              >
                ✕
              </button>
            </div>

            {/* Real Ready Items Pickup Section */}
            {selectedReadyItems.length > 0 && (
              <div className="space-y-2.5">
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs space-y-1">
                  <p className="font-extrabold text-amber-900">
                    Food Ready for Table {selectedTable.tableNumber}:
                  </p>
                  {selectedReadyItems.map(({ orderToken, item }) => (
                    <p key={item.id} className="text-amber-800 font-medium">
                      • {item.quantity}x {item.name}{" "}
                      <span className="text-[10px] font-mono text-amber-600">({orderToken})</span>
                    </p>
                  ))}
                </div>

                <button
                  onClick={() => handleMarkServed(selectedTable.tableNumber)}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark Ready Food Served</span>
                </button>
              </div>
            )}

            {/* Active Orders Breakdown */}
            {selectedActiveOrders.length > 0 && selectedReadyItems.length === 0 && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5">
                <p className="font-extrabold text-slate-700">
                  Active Orders ({selectedActiveOrders.length}):
                </p>
                {selectedActiveOrders.map((ord) => (
                  <div key={ord.id} className="text-slate-600">
                    <span className="font-mono font-bold text-slate-800">{ord.orderToken}</span> (
                    {ord.overallStatus}):{" "}
                    {ord.items
                      .filter((i) => i.status !== "CANCELLED")
                      .map((i) => `${i.quantity}x ${i.name}`)
                      .join(", ")}
                  </div>
                ))}
              </div>
            )}

            {/* Bill Receipt Handoff (Waiter) / Settlement (Cashier & Admin Only) */}
            {selectedBill && selectedBill.items.length > 0 && (
              <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-indigo-600" />
                    Table Bill ({selectedBill.itemsCount} items)
                  </span>
                  <span className="text-base font-black text-indigo-700">
                    {formatRupee(selectedBill.totalAmountPaise)}
                  </span>
                </div>

                <div className="text-[11px] text-slate-600 space-y-0.5 bg-white/70 rounded-xl p-2 border border-indigo-100">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold">{formatRupee(selectedBill.subtotalPaise)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CGST (2.5%) + SGST (2.5%)</span>
                    <span className="font-semibold">
                      {formatRupee(selectedBill.cgstPaise)} + {formatRupee(selectedBill.sgstPaise)}
                    </span>
                  </div>
                  {selectedBill.roundOffPaise !== 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>Round Off</span>
                      <span className="font-mono">
                        {selectedBill.roundOffPaise > 0 ? "+" : ""}
                        {formatRupee(selectedBill.roundOffPaise)}
                      </span>
                    </div>
                  )}
                </div>

                <Link
                  href={`/table/${selectedTable.token}/bill`}
                  target="_blank"
                  className="w-full py-2 bg-white hover:bg-slate-50 text-indigo-700 border border-indigo-200 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Open / Print Receipt for Customer</span>
                </Link>

                {canSettle ? (
                  <>
                    <label className="flex items-center justify-between text-[11px] text-slate-600 cursor-pointer">
                      <span className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={applyServiceCharge}
                          onChange={(e) => setApplyServiceCharge(e.target.checked)}
                          className="rounded text-indigo-600"
                        />
                        Include 5% Voluntary Service Charge
                      </span>
                      <span className="font-bold">
                        {formatRupee(selectedBill.serviceChargePaise)}
                      </span>
                    </label>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSettlementMethod("CASH")}
                        className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 border transition-all ${
                          settlementMethod === "CASH"
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>Cash</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementMethod("UPI_QR")}
                        className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 border transition-all ${
                          settlementMethod === "UPI_QR"
                            ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>UPI</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettlementMethod("CARD")}
                        className={`py-2 px-2 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 border transition-all ${
                          settlementMethod === "CARD"
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Card</span>
                      </button>
                    </div>

                    <button
                      onClick={handleConfirmSettlement}
                      className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-md transition-all"
                    >
                      Confirm {settlementMethod} Received & Close Table
                    </button>
                  </>
                ) : (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-start gap-2">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Cashier / Admin Only:</strong> Hand the printed receipt to the guest. Switch to <strong>Cashier PIN</strong> in the top bar to settle payment.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Table Management Actions */}
            <div className="space-y-2 pt-1">
              <Link
                href={`/table/${selectedTable.token}`}
                target="_blank"
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Open Table Menu (Add Items)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>

              {selectedTable.status !== "FREE" && (
                <button
                  onClick={() => handleMarkFree(selectedTable.tableNumber)}
                  className="w-full py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl transition-colors"
                >
                  Mark Table Empty & Clean
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
