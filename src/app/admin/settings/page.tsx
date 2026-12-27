"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Settings, Save, CheckCircle2, Wifi, Building2, Wallet } from "lucide-react";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";

export default function AdminSettingsPage() {
  const [name, setName] = useState("Spice Garden Bistro");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [serviceChargePercent, setServiceChargePercent] = useState("5");
  const [upiId, setUpiId] = useState("hema.bistro@icici");
  const [wifiSsid, setWifiSsid] = useState("HEMA_GUEST");
  const [wifiPassword, setWifiPassword] = useState("welcomehema");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data?.settings) {
          setName(data.settings.name || "");
          setAddress(data.settings.address || "");
          setPhone(data.settings.phone || "");
          setGstin(data.settings.gstin || "");
          setServiceChargePercent(String(data.settings.serviceChargePercent ?? 5));
          setUpiId(data.settings.upiId || "hema.bistro@icici");
          setWifiSsid(data.settings.wifiSsid || "HEMA_GUEST");
          setWifiPassword(data.settings.wifiPassword || "welcomehema");
        }
      } catch {
        setStatusMsg({ type: "err", text: "Could not load restaurant settings." });
      } finally {
        setIsLoading(false);
      }
    };
    void loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address,
          phone,
          gstin,
          serviceChargePercent: Number(serviceChargePercent) || 0,
          upiId,
          wifiSsid,
          wifiPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data?.error || "Failed to save settings." });
      } else {
        setStatusMsg({ type: "ok", text: "Restaurant settings saved successfully!" });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Network error while saving settings." });
    } finally {
      setIsSaving(false);
    }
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
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white">Restaurant Settings</h1>
              <p className="text-xs text-slate-400">
                Branding, GSTIN, Cashier UPI ID & Guest Wi-Fi Details
              </p>
            </div>
          </div>
        </div>

        <StaffAuthBar variant="dark" />
      </header>

      <main className="max-w-3xl mx-auto w-full p-6 flex-1">
        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading settings...</div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {statusMsg && (
              <div
                className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
                  statusMsg.type === "ok"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                }`}
              >
                {statusMsg.type === "ok" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* Branding & GSTIN */}
            <section className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-purple-400" />
                Business Profile & Tax Identity
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-300">Restaurant Name *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-300">Full Address</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">GSTIN Number</label>
                  <input
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="07AAAAA0000A1Z5"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Phone Number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white"
                  />
                </div>
              </div>
            </section>

            {/* Billing & UPI */}
            <section className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-400" />
                Billing & Cashier Slip Defaults
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Restaurant Static UPI ID</label>
                  <input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="merchant@okicici"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Voluntary Service Charge (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    value={serviceChargePercent}
                    onChange={(e) => setServiceChargePercent(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
              </div>
            </section>

            {/* Guest Wi-Fi */}
            <section className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-6 space-y-4">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <Wifi className="w-4 h-4 text-amber-400" />
                Guest Wi-Fi (Printed on QR Standees)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Wi-Fi Network Name (SSID)</label>
                  <input
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Wi-Fi Password</label>
                  <input
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
              </div>
            </section>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 text-white font-black text-sm rounded-2xl shadow-lg flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? "Saving Settings..." : "Save Restaurant Settings"}</span>
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
