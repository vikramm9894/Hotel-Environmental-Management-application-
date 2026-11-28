"use client";

import React, { useState, useEffect } from "react";
import { Clock, CheckCircle2, Play, AlertTriangle, XCircle, Flame } from "lucide-react";
import { soundPlayer } from "@/lib/sound";

export interface KitchenOrderItem {
  id: string;
  name: string;
  quantity: number;
  notes?: string;
  status: "NEW" | "COOKING" | "READY";
}

export interface KitchenTicket {
  id: string;
  orderToken: string; // e.g. "K-102"
  tableNumber: number;
  placedAt: Date;
  items: KitchenOrderItem[];
  overallStatus: "NEW" | "COOKING" | "READY" | "SERVED";
}

interface OrderTicketCardProps {
  ticket: KitchenTicket;
  onUpdateItemStatus: (ticketId: string, itemId: string, newStatus: "COOKING" | "READY") => void;
  onMarkTicketReady: (ticketId: string) => void;
  onVoidTicket: (ticketId: string) => void;
}

export function OrderTicketCard({
  ticket,
  onUpdateItemStatus,
  onMarkTicketReady,
  onVoidTicket,
}: OrderTicketCardProps) {
  // Elapsed time in minutes/seconds
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  useEffect(() => {
    const calculateElapsed = () => {
      const diff = Math.floor((Date.now() - ticket.placedAt.getTime()) / 1000);
      setElapsedSeconds(diff >= 0 ? diff : 0);
    };

    calculateElapsed();
    const interval = setInterval(calculateElapsed, 1000);
    return () => clearInterval(interval);
  }, [ticket.placedAt]);

  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const timeFormatted = `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;

  // Timer alert colors
  const timerBadgeColor =
    minutes < 8
      ? "bg-slate-100 text-slate-700"
      : minutes < 15
      ? "bg-amber-100 text-amber-800 border-amber-300 animate-pulse"
      : "bg-rose-100 text-rose-800 border-rose-300 font-extrabold animate-bounce";

  const allReady = ticket.items.every((it) => it.status === "READY");
  const isCooking = ticket.items.some((it) => it.status === "COOKING") && !allReady;

  return (
    <div
      className={`rounded-3xl border-2 shadow-lg transition-all flex flex-col justify-between overflow-hidden bg-white ${
        allReady
          ? "border-emerald-500 ring-2 ring-emerald-500/20"
          : isCooking
          ? "border-amber-400"
          : "border-slate-200"
      }`}
    >
      {/* Ticket Header */}
      <div
        className={`p-4 border-b flex items-center justify-between ${
          allReady
            ? "bg-emerald-50/80 border-emerald-100"
            : isCooking
            ? "bg-amber-50/70 border-amber-100"
            : "bg-slate-50 border-slate-100"
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="font-mono text-base font-black px-2.5 py-1 rounded-xl bg-slate-900 text-white shadow-xs">
            {ticket.orderToken}
          </span>
          <span className="text-xs font-extrabold px-2.5 py-1 rounded-xl bg-orange-500 text-white shadow-xs">
            Table {ticket.tableNumber}
          </span>
        </div>

        {/* Timer */}
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-mono font-bold ${timerBadgeColor}`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{timeFormatted}</span>
        </div>
      </div>

      {/* Items List */}
      <div className="p-4 flex-1 space-y-2.5 divide-y divide-slate-100">
        {ticket.items.map((item) => (
          <div key={item.id} className="pt-2.5 first:pt-0 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 flex-1">
              <span className="font-mono font-black text-sm bg-slate-100 text-slate-800 px-2 py-0.5 rounded-lg shrink-0">
                {item.quantity}x
              </span>
              <div>
                <h4
                  className={`font-bold text-sm leading-tight ${
                    item.status === "READY"
                      ? "line-through text-slate-400"
                      : "text-slate-900"
                  }`}
                >
                  {item.name}
                </h4>
                {item.notes && (
                  <p className="text-[11px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md mt-1 inline-block">
                    Note: {item.notes}
                  </p>
                )}
              </div>
            </div>

            {/* Individual Item Status Button */}
            <div className="shrink-0">
              {item.status === "NEW" && (
                <button
                  onClick={() => onUpdateItemStatus(ticket.id, item.id, "COOKING")}
                  className="px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-800 transition-colors flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-slate-700" />
                  Cook
                </button>
              )}
              {item.status === "COOKING" && (
                <button
                  onClick={() => {
                    soundPlayer.playChime();
                    onUpdateItemStatus(ticket.id, item.id, "READY");
                  }}
                  className="px-2.5 py-1 text-xs font-extrabold rounded-lg bg-amber-500 hover:bg-emerald-600 text-white transition-colors flex items-center gap-1 shadow-sm"
                >
                  <Flame className="w-3 h-3" />
                  Done
                </button>
              )}
              {item.status === "READY" && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Ready
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Ticket Footer Actions */}
      <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
        <button
          onClick={() => onVoidTicket(ticket.id)}
          className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition-colors"
          title="Void / Cancel Order"
        >
          <XCircle className="w-4 h-4" />
        </button>

        {allReady ? (
          <button
            onClick={() => onMarkTicketReady(ticket.id)}
            className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 active:scale-98 transition-all"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Notify Waiter (Ready to Serve)</span>
          </button>
        ) : (
          <button
            onClick={() => {
              soundPlayer.playChime();
              onMarkTicketReady(ticket.id);
            }}
            className="flex-1 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 active:scale-98 transition-all"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Mark All Items Ready</span>
          </button>
        )}
      </div>
    </div>
  );
}
