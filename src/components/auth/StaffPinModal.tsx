"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, X } from "lucide-react";
import { useRestaurantStore } from "@/store/useRestaurantStore";

interface StaffPinModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function StaffPinModal({ isOpen, onClose }: StaffPinModalProps) {
  const router = useRouter();
  const loginStaff = useRestaurantStore((s) => s.loginStaff);
  const setStaffSession = useRestaurantStore((s) => s.setStaffSession);
  const [pin, setPin] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isChecking, setIsChecking] = useState(false);

  if (!isOpen) return null;

  const handleDigit = (digit: string) => {
    if (isChecking) return;
    if (pin.length < 4) {
      const nextPin = pin + digit;
      setPin(nextPin);
      setErrorMsg("");

      // Auto-validate when 4 digits are entered
      if (nextPin.length === 4) {
        void validatePin(nextPin);
      }
    }
  };

  const handleDelete = () => {
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg("");
  };

  const routeByRole = (role: "ADMIN" | "CASHIER" | "WAITER" | "KITCHEN") => {
    if (role === "ADMIN") router.push("/admin/dashboard");
    else if (role === "CASHIER") router.push("/admin/dashboard");
    else if (role === "WAITER") router.push("/waiter");
    else if (role === "KITCHEN") router.push("/kitchen");
  };

  const validatePin = async (inputPin: string) => {
    setIsChecking(true);
    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: inputPin }),
      });
      const data = await res.json();

      if (res.ok && data?.valid && data?.staff) {
        setStaffSession(data.staff);
        setPin("");
        onClose();
        routeByRole(data.staff.role);
        return;
      }

      if (res.status === 401) {
        setErrorMsg("Invalid staff PIN. Please try again.");
        setPin("");
        return;
      }
    } catch {
      // Offline fallback to local PIN directory
    } finally {
      setIsChecking(false);
    }

    const localSession = loginStaff(inputPin);
    if (!localSession) {
      setErrorMsg("Invalid staff PIN. Please try again.");
      setPin("");
      return;
    }

    setPin("");
    onClose();
    routeByRole(localSession.role);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="relative w-full max-w-xs bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4 text-white">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-orange-500/10 text-orange-400 flex items-center justify-center mx-auto">
          <KeyRound className="w-6 h-6" />
        </div>

        <div>
          <h3 className="font-extrabold text-lg text-white">Staff Terminal Login</h3>
          <p className="text-xs text-slate-400 mt-0.5">Enter 4-digit staff PIN to unlock</p>
        </div>

        {/* PIN Display Dots */}
        <div className="flex justify-center gap-3 py-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-all ${
                idx < pin.length
                  ? "bg-orange-500 border-orange-500 scale-110 shadow-sm shadow-orange-500/50"
                  : "border-slate-700 bg-slate-800"
              }`}
            />
          ))}
        </div>

        {errorMsg && (
          <p className="text-[11px] text-rose-400 font-semibold animate-shake leading-snug">
            {errorMsg}
          </p>
        )}

        {/* Number Pad Grid */}
        <div className="grid grid-cols-3 gap-2.5 pt-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"].map((btn) => {
            if (btn === "C") {
              return (
                <button
                  key={btn}
                  onClick={() => setPin("")}
                  className="h-12 rounded-2xl bg-slate-800/60 hover:bg-slate-800 text-slate-400 font-bold text-xs active:scale-95 transition-all"
                >
                  Clear
                </button>
              );
            }
            if (btn === "⌫") {
              return (
                <button
                  key={btn}
                  onClick={handleDelete}
                  className="h-12 rounded-2xl bg-slate-800/60 hover:bg-slate-800 text-slate-400 font-bold text-sm active:scale-95 transition-all flex items-center justify-center"
                >
                  ⌫
                </button>
              );
            }
            return (
              <button
                key={btn}
                onClick={() => handleDigit(btn)}
                className="h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-extrabold text-lg active:scale-95 transition-all shadow-sm"
              >
                {btn}
              </button>
            );
          })}
        </div>

        {/* Quick Demo Credentials Footer (Hidden in Production Builds) */}
        {process.env.NODE_ENV !== "production" && (
          <div className="pt-3 border-t border-slate-800/80 text-[10px] text-slate-400 space-y-1 text-left bg-slate-950/60 p-3 rounded-2xl">
            <p className="font-bold text-slate-300">Staff PINs (Dev Mode):</p>
            <div className="grid grid-cols-2 gap-1">
              <span>👑 Admin: <strong className="text-purple-400">1234</strong></span>
              <span>💳 Cashier: <strong className="text-amber-400">2468</strong></span>
              <span>🛎️ Waiter: <strong className="text-blue-400">5678</strong></span>
              <span>🍳 Kitchen: <strong className="text-emerald-400">9012</strong></span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
