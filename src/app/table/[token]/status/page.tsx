"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  ChefHat,
  ArrowLeft,
  Bell,
  Receipt,
  PlusCircle,
  XCircle,
  UtensilsCrossed,
} from "lucide-react";
import { MOCK_TABLES } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { computeTableBill, getOrdersForTable } from "@/lib/billing";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { CallWaiterModal } from "@/components/customer/CallWaiterModal";
import type { KitchenTicket } from "@/components/kitchen/OrderTicketCard";

type StageState = "completed" | "active" | "pending";

function buildTimelineStages(overallStatus: KitchenTicket["overallStatus"] | undefined): Array<{
  id: number;
  title: string;
  desc: string;
  status: StageState;
}> {
  if (!overallStatus || overallStatus === "CANCELLED") {
    return [
      { id: 1, title: "Order Placed", desc: "Waiting for your first dish", status: "pending" },
      { id: 2, title: "Order Accepted", desc: "Queued for kitchen station", status: "pending" },
      { id: 3, title: "Preparing Food", desc: "Freshly cooked upon confirmation", status: "pending" },
      { id: 4, title: "Ready to Serve", desc: "Waiter notified for pickup", status: "pending" },
      { id: 5, title: "Served", desc: "Delivered to your table. Enjoy!", status: "pending" },
    ];
  }

  const isCooking = overallStatus === "COOKING";
  const isReady = overallStatus === "READY";
  const isServed = overallStatus === "SERVED";

  return [
    {
      id: 1,
      title: "Order Placed",
      desc: "Received by kitchen system",
      status: "completed",
    },
    {
      id: 2,
      title: "Order Accepted",
      desc: "Queued for kitchen station",
      status: overallStatus === "NEW" ? "active" : "completed",
    },
    {
      id: 3,
      title: "Preparing Food",
      desc: "Cooking fresh right now",
      status: isCooking ? "active" : isReady || isServed ? "completed" : "pending",
    },
    {
      id: 4,
      title: "Ready to Serve",
      desc: "Kitchen completed & ready",
      status: isReady ? "active" : isServed ? "completed" : "pending",
    },
    {
      id: 5,
      title: "Served",
      desc: "Delivered to your table. Enjoy!",
      status: isServed ? "completed" : "pending",
    },
  ];
}

function OrderStatusContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const token = (params?.token as string) || "tbl-token-2";
  const requestedOrderToken = searchParams.get("order");

  const { tables, orders, cancelOrderItem, initBroadcastSync } = useRestaurantStore();
  const [isCallWaiterOpen, setIsCallWaiterOpen] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const table = tables.find((t) => t.token === token) || MOCK_TABLES[1];
  const tableOrders = getOrdersForTable(orders, table.tableNumber);

  // Focus on requested order token from CartDrawer or the latest active order
  const activeOrder =
    (requestedOrderToken
      ? tableOrders.find((o) => o.orderToken === requestedOrderToken)
      : undefined) || tableOrders[0];

  const stages = buildTimelineStages(activeOrder?.overallStatus);
  const billSummary = computeTableBill(orders, table.tableNumber);

  const handleCancelItem = (ticketId: string, itemId: string) => {
    const res = cancelOrderItem(ticketId, itemId, "CUSTOMER", "Cancelled by guest before cooking");
    if (!res.allowed && res.error) {
      setFeedbackError(res.error);
      setTimeout(() => setFeedbackError(null), 3500);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-20">
        <div className="max-w-md mx-auto px-4 py-3 flex items-center justify-between">
          <Link
            href={`/table/${token}`}
            className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu</span>
          </Link>

          <div className="text-center">
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
              Table {table.tableNumber}
            </span>
            <h1 className="text-sm font-extrabold text-slate-900 mt-0.5">Order Live Status</h1>
          </div>

          <button
            onClick={() => setIsCallWaiterOpen(true)}
            className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            title="Call Waiter"
          >
            <Bell className="w-4 h-4 text-amber-500" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 py-6 space-y-6">
        {feedbackError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-700 text-center">
            {feedbackError}
          </div>
        )}

        {tableOrders.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-100 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <UtensilsCrossed className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">No Active Orders Yet</h2>
              <p className="text-xs text-slate-500 mt-1">
                Place an order from the digital menu to track real-time kitchen progress here.
              </p>
            </div>
            <Link
              href={`/table/${token}`}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-rose-600 to-orange-500 text-white text-xs font-extrabold rounded-xl shadow-md"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Browse Digital Menu</span>
            </Link>
          </div>
        ) : (
          <>
            {/* Cooking & Delivery Progress Card */}
            <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">Cooking & Delivery Progress</h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Order Token: <strong className="text-slate-700">{activeOrder?.orderToken}</strong> •{" "}
                    {activeOrder?.overallStatus}
                  </p>
                </div>
                <div
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-extrabold ${
                    activeOrder?.overallStatus === "READY" || activeOrder?.overallStatus === "SERVED"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                      : "bg-orange-50 border-orange-200 text-orange-600 animate-pulse"
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {activeOrder?.overallStatus === "SERVED"
                      ? "Served"
                      : activeOrder?.overallStatus === "READY"
                      ? "Ready Now!"
                      : "Live Kitchen"}
                  </span>
                </div>
              </div>

              {/* Stepper Timeline */}
              <div className="space-y-4 relative pl-2">
                {stages.map((stage, idx) => {
                  const isLast = idx === stages.length - 1;
                  return (
                    <div key={stage.id} className="flex items-start gap-3.5 relative">
                      {!isLast && (
                        <div
                          className={`absolute left-3.5 top-7 bottom-0 w-0.5 -ml-[1px] ${
                            stage.status === "completed" ? "bg-emerald-500" : "bg-slate-200"
                          }`}
                        />
                      )}

                      <div className="shrink-0 z-10">
                        {stage.status === "completed" ? (
                          <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                        ) : stage.status === "active" ? (
                          <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-md ring-4 ring-orange-100 animate-pulse">
                            <ChefHat className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center font-bold text-xs">
                            {stage.id}
                          </div>
                        )}
                      </div>

                      <div className="pt-0.5">
                        <h4
                          className={`text-sm font-bold leading-tight ${
                            stage.status === "active"
                              ? "text-orange-600"
                              : stage.status === "completed"
                              ? "text-slate-900"
                              : "text-slate-400"
                          }`}
                        >
                          {stage.title}
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">{stage.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Rounds & Dishes on Table */}
            <div className="space-y-4">
              {tableOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black px-2 py-0.5 rounded-lg bg-slate-900 text-white">
                        {order.orderToken}
                      </span>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                        Dishes ({order.items.length})
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">
                      Status: <strong className="text-slate-800">{order.overallStatus}</strong>
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 text-xs">
                    {order.items.map((dish) => {
                      const lineTotalPaise = (dish.pricePaise ?? 0) * dish.quantity;
                      return (
                        <div key={dish.id} className="py-2.5 flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-bold ${
                                  dish.status === "CANCELLED"
                                    ? "line-through text-slate-400"
                                    : "text-slate-800"
                                }`}
                              >
                                {dish.quantity}x {dish.name}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  dish.status === "READY" || order.overallStatus === "SERVED"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : dish.status === "COOKING"
                                    ? "bg-amber-50 text-amber-700"
                                    : dish.status === "CANCELLED"
                                    ? "bg-rose-50 text-rose-600"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {order.overallStatus === "SERVED" && dish.status !== "CANCELLED"
                                  ? "SERVED"
                                  : dish.status === "NEW"
                                  ? "PLACED"
                                  : dish.status}
                              </span>
                            </div>
                            {dish.notes && (
                              <p className="text-[11px] text-rose-600 mt-0.5">Note: {dish.notes}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {dish.status === "NEW" && order.overallStatus !== "SERVED" && (
                              <button
                                onClick={() => handleCancelItem(order.id, dish.id)}
                                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10px] font-bold flex items-center gap-1 transition-colors"
                                title="Cancel before cooking begins"
                              >
                                <XCircle className="w-3 h-3" />
                                Cancel
                              </button>
                            )}
                            <span className="font-semibold text-slate-700">
                              {dish.status === "CANCELLED" ? "₹0.00" : formatRupee(lineTotalPaise)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="bg-white rounded-2xl px-5 py-3.5 shadow-sm border border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-semibold">Running Table Total (incl. 5% GST):</span>
                <span className="font-extrabold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  {formatRupee(billSummary.totalAmountPaise)}
                </span>
              </div>
            </div>
          </>
        )}

        {/* Action Buttons */}
        <div className="space-y-3">
          <Link
            href={`/table/${token}/bill`}
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-98 transition-all"
          >
            <Receipt className="w-4 h-4" />
            <span>View Total Table Bill & Pay</span>
          </Link>

          <Link
            href={`/table/${token}`}
            className="w-full py-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 active:scale-98 transition-all"
          >
            <PlusCircle className="w-4 h-4 text-rose-500" />
            <span>+ Add More Dishes to Table {table.tableNumber}</span>
          </Link>

          <button
            onClick={() => setIsCallWaiterOpen(true)}
            className="w-full py-2.5 text-slate-500 hover:text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Bell className="w-3.5 h-3.5 text-amber-500" />
            <span>Call Waiter / Request Service</span>
          </button>
        </div>
      </main>

      {/* Call Waiter Modal */}
      <CallWaiterModal
        isOpen={isCallWaiterOpen}
        onClose={() => setIsCallWaiterOpen(false)}
        tableNumber={table.tableNumber}
      />
    </div>
  );
}

export default function OrderStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs font-bold text-slate-400">
          Loading live order status...
        </div>
      }
    >
      <OrderStatusContent />
    </Suspense>
  );
}
