"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Clock, ChefHat, Sparkles, ArrowLeft, Bell, Receipt, PlusCircle } from "lucide-react";
import { MOCK_TABLES, MOCK_RESTAURANT } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { CallWaiterModal } from "@/components/customer/CallWaiterModal";

export default function OrderStatusPage() {
  const params = useParams();
  const token = (params?.token as string) || "tbl-token-2";
  const table = MOCK_TABLES.find((t) => t.token === token) || MOCK_TABLES[1];

  const [isCallWaiterOpen, setIsCallWaiterOpen] = useState(false);

  // Stepper stages
  const stages = [
    { id: 1, title: "Order Placed", desc: "Received by kitchen system", status: "completed" },
    { id: 2, title: "Order Accepted", desc: "Queued for preparation", status: "completed" },
    { id: 3, title: "Preparing Food", desc: "Cooking fresh right now", status: "active" },
    { id: 4, title: "Ready to Serve", desc: "Kitchen completed & ready", status: "pending" },
    { id: 5, title: "Served", desc: "Delivered to your table. Enjoy!", status: "pending" },
  ];

  // Mock placed dishes for this active round
  const activeDishes = [
    { name: "Paneer Tikka", qty: 1, pricePaise: 24000 },
    { name: "Chili Paneer Gravy", qty: 1, pricePaise: 23000 },
    { name: "Butter Naan", qty: 2, pricePaise: 8000 },
  ];

  const totalPaise = activeDishes.reduce((acc, d) => acc + d.pricePaise, 0);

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
        {/* Cooking & Delivery Progress Card */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Cooking & Delivery Progress</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">Order Token: K-102 • Active</p>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-orange-600 text-xs font-extrabold animate-pulse">
              <Clock className="w-3.5 h-3.5" />
              <span>Est. 12 mins</span>
            </div>
          </div>

          {/* Stepper Timeline */}
          <div className="space-y-4 relative pl-2">
            {stages.map((stage, idx) => {
              const isLast = idx === stages.length - 1;
              return (
                <div key={stage.id} className="flex items-start gap-3.5 relative">
                  {/* Connecting Line */}
                  {!isLast && (
                    <div
                      className={`absolute left-3.5 top-7 bottom-0 w-0.5 -ml-[1px] ${
                        stage.status === "completed" ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                  )}

                  {/* Icon Node */}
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

                  {/* Content */}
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

        {/* Dishes in this Order Card */}
        <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Dishes in this order ({activeDishes.length})
            </h3>
            <span className="text-xs font-bold text-slate-700">{formatRupee(totalPaise)}</span>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {activeDishes.map((dish, i) => (
              <div key={i} className="py-2.5 flex items-center justify-between">
                <span className="font-bold text-slate-800">
                  {dish.qty}x {dish.name}
                </span>
                <span className="font-semibold text-slate-600">{formatRupee(dish.pricePaise)}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">Payment Status:</span>
            <span className="font-extrabold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
              Pending ({formatRupee(totalPaise)})
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3">
          {/* View Bill / Pay Online */}
          <Link
            href={`/table/${token}/bill`}
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 active:scale-98 transition-all"
          >
            <Receipt className="w-4 h-4" />
            <span>View Total Table Bill & Pay</span>
          </Link>

          {/* Add more dishes */}
          <Link
            href={`/table/${token}`}
            className="w-full py-3 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 font-extrabold text-xs rounded-2xl flex items-center justify-center gap-2 active:scale-98 transition-all"
          >
            <PlusCircle className="w-4 h-4 text-rose-500" />
            <span>+ Add More Dishes to Table {table.tableNumber}</span>
          </Link>

          {/* Call Waiter */}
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
