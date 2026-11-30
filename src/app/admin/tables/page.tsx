"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Printer, 
  ArrowLeft, 
  QrCode, 
  Wifi, 
  Sliders, 
  CheckCircle2, 
  Sparkles, 
  ExternalLink,
  UtensilsCrossed,
  Info
} from "lucide-react";
import { MOCK_TABLES } from "@/lib/mockData";

export default function AdminTablesPage() {
  const [originUrl, setOriginUrl] = useState("http://localhost:3000");
  const [wifiSsid, setWifiSsid] = useState("HEMA_GUEST");
  const [wifiPass, setWifiPass] = useState("welcomehema");
  const [restaurantName, setRestaurantName] = useState("HEMA Smart Dining");
  const [restaurantTagline, setRestaurantTagline] = useState("Scan • Order • Relish");
  const [selectedTableFilter, setSelectedTableFilter] = useState<number | "ALL">("ALL");
  const [standeeSize, setStandeeSize] = useState<"A6" | "A5" | "STICKER">("A6");

  // Automatically detect hostname/port on client mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginUrl(window.location.origin);
    }
  }, []);

  const tablesToPrint = selectedTableFilter === "ALL" 
    ? MOCK_TABLES 
    : MOCK_TABLES.filter(t => t.tableNumber === selectedTableFilter);

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* =========================================================================
          SCREEN-ONLY CONTROL BAR & HEADER (Hidden on print)
          ========================================================================= */}
      <header className="print:hidden border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/dashboard"
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors"
              title="Back to Admin Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-purple-500/10 text-purple-400 rounded-md border border-purple-500/20">
                  <QrCode className="w-4 h-4" />
                </span>
                <h1 className="text-lg font-black tracking-wide text-white">Table Standee QR Generator</h1>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
                  Print Ready (A6 / Acrylic)
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Generate and print high-resolution QR standees for tabletop acrylic holders.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={handlePrint}
              className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-purple-900/30 transition-all active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>Print Standees (Ctrl + P)</span>
            </button>
          </div>
        </div>
      </header>

      {/* =========================================================================
          SCREEN-ONLY CONFIGURATION PANEL (Hidden on print)
          ========================================================================= */}
      <section className="print:hidden max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center gap-2 text-slate-300 text-sm font-bold mb-4 pb-2 border-b border-slate-800">
            <Sliders className="w-4 h-4 text-purple-400" />
            <span>Standee Customization & Local Network Setup</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* Host Base URL */}
            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Base URL (Mobile Access IP):
              </label>
              <input
                type="text"
                value={originUrl}
                onChange={(e) => setOriginUrl(e.target.value)}
                placeholder="e.g. http://192.168.1.15:3000"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-purple-500"
              />
              <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
                <Info className="w-3 h-3 text-amber-400 shrink-0" />
                Use your Wi-Fi LAN IP so phones on the same network can open it!
              </p>
            </div>

            {/* Restaurant Name & Tagline */}
            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Restaurant Title & Tagline:
              </label>
              <input
                type="text"
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white mb-1.5 focus:outline-none focus:border-purple-500"
              />
              <input
                type="text"
                value={restaurantTagline}
                onChange={(e) => setRestaurantTagline(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1 text-slate-300 focus:outline-none focus:border-purple-500 text-[11px]"
              />
            </div>

            {/* Wi-Fi Credentials */}
            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Guest Wi-Fi Details:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  placeholder="SSID"
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-purple-500 font-mono"
                />
                <input
                  type="text"
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  placeholder="Password"
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                Printed on the standee for convenience.
              </p>
            </div>

            {/* Table Filter & Size */}
            <div>
              <label className="block text-slate-400 font-semibold mb-1">
                Select Tables to Print:
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedTableFilter}
                  onChange={(e) => setSelectedTableFilter(e.target.value === "ALL" ? "ALL" : Number(e.target.value))}
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-bold focus:outline-none focus:border-purple-500"
                >
                  <option value="ALL">All Tables (1-10)</option>
                  {MOCK_TABLES.map(t => (
                    <option key={t.id} value={t.tableNumber}>
                      Table {t.tableNumber}
                    </option>
                  ))}
                </select>

                <select
                  value={standeeSize}
                  onChange={(e) => setStandeeSize(e.target.value as any)}
                  className="w-1/2 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-bold focus:outline-none focus:border-purple-500"
                >
                  <option value="A6">A6 Standee</option>
                  <option value="A5">A5 Large</option>
                  <option value="STICKER">Sticker Card</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          PRINTABLE STANDEE CARDS
          Screen: responsive grid of cards
          Print: crisp high-contrast cards, page break per card or 2 per page
          ========================================================================= */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 print:p-0 print:m-0 print:max-w-none">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 print:block">
          {tablesToPrint.map((table) => {
            const tableUrl = `${originUrl}/table/${table.token}`;
            const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=10&data=${encodeURIComponent(
              tableUrl
            )}`;

            return (
              <div
                key={table.id}
                className="standee-card bg-white text-slate-900 rounded-3xl p-6 sm:p-7 shadow-2xl border-4 border-slate-900 flex flex-col justify-between items-center text-center relative overflow-hidden transition-all hover:scale-[1.01] print:border-2 print:border-black print:rounded-2xl print:shadow-none print:break-after-page print:mb-0 print:h-[95vh] print:max-h-[148mm] print:w-[105mm] print:mx-auto print:p-6"
                style={{
                  minHeight: standeeSize === "A6" ? "480px" : standeeSize === "A5" ? "620px" : "380px"
                }}
              >
                {/* Top Accent Strip */}
                <div className="w-full bg-slate-950 text-amber-400 py-1.5 px-3 rounded-xl mb-4 flex items-center justify-between text-xs font-black tracking-wider uppercase">
                  <span>★ Contactless Dining</span>
                  <span>Instant Service ★</span>
                </div>

                {/* Restaurant Brand Header */}
                <div className="mb-3">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 font-black text-xl mb-1 shadow-md">
                    <UtensilsCrossed className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-black text-slate-950 tracking-tight leading-tight">
                    {restaurantName}
                  </h2>
                  <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">
                    {restaurantTagline}
                  </p>
                </div>

                {/* Table Number Pill */}
                <div className="inline-block bg-slate-950 text-white px-6 py-2 rounded-2xl mb-4 shadow-lg border-2 border-amber-400">
                  <span className="text-xs uppercase font-extrabold tracking-widest text-amber-300 block">
                    Your Table
                  </span>
                  <span className="text-3xl font-black tracking-tight leading-none">
                    TABLE {table.tableNumber < 10 ? `0${table.tableNumber}` : table.tableNumber}
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">
                    Seating: {table.capacity} Guests
                  </span>
                </div>

                {/* High-Resolution QR Code */}
                <div className="p-3 bg-white border-2 border-slate-900 rounded-2xl shadow-inner mb-3 relative group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrImageUrl}
                    alt={`QR Code for Table ${table.tableNumber}`}
                    className="w-44 h-44 object-contain mx-auto"
                    loading="lazy"
                  />
                  <div className="text-[9px] font-mono text-slate-400 mt-1 truncate max-w-[180px]">
                    {tableUrl}
                  </div>
                </div>

                {/* 3 Step Instruction Guide */}
                <div className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 mb-3 text-left">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5 text-center">
                    How it works in 3 easy steps
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="flex flex-col items-center">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center mb-1">
                        1
                      </span>
                      <span className="text-[10px] font-bold text-slate-800 leading-tight">
                        Scan with Camera
                      </span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center mb-1">
                        2
                      </span>
                      <span className="text-[10px] font-bold text-slate-800 leading-tight">
                        Order & Customize
                      </span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-black flex items-center justify-center mb-1">
                        3
                      </span>
                      <span className="text-[10px] font-bold text-slate-800 leading-tight">
                        Live Kitchen Sync
                      </span>
                    </div>
                  </div>
                </div>

                {/* Wi-Fi & Staff Footer */}
                <div className="w-full border-t border-slate-200 pt-2 flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                  <div className="flex items-center gap-1.5 text-left">
                    <Wifi className="w-4 h-4 text-slate-800" />
                    <div>
                      <div className="leading-tight text-[10px]">Wi-Fi: <strong className="text-slate-900">{wifiSsid}</strong></div>
                      <div className="leading-tight text-[9px] text-slate-500">Pass: <span className="font-mono">{wifiPass}</span></div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] text-slate-500 block">Need a waiter?</span>
                    <span className="text-[10px] font-bold text-amber-700">Tap &apos;Call Service&apos;</span>
                  </div>
                </div>

                {/* Screen-Only Direct Link Button */}
                <div className="print:hidden mt-3 w-full">
                  <Link
                    href={`/table/${table.token}`}
                    target="_blank"
                    className="w-full py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors border border-slate-300"
                  >
                    <span>Test Table {table.tableNumber} Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Embedded Print Styling */}
      <style jsx global>{`
        @media print {
          body {
            background-color: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          nav, header, footer, button, .print\\:hidden {
            display: none !important;
          }
          .standee-card {
            page-break-after: always;
            break-after: page;
            box-shadow: none !important;
            border: 2px solid #000000 !important;
            margin: 0 auto !important;
          }
        }
      `}</style>
    </div>
  );
}
