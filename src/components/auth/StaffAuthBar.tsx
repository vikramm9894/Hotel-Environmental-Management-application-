"use client";

import React, { useState } from "react";
import { ShieldCheck, KeyRound, LogOut } from "lucide-react";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { StaffPinModal } from "./StaffPinModal";

interface StaffAuthBarProps {
  variant?: "dark" | "light";
}

export function StaffAuthBar({ variant = "dark" }: StaffAuthBarProps) {
  const { staffSession, logoutStaff } = useRestaurantStore();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const isDark = variant === "dark";

  return (
    <>
      <div
        className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
          isDark
            ? "bg-slate-900 border-slate-800 text-slate-200"
            : "bg-slate-100 border-slate-200 text-slate-700"
        }`}
      >
        <ShieldCheck
          className={`w-3.5 h-3.5 shrink-0 ${
            staffSession ? "text-emerald-500" : "text-amber-500"
          }`}
        />
        <span className="hidden md:inline truncate max-w-[140px]">
          {staffSession ? `${staffSession.name} (${staffSession.role})` : "Dev Terminal"}
        </span>

        <button
          onClick={() => setIsModalOpen(true)}
          className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1 transition-colors ${
            isDark
              ? "bg-slate-800 hover:bg-slate-700 text-orange-400"
              : "bg-white hover:bg-slate-50 text-indigo-600 border border-slate-200"
          }`}
          title="Switch Staff Role via 4-Digit PIN"
        >
          <KeyRound className="w-3 h-3" />
          <span>{staffSession ? "Switch" : "PIN Login"}</span>
        </button>

        {staffSession && (
          <button
            onClick={logoutStaff}
            className={`p-1 rounded-lg transition-colors ${
              isDark
                ? "text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                : "text-slate-400 hover:text-rose-600 hover:bg-white"
            }`}
            title="Lock Terminal"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <StaffPinModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
}
