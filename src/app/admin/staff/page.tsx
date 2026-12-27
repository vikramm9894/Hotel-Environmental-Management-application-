"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Users, UserPlus, CheckCircle2, XCircle } from "lucide-react";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";

interface StaffRow {
  id: string;
  name: string;
  role: "ADMIN" | "CASHIER" | "WAITER" | "KITCHEN";
  isActive: boolean;
}

export default function AdminStaffPage() {
  const [staffList, setStaffList] = useState<StaffRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [name, setName] = useState("");
  const [role, setRole] = useState<StaffRow["role"]>("WAITER");
  const [pin, setPin] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadStaff = async () => {
    try {
      const res = await fetch("/api/staff", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data?.staff)) {
        setStaffList(data.staff);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadStaff();
  }, []);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!/^\d{4}$/.test(pin)) {
      setFeedback({ type: "err", text: "PIN must be exactly 4 numeric digits." });
      return;
    }

    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, role, pin }),
    });
    const data = await res.json();

    if (!res.ok) {
      setFeedback({ type: "err", text: data?.error || "Could not add staff member." });
      return;
    }

    setName("");
    setPin("");
    setFeedback({ type: "ok", text: `Added ${data.staff.name} (${data.staff.role})!` });
    void loadStaff();
  };

  const handleToggleActive = async (member: StaffRow) => {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: member.id, isActive: !member.isActive }),
    });
    if (res.ok) {
      setStaffList((prev) =>
        prev.map((s) => (s.id === member.id ? { ...s, isActive: !s.isActive } : s))
      );
    }
  };

  const roleBadgeColor: Record<StaffRow["role"], string> = {
    ADMIN: "bg-purple-500/20 text-purple-300 border-purple-500/30",
    CASHIER: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    WAITER: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    KITCHEN: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      <header className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/dashboard"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white">Staff & Role Access</h1>
              <p className="text-xs text-slate-400">
                Add Cashiers, Waiters & Chefs with 4-digit bcrypt-hashed PINs
              </p>
            </div>
          </div>
        </div>
        <StaffAuthBar variant="dark" />
      </header>

      <main className="max-w-4xl mx-auto w-full p-6 space-y-6 flex-1">
        {/* Add Staff Form */}
        <section className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-emerald-400" />
            Add New Staff Member
          </h2>

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-bold border ${
                feedback.type === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              required
              placeholder="Staff Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRow["role"])}
              className="px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold"
            >
              <option value="CASHIER">CASHIER (Can Settle Bills)</option>
              <option value="WAITER">WAITER (Floor & Serve)</option>
              <option value="KITCHEN">KITCHEN (KDS Chef)</option>
              <option value="ADMIN">ADMIN (Full Access)</option>
            </select>
            <input
              required
              maxLength={4}
              pattern="\d{4}"
              placeholder="4-Digit PIN"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              className="px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono text-center tracking-widest"
            />
            <button
              type="submit"
              className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl"
            >
              + Add Staff
            </button>
          </form>
        </section>

        {/* Staff Directory */}
        <section className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 space-y-4">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300">
            Active & Inactive Staff ({staffList.length})
          </h2>

          {isLoading ? (
            <p className="text-xs text-slate-400">Loading staff roster...</p>
          ) : (
            <div className="divide-y divide-slate-700/50">
              {staffList.map((member) => (
                <div
                  key={member.id}
                  className="py-3.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-sm text-white">{member.name}</span>
                    <span
                      className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                        roleBadgeColor[member.role]
                      }`}
                    >
                      {member.role}
                    </span>
                  </div>

                  <button
                    onClick={() => handleToggleActive(member)}
                    className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 transition-colors ${
                      member.isActive
                        ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 hover:bg-rose-500/10 hover:text-rose-300"
                        : "bg-slate-900 text-slate-400 border border-slate-700 hover:text-emerald-300"
                    }`}
                  >
                    {member.isActive ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Disabled</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
