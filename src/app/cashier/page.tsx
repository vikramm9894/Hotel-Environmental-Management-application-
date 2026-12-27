"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  QrCode,
  CreditCard,
  Printer,
  Receipt,
  CheckCircle2,
  Percent,
  Split,
  Lock,
  Plus,
  Trash2,
  Sparkles,
} from "lucide-react";
import { MOCK_RESTAURANT } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { computeTableBill, BillLineItem, getOrdersForTable } from "@/lib/billing";
import { useRestaurantStore, SplitPaymentLeg } from "@/store/useRestaurantStore";
import { StaffAuthBar } from "@/components/auth/StaffAuthBar";
import { StaffPinModal } from "@/components/auth/StaffPinModal";
import { ThermalReceiptPrint } from "@/components/receipt/ThermalReceiptPrint";

interface CompletedReceipt {
  invoiceNumber: string;
  tableNumber: number;
  items: BillLineItem[];
  subtotalPaise: number;
  discountPaise: number;
  discountReason?: string;
  cgstPaise: number;
  sgstPaise: number;
  serviceChargePaise: number;
  roundOffPaise: number;
  totalAmountPaise: number;
  payments: SplitPaymentLeg[];
  cashierName: string;
  dateTimeLabel: string;
}

export default function CashierCounterPage() {
  const {
    tables,
    orders,
    staffSession,
    settleBill,
    initBroadcastSync,
  } = useRestaurantStore();

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const canOperate = staffSession?.role === "CASHIER" || staffSession?.role === "ADMIN";

  const [selectedTableNum, setSelectedTableNum] = useState<number | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);

  // Billing Adjustments
  const [applyServiceCharge, setApplyServiceCharge] = useState(false);
  const [discountType, setDiscountType] = useState<"NONE" | "PERCENT" | "FLAT">("NONE");
  const [discountValue, setDiscountValue] = useState("");
  const [discountReason, setDiscountReason] = useState("");

  // Payment Controls
  const [paymentMode, setPaymentMode] = useState<"SINGLE" | "SPLIT">("SINGLE");
  const [singleMethod, setSingleMethod] = useState<"CASH" | "UPI_QR" | "CARD">("CASH");
  const [splitLegs, setSplitLegs] = useState<Array<{ id: string; method: "CASH" | "UPI_QR" | "CARD"; rupees: string }>>([
    { id: "leg-1", method: "CASH", rupees: "" },
    { id: "leg-2", method: "UPI_QR", rupees: "" },
  ]);

  // Print & Receipt Preview
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("80mm");
  const [generatedInvoiceNo, setGeneratedInvoiceNo] = useState<string | null>(null);
  const [lastSettled, setLastSettled] = useState<CompletedReceipt | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sort tables: BILL_REQUESTED first, then READY, then DINING, then FREE
  const activeTables = [...tables]
    .filter((t) => t.status !== "FREE" || getOrdersForTable(orders, t.tableNumber).length > 0)
    .sort((a, b) => {
      const rank = { BILL_REQUESTED: 0, READY: 1, DINING: 2, FREE: 3 };
      return rank[a.status] - rank[b.status] || a.tableNumber - b.tableNumber;
    });

  // Auto-select first active table on initial load
  useEffect(() => {
    if (selectedTableNum === null && activeTables.length > 0) {
      setSelectedTableNum(activeTables[0].tableNumber);
    }
  }, [activeTables, selectedTableNum]);

  // Compute raw subtotal before discount
  const baseBill =
    selectedTableNum !== null
      ? computeTableBill(orders, selectedTableNum, false, MOCK_RESTAURANT.serviceChargePercent, 0)
      : null;

  const numericDiscountInput = parseFloat(discountValue) || 0;
  const computedDiscountPaise =
    !baseBill || discountType === "NONE" || numericDiscountInput <= 0
      ? 0
      : discountType === "PERCENT"
      ? Math.round((baseBill.subtotalPaise * Math.min(100, numericDiscountInput)) / 100)
      : Math.round(numericDiscountInput * 100);

  const liveBill =
    selectedTableNum !== null
      ? computeTableBill(
          orders,
          selectedTableNum,
          applyServiceCharge,
          MOCK_RESTAURANT.serviceChargePercent,
          computedDiscountPaise
        )
      : null;

  // Split payment validation
  const parsedSplitLegs: SplitPaymentLeg[] = splitLegs
    .map((l) => ({
      method: l.method,
      amountPaise: Math.round((parseFloat(l.rupees) || 0) * 100),
    }))
    .filter((l) => l.amountPaise > 0);

  const splitSumPaise = parsedSplitLegs.reduce((sum, l) => sum + l.amountPaise, 0);
  const splitRemainingPaise = (liveBill?.totalAmountPaise ?? 0) - splitSumPaise;

  const resetFormForTable = (tableNumber: number) => {
    setSelectedTableNum(tableNumber);
    setApplyServiceCharge(false);
    setDiscountType("NONE");
    setDiscountValue("");
    setDiscountReason("");
    setPaymentMode("SINGLE");
    setSplitLegs([
      { id: "leg-1", method: "CASH", rupees: "" },
      { id: "leg-2", method: "UPI_QR", rupees: "" },
    ]);
    setGeneratedInvoiceNo(null);
    setErrorMsg(null);
  };

  const handleGenerateBillNo = async () => {
    if (!selectedTableNum || !liveBill || liveBill.items.length === 0) return;
    setErrorMsg(null);
    try {
      const res = await fetch("/api/bills/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber: selectedTableNum,
          applyServiceCharge,
          discountPaise: liveBill.discountPaise,
          discountReason: discountReason.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.bill?.invoice_number) {
        setGeneratedInvoiceNo(data.bill.invoice_number);
        setToastMsg(`Generated invoice ${data.bill.invoice_number}`);
        setTimeout(() => setToastMsg(null), 3000);
      } else if (data?.invoiceNumber) {
        setGeneratedInvoiceNo(data.invoiceNumber);
      }
    } catch {
      setErrorMsg("Unable to generate invoice number right now.");
    }
  };

  const handleSettle = () => {
    if (!canOperate) {
      setIsPinModalOpen(true);
      return;
    }
    if (!selectedTableNum || !liveBill || liveBill.items.length === 0) return;

    if (liveBill.discountPaise > 0 && !discountReason.trim()) {
      setErrorMsg("Please enter a discount reason for audit logs.");
      return;
    }

    if (paymentMode === "SPLIT") {
      if (parsedSplitLegs.length === 0 || splitRemainingPaise !== 0) {
        setErrorMsg(`Split amounts must exactly match ${formatRupee(liveBill.totalAmountPaise)}.`);
        return;
      }
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    const legsToRecord: SplitPaymentLeg[] =
      paymentMode === "SPLIT"
        ? parsedSplitLegs
        : [{ method: singleMethod, amountPaise: liveBill.totalAmountPaise }];

    const primaryMethod = legsToRecord[0].method;

    const invoiceId = settleBill(
      selectedTableNum,
      primaryMethod,
      liveBill.totalAmountPaise,
      liveBill.itemsCount,
      {
        subtotalPaise: liveBill.subtotalPaise,
        taxPaise: liveBill.gstPaise,
        serviceChargePaise: liveBill.serviceChargePaise,
        discountPaise: liveBill.discountPaise,
        discountReason: discountReason.trim() || undefined,
        roundOffPaise: liveBill.roundOffPaise,
        payments: paymentMode === "SPLIT" ? legsToRecord : undefined,
      }
    );

    const finalReceipt: CompletedReceipt = {
      invoiceNumber: generatedInvoiceNo || invoiceId,
      tableNumber: selectedTableNum,
      items: liveBill.items,
      subtotalPaise: liveBill.subtotalPaise,
      discountPaise: liveBill.discountPaise,
      discountReason: discountReason.trim() || undefined,
      cgstPaise: liveBill.cgstPaise,
      sgstPaise: liveBill.sgstPaise,
      serviceChargePaise: liveBill.serviceChargePaise,
      roundOffPaise: liveBill.roundOffPaise,
      totalAmountPaise: liveBill.totalAmountPaise,
      payments: legsToRecord,
      cashierName: staffSession?.name || "Cashier",
      dateTimeLabel: new Date().toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setLastSettled(finalReceipt);
    setGeneratedInvoiceNo(null);
    setDiscountType("NONE");
    setDiscountValue("");
    setDiscountReason("");
    setIsSubmitting(false);
    setToastMsg(`Table ${selectedTableNum} settled (${finalReceipt.invoiceNumber})!`);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const nowLabel = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar (Hidden when printing) */}
      <header className="print:hidden bg-slate-900 border-b border-slate-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white leading-tight">
                Cashier Billing Counter
              </h1>
              <p className="text-xs text-slate-400">
                Discounts • Mixed Split Payment • 58mm/80mm GST Thermal Print
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <StaffAuthBar variant="dark" />
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px] font-bold">
            {(["58mm", "80mm"] as const).map((w) => (
              <button
                key={w}
                onClick={() => setPaperWidth(w)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  paperWidth === w ? "bg-amber-500 text-slate-950" : "text-slate-400"
                }`}
              >
                {w} Roll
              </button>
            ))}
          </div>
          <Link
            href="/admin/dashboard"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
          >
            Manager Dashboard
          </Link>
        </div>
      </header>

      {/* Main Split-Screen Workspace */}
      <main className="print:hidden flex-1 max-w-7xl mx-auto w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Pane: Active Tables Queue */}
        <section className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Tables Ready to Bill ({activeTables.length})
            </h2>
          </div>

          {toastMsg && (
            <div className="p-3 bg-emerald-600/20 border border-emerald-500/40 rounded-2xl text-emerald-300 text-xs font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{toastMsg}</span>
            </div>
          )}

          {activeTables.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-400">
              No active dining or bill-requested tables right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeTables.map((tbl) => {
                const tblBill = computeTableBill(orders, tbl.tableNumber, false, 5, 0);
                const isSelected = selectedTableNum === tbl.tableNumber;
                const isBillReq = tbl.status === "BILL_REQUESTED";

                return (
                  <button
                    key={tbl.id}
                    onClick={() => {
                      resetFormForTable(tbl.tableNumber);
                      setLastSettled(null);
                    }}
                    className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between ${
                      isSelected
                        ? "bg-slate-800 border-amber-400 ring-2 ring-amber-400/20"
                        : isBillReq
                        ? "bg-rose-950/40 border-rose-500/50 hover:bg-rose-950/60"
                        : "bg-slate-900 border-slate-800 hover:bg-slate-800/80"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-base text-white">
                          Table {tbl.tableNumber}
                        </span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            isBillReq
                              ? "bg-rose-500 text-white animate-pulse"
                              : tbl.status === "READY"
                              ? "bg-amber-500 text-slate-950"
                              : "bg-blue-500/20 text-blue-300"
                          }`}
                        >
                          {isBillReq ? "BILL REQ" : tbl.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {tblBill.itemsCount} items active
                      </p>
                    </div>
                    <span className="font-mono font-black text-emerald-400 text-base">
                      {formatRupee(tblBill.totalAmountPaise)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Center Pane: Settlement Controls */}
        <section className="lg:col-span-5 space-y-4">
          {!canOperate && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-200">
                <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-amber-300 block">Cashier Counter Locked</strong>
                  Sign in with a <strong>Cashier</strong> or <strong>Admin</strong> PIN to settle bills & apply discounts.
                </div>
              </div>
              <button
                onClick={() => setIsPinModalOpen(true)}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shrink-0"
              >
                Unlock PIN
              </button>
            </div>
          )}

          {lastSettled && (!liveBill || liveBill.items.length === 0) ? (
            <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-3xl p-6 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-lg font-black text-white">
                Invoice {lastSettled.invoiceNumber} Settled!
              </h3>
              <p className="text-xs text-emerald-200">
                Table {lastSettled.tableNumber} • {formatRupee(lastSettled.totalAmountPaise)} received by{" "}
                {lastSettled.cashierName}.
              </p>
              <button
                onClick={() => window.print()}
                className="px-5 py-2.5 bg-white text-slate-950 font-black text-xs rounded-xl inline-flex items-center gap-2 hover:bg-slate-100"
              >
                <Printer className="w-4 h-4" />
                <span>Print Official {paperWidth} Receipt</span>
              </button>
            </div>
          ) : liveBill && liveBill.items.length > 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-base font-black text-white">
                    Table {selectedTableNum} Checkout
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {generatedInvoiceNo || `Proforma Estimate • ${liveBill.itemsCount} items`}
                  </p>
                </div>
                <span className="text-2xl font-black text-emerald-400 font-mono">
                  {formatRupee(liveBill.totalAmountPaise)}
                </span>
              </div>

              {/* Discount Section */}
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-300 flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5 text-amber-400" />
                    Discount (Audit Logged)
                  </span>
                  <div className="flex gap-1">
                    {(["NONE", "PERCENT", "FLAT"] as const).map((dt) => (
                      <button
                        key={dt}
                        type="button"
                        onClick={() => {
                          setDiscountType(dt);
                          if (dt === "NONE") {
                            setDiscountValue("");
                            setDiscountReason("");
                          }
                        }}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          discountType === dt
                            ? "bg-amber-500 text-slate-950"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {dt === "NONE" ? "None" : dt === "PERCENT" ? "%" : "₹ Flat"}
                      </button>
                    ))}
                  </div>
                </div>

                {discountType !== "NONE" && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0"
                      placeholder={discountType === "PERCENT" ? "e.g. 10 (%)" : "e.g. 50 (₹)"}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                    <input
                      type="text"
                      placeholder="Reason * (e.g. Regular guest)"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                )}

                <label className="flex items-center justify-between pt-1 text-[11px] text-slate-400 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={applyServiceCharge}
                      onChange={(e) => setApplyServiceCharge(e.target.checked)}
                      className="rounded text-amber-500"
                    />
                    Include Voluntary 5% Service Charge
                  </span>
                  <span className="font-mono text-slate-200">
                    {formatRupee(liveBill.serviceChargePaise)}
                  </span>
                </label>
              </div>

              {/* Payment Mode: Single vs Mixed Split */}
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-2xl space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-300 flex items-center gap-1.5">
                    <Split className="w-3.5 h-3.5 text-indigo-400" />
                    Payment Mode
                  </span>
                  <div className="flex gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPaymentMode("SINGLE")}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                        paymentMode === "SINGLE" ? "bg-indigo-600 text-white" : "text-slate-400"
                      }`}
                    >
                      Single
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMode("SPLIT")}
                      className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                        paymentMode === "SPLIT" ? "bg-indigo-600 text-white" : "text-slate-400"
                      }`}
                    >
                      Split Mix
                    </button>
                  </div>
                </div>

                {paymentMode === "SINGLE" ? (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setSingleMethod("CASH")}
                      className={`py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 border ${
                        singleMethod === "CASH"
                          ? "bg-emerald-600 text-white border-emerald-500"
                          : "bg-slate-900 text-slate-300 border-slate-700"
                      }`}
                    >
                      <Banknote className="w-4 h-4" />
                      <span>Cash</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleMethod("UPI_QR")}
                      className={`py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 border ${
                        singleMethod === "UPI_QR"
                          ? "bg-purple-600 text-white border-purple-500"
                          : "bg-slate-900 text-slate-300 border-slate-700"
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span>UPI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSingleMethod("CARD")}
                      className={`py-2.5 rounded-xl font-extrabold flex items-center justify-center gap-1.5 border ${
                        singleMethod === "CARD"
                          ? "bg-blue-600 text-white border-blue-500"
                          : "bg-slate-900 text-slate-300 border-slate-700"
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Card</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {splitLegs.map((leg, idx) => (
                      <div key={leg.id} className="flex gap-2 items-center">
                        <select
                          value={leg.method}
                          onChange={(e) =>
                            setSplitLegs((prev) =>
                              prev.map((p) =>
                                p.id === leg.id
                                  ? { ...p, method: e.target.value as "CASH" | "UPI_QR" | "CARD" }
                                  : p
                              )
                            )
                          }
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 font-bold text-white"
                        >
                          <option value="CASH">Cash</option>
                          <option value="UPI_QR">UPI</option>
                          <option value="CARD">Card</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          placeholder="Amount (₹)"
                          value={leg.rupees}
                          onChange={(e) =>
                            setSplitLegs((prev) =>
                              prev.map((p) =>
                                p.id === leg.id ? { ...p, rupees: e.target.value } : p
                              )
                            )
                          }
                          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono"
                        />
                        {splitLegs.length > 2 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSplitLegs((prev) => prev.filter((p) => p.id !== leg.id))
                            }
                            className="p-2 text-slate-500 hover:text-rose-400"
                            aria-label={`Remove split row ${idx + 1}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setSplitLegs((prev) => [
                            ...prev,
                            { id: `leg-${Date.now()}`, method: "CARD", rupees: "" },
                          ])
                        }
                        className="text-[11px] text-indigo-400 font-bold inline-flex items-center gap-1 hover:underline"
                      >
                        <Plus className="w-3 h-3" />
                        Add Payment Row
                      </button>
                      <span
                        className={`text-[11px] font-mono font-bold ${
                          splitRemainingPaise === 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        Remaining: {formatRupee(splitRemainingPaise)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-bold text-rose-300">
                  {errorMsg}
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleGenerateBillNo}
                  className="py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl transition-colors"
                >
                  Generate Bill No.
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="py-2.5 bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print {paperWidth} Bill
                </button>
              </div>

              <button
                onClick={handleSettle}
                disabled={isSubmitting || (paymentMode === "SPLIT" && splitRemainingPaise !== 0)}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-sm rounded-2xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {canOperate
                    ? `Confirm Payment (${formatRupee(liveBill.totalAmountPaise)}) & Close Table`
                    : "Unlock Cashier PIN to Settle"}
                </span>
              </button>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-400">
              Select an active table on the left to view GST breakdown, apply discounts, or settle payment.
            </div>
          )}
        </section>

        {/* Right Pane: Live Thermal Receipt Preview */}
        <section className="lg:col-span-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3 text-center">
            {paperWidth} Thermal Preview
          </h2>
          {lastSettled ? (
            <ThermalReceiptPrint
              paperWidth={paperWidth}
              restaurantName={MOCK_RESTAURANT.name}
              restaurantAddress={MOCK_RESTAURANT.address}
              gstin={MOCK_RESTAURANT.gstin}
              invoiceNumber={lastSettled.invoiceNumber}
              tableNumber={lastSettled.tableNumber}
              dateTimeLabel={lastSettled.dateTimeLabel}
              items={lastSettled.items}
              subtotalPaise={lastSettled.subtotalPaise}
              discountPaise={lastSettled.discountPaise}
              discountReason={lastSettled.discountReason}
              cgstPaise={lastSettled.cgstPaise}
              sgstPaise={lastSettled.sgstPaise}
              serviceChargePaise={lastSettled.serviceChargePaise}
              roundOffPaise={lastSettled.roundOffPaise}
              totalAmountPaise={lastSettled.totalAmountPaise}
              status="PAID"
              payments={lastSettled.payments}
              cashierName={lastSettled.cashierName}
            />
          ) : liveBill && liveBill.items.length > 0 && selectedTableNum !== null ? (
            <ThermalReceiptPrint
              paperWidth={paperWidth}
              restaurantName={MOCK_RESTAURANT.name}
              restaurantAddress={MOCK_RESTAURANT.address}
              gstin={MOCK_RESTAURANT.gstin}
              upiId="hema.bistro@icici"
              invoiceNumber={generatedInvoiceNo || `EST-T${selectedTableNum}`}
              tableNumber={selectedTableNum}
              dateTimeLabel={nowLabel}
              items={liveBill.items}
              subtotalPaise={liveBill.subtotalPaise}
              discountPaise={liveBill.discountPaise}
              discountReason={discountReason.trim() || undefined}
              cgstPaise={liveBill.cgstPaise}
              sgstPaise={liveBill.sgstPaise}
              serviceChargePaise={liveBill.serviceChargePaise}
              roundOffPaise={liveBill.roundOffPaise}
              totalAmountPaise={liveBill.totalAmountPaise}
              status="UNPAID"
            />
          ) : null}
        </section>
      </main>

      {/* Print-Only Thermal Slip */}
      <div className="hidden print:block print:bg-white">
        {lastSettled ? (
          <ThermalReceiptPrint
            paperWidth={paperWidth}
            restaurantName={MOCK_RESTAURANT.name}
            restaurantAddress={MOCK_RESTAURANT.address}
            gstin={MOCK_RESTAURANT.gstin}
            invoiceNumber={lastSettled.invoiceNumber}
            tableNumber={lastSettled.tableNumber}
            dateTimeLabel={lastSettled.dateTimeLabel}
            items={lastSettled.items}
            subtotalPaise={lastSettled.subtotalPaise}
            discountPaise={lastSettled.discountPaise}
            discountReason={lastSettled.discountReason}
            cgstPaise={lastSettled.cgstPaise}
            sgstPaise={lastSettled.sgstPaise}
            serviceChargePaise={lastSettled.serviceChargePaise}
            roundOffPaise={lastSettled.roundOffPaise}
            totalAmountPaise={lastSettled.totalAmountPaise}
            status="PAID"
            payments={lastSettled.payments}
            cashierName={lastSettled.cashierName}
          />
        ) : liveBill && liveBill.items.length > 0 && selectedTableNum !== null ? (
          <ThermalReceiptPrint
            paperWidth={paperWidth}
            restaurantName={MOCK_RESTAURANT.name}
            restaurantAddress={MOCK_RESTAURANT.address}
            gstin={MOCK_RESTAURANT.gstin}
            upiId="hema.bistro@icici"
            invoiceNumber={generatedInvoiceNo || `EST-T${selectedTableNum}`}
            tableNumber={selectedTableNum}
            dateTimeLabel={nowLabel}
            items={liveBill.items}
            subtotalPaise={liveBill.subtotalPaise}
            discountPaise={liveBill.discountPaise}
            discountReason={discountReason.trim() || undefined}
            cgstPaise={liveBill.cgstPaise}
            sgstPaise={liveBill.sgstPaise}
            serviceChargePaise={liveBill.serviceChargePaise}
            roundOffPaise={liveBill.roundOffPaise}
            totalAmountPaise={liveBill.totalAmountPaise}
            status="UNPAID"
          />
        ) : null}
      </div>

      <StaffPinModal isOpen={isPinModalOpen} onClose={() => setIsPinModalOpen(false)} />

      <style jsx global>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #000000 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>
    </div>
  );
}
