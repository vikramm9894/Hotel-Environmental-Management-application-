"use client";

import React, { useState } from "react";
import { X, Bell, Droplets, Utensils, Receipt, CheckCircle2 } from "lucide-react";
import { useRestaurantStore } from "@/store/useRestaurantStore";

interface CallWaiterModalProps {
  isOpen: boolean;
  onClose: () => void;
  tableNumber: number;
}

export function CallWaiterModal({ isOpen, onClose, tableNumber }: CallWaiterModalProps) {
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleRequest = (label: string, type: "WATER" | "WAITER" | "BILL" | "CUTLERY") => {
    // Dispatch to shared restaurant store
    useRestaurantStore.getState().createServiceAlert(tableNumber, type);
    setSentMessage(label);
    setTimeout(() => {
      setSentMessage(null);
      onClose();
    }, 1500);
  };

  const options: { id: "water" | "waiter" | "cutlery" | "bill"; type: "WATER" | "WAITER" | "BILL" | "CUTLERY"; label: string; icon: typeof Droplets; color: string }[] = [
    { id: "water", type: "WATER", label: "Request Fresh Water", icon: Droplets, color: "text-blue-500 bg-blue-50" },
    { id: "waiter", type: "WAITER", label: "Call Waiter to Table", icon: Bell, color: "text-amber-500 bg-amber-50" },
    { id: "cutlery", type: "CUTLERY", label: "Get Cutlery / Napkins", icon: Utensils, color: "text-emerald-500 bg-emerald-50" },
    { id: "bill", type: "BILL", label: "Request Final Bill", icon: Receipt, color: "text-purple-500 bg-purple-50" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl text-center space-y-4">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {sentMessage ? (
          <div className="py-6 space-y-3 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="font-extrabold text-slate-900 text-lg">Request Sent!</h3>
            <p className="text-slate-500 text-xs">
              Floor staff has been notified for Table {tableNumber}. Someone will assist you shortly.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <h3 className="font-extrabold text-slate-900 text-lg">Need Assistance?</h3>
              <p className="text-slate-500 text-xs">Table {tableNumber} • Select what you need:</p>
            </div>

            <div className="space-y-2.5 pt-2">
              {options.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    onClick={() => handleRequest(opt.label, opt.type)}
                    className="w-full p-3.5 rounded-2xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 flex items-center gap-3.5 transition-all active:scale-98 text-left group"
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${opt.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-slate-800 text-sm group-hover:text-slate-950">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
