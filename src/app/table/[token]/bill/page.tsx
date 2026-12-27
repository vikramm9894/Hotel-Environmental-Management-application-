"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Receipt,
  Users,
  Printer,
  Info,
  UtensilsCrossed,
  Bell,
} from "lucide-react";
import { MOCK_RESTAURANT, MOCK_TABLES } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { computeTableBill, BillLineItem } from "@/lib/billing";
import { useRestaurantStore } from "@/store/useRestaurantStore";

interface SettledReceiptView {
  invoiceNumber: string;
  items: BillLineItem[];
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  serviceChargePaise: number;
  roundOffPaise: number;
  totalAmountPaise: number;
  paymentMethod: string;
  settledTime: string;
}

export default function DigitalBillPage() {
  const params = useParams();
  const token = (params?.token as string) || "tbl-token-2";

  const { tables, orders, settledBills, createServiceAlert, initBroadcastSync } =
    useRestaurantStore();

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const table = tables.find((t) => t.token === token) || MOCK_TABLES[1];

  const [splitCount, setSplitCount] = useState<number>(1);
  const [applyServiceCharge, setApplyServiceCharge] = useState<boolean>(false);
  const [billRequested, setBillRequested] = useState<boolean>(false);
  const [paidSnapshot, setPaidSnapshot] = useState<SettledReceiptView | null>(null);

  // Track last known bill items & previous settled bill ID so we auto-flip to PAID when Cashier settles!
  const lastLiveItemsRef = useRef<BillLineItem[]>([]);
  const initialTopBillIdRef = useRef<string | null>(settledBills[0]?.id ?? null);

  const liveBill = computeTableBill(
    orders,
    table.tableNumber,
    applyServiceCharge,
    MOCK_RESTAURANT.serviceChargePercent
  );

  useEffect(() => {
    if (liveBill.items.length > 0) {
      lastLiveItemsRef.current = liveBill.items;
    }
  }, [liveBill.items]);

  // Detect live settlement performed by Cashier on this table
  useEffect(() => {
    const latest = settledBills[0];
    if (
      latest &&
      latest.id !== initialTopBillIdRef.current &&
      latest.tableNumber === table.tableNumber &&
      liveBill.items.length === 0 &&
      !paidSnapshot
    ) {
      const cgstPaise = Math.floor(latest.taxPaise / 2);
      setPaidSnapshot({
        invoiceNumber: latest.id,
        items: lastLiveItemsRef.current,
        subtotalPaise: latest.subtotalPaise,
        cgstPaise,
        sgstPaise: latest.taxPaise - cgstPaise,
        serviceChargePaise: latest.serviceChargePaise || 0,
        roundOffPaise: latest.roundOffPaise || 0,
        totalAmountPaise: latest.totalPaise,
        paymentMethod: latest.paymentMethod,
        settledTime: latest.time,
      });
    }
  }, [settledBills, table.tableNumber, liveBill.items.length, paidSnapshot]);

  const isBillRequested = billRequested || table.status === "BILL_REQUESTED";
  const isPaid = Boolean(paidSnapshot);

  const displayItems = paidSnapshot ? paidSnapshot.items : liveBill.items;
  const subtotalPaise = paidSnapshot ? paidSnapshot.subtotalPaise : liveBill.subtotalPaise;
  const cgstPaise = paidSnapshot ? paidSnapshot.cgstPaise : liveBill.cgstPaise;
  const sgstPaise = paidSnapshot ? paidSnapshot.sgstPaise : liveBill.sgstPaise;
  const serviceChargePaise = paidSnapshot
    ? paidSnapshot.serviceChargePaise
    : liveBill.serviceChargePaise;
  const roundOffPaise = paidSnapshot ? paidSnapshot.roundOffPaise : liveBill.roundOffPaise;
  const totalAmountPaise = paidSnapshot ? paidSnapshot.totalAmountPaise : liveBill.totalAmountPaise;
  const perPersonPaise = Math.round(totalAmountPaise / splitCount);

  const invoiceLabel = paidSnapshot?.invoiceNumber || `ESTIMATE-T${table.tableNumber}`;
  const orderDate = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const handleRequestFinalBill = () => {
    if (isBillRequested) return;
    createServiceAlert(table.tableNumber, "BILL");
    setBillRequested(true);
  };

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 pb-20">
      <div className="max-w-md mx-auto space-y-4">
        {/* Back navigation */}
        <div className="flex items-center justify-between print:hidden">
          <Link
            href={`/table/${token}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Table {table.tableNumber}</span>
          </Link>
          <button
            onClick={() => window.print()}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Estimate
          </button>
        </div>

        {/* Empty Bill Guard */}
        {!isPaid && displayItems.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 shadow-xl border border-slate-200/80 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <UtensilsCrossed className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                No Unpaid Orders on Table {table.tableNumber}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Place an order from the digital menu first, or check back after ordering.
              </p>
            </div>
            <Link
              href={`/table/${token}`}
              className="inline-block px-5 py-2.5 bg-gradient-to-r from-rose-600 to-orange-500 text-white text-xs font-extrabold rounded-xl shadow-md"
            >
              Browse Menu
            </Link>
          </div>
        ) : (
          /* GST Estimate / Official Receipt Card */
          <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-200/80 relative overflow-hidden">
            {/* Top Header */}
            <div className="text-center pb-4 border-b border-dashed border-slate-200">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-2 text-xl font-bold">
                🍽️
              </div>
              <h1 className="font-extrabold text-slate-900 text-lg leading-tight">
                {MOCK_RESTAURANT.name}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">{MOCK_RESTAURANT.address}</p>
              <p className="text-[11px] text-slate-400">GSTIN: {MOCK_RESTAURANT.gstin}</p>

              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                <span>Table {table.tableNumber}</span>
                <span>•</span>
                <span>{invoiceLabel}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">{orderDate}</p>
            </div>

            {/* Paid Stamp Banner (Only appears once Cashier settles!) */}
            {isPaid && paidSnapshot && (
              <div className="my-4 py-2.5 px-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-center space-y-0.5 animate-in zoom-in-95">
                <div className="flex items-center justify-center gap-2 font-extrabold text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>PAID AT COUNTER • THANK YOU!</span>
                </div>
                <p className="text-[11px] font-semibold text-emerald-600">
                  Invoice {paidSnapshot.invoiceNumber} • Method: {paidSnapshot.paymentMethod} • {paidSnapshot.settledTime}
                </p>
              </div>
            )}

            {/* Itemized Table */}
            {displayItems.length > 0 && (
              <div className="py-4 border-b border-dashed border-slate-200 space-y-2.5">
                <div className="flex justify-between text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                  <span>Item</span>
                  <div className="flex gap-4">
                    <span className="w-8 text-center">Qty</span>
                    <span className="w-16 text-right">Amount</span>
                  </div>
                </div>

                {displayItems.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-xs text-slate-800">
                    <span className="font-semibold">{item.name}</span>
                    <div className="flex gap-4 shrink-0">
                      <span className="w-8 text-center text-slate-500 font-bold">{item.quantity}</span>
                      <span className="w-16 text-right font-extrabold text-slate-900">
                        {formatRupee(item.lineSubtotalPaise)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* GST Breakdown (CGST + SGST + Round-off) */}
            <div className="py-4 space-y-2 text-xs border-b border-dashed border-slate-200">
              <div className="flex justify-between text-slate-600">
                <span>Net Subtotal</span>
                <span className="font-bold text-slate-800">{formatRupee(subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>CGST (2.5%)</span>
                <span className="font-bold text-slate-800">{formatRupee(cgstPaise)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>SGST (2.5%)</span>
                <span className="font-bold text-slate-800">{formatRupee(sgstPaise)}</span>
              </div>

              {/* CCPA Voluntary Service Charge Preview Toggle */}
              <div className="pt-1">
                <div className="flex items-center justify-between text-slate-600">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    {!isPaid && (
                      <input
                        type="checkbox"
                        checked={applyServiceCharge}
                        onChange={(e) => setApplyServiceCharge(e.target.checked)}
                        className="rounded text-rose-600 focus:ring-rose-500"
                      />
                    )}
                    <span>Service Charge ({MOCK_RESTAURANT.serviceChargePercent}% Voluntary)</span>
                  </label>
                  <span className="font-bold text-slate-800">{formatRupee(serviceChargePaise)}</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                  <Info className="w-3 h-3 shrink-0" />
                  <span>100% voluntary per CCPA guidelines — confirm with Cashier on final bill.</span>
                </p>
              </div>

              {roundOffPaise !== 0 && (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Round Off</span>
                  <span className="font-mono">
                    {roundOffPaise > 0 ? "+" : ""}
                    {formatRupee(roundOffPaise)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
                <span>{isPaid ? "Total Paid" : "Estimated Total"}</span>
                <span className="text-rose-600 text-lg">{formatRupee(totalAmountPaise)}</span>
              </div>
            </div>

            {/* Split Bill Calculator */}
            <div className="py-4 border-b border-dashed border-slate-200 print:hidden">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-indigo-500" />
                  Split with Friends:
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4].map((num) => (
                    <button
                      key={num}
                      onClick={() => setSplitCount(num)}
                      className={`w-7 h-7 rounded-lg text-xs font-bold transition-all ${
                        splitCount === num
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </div>

              {splitCount > 1 && (
                <div className="bg-indigo-50 rounded-xl p-2.5 text-center text-xs text-indigo-900 font-bold">
                  Each Person Pays:{" "}
                  <span className="text-indigo-600 font-extrabold text-sm">
                    {formatRupee(perPersonPaise)}
                  </span>{" "}
                  ({splitCount} people)
                </div>
              )}
            </div>

            {/* Request Bill Only — Cashier Handles Final Payment */}
            {!isPaid ? (
              <div className="pt-4 space-y-3 print:hidden">
                <button
                  onClick={handleRequestFinalBill}
                  disabled={isBillRequested}
                  className={`w-full py-3.5 font-extrabold text-sm rounded-2xl shadow-lg flex items-center justify-center gap-2 transition-all ${
                    isBillRequested
                      ? "bg-amber-500 text-white cursor-default"
                      : "bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white shadow-rose-500/20 active:scale-98"
                  }`}
                >
                  {isBillRequested ? (
                    <>
                      <Bell className="w-4 h-4 animate-bounce" />
                      <span>Bill Requested — Waiter on the Way!</span>
                    </>
                  ) : (
                    <>
                      <Receipt className="w-4 h-4" />
                      <span>Request Final Bill ({formatRupee(totalAmountPaise)})</span>
                    </>
                  )}
                </button>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-center text-[11px] text-slate-600 leading-relaxed">
                  Our waiter will bring your printed GST receipt to <strong>Table {table.tableNumber}</strong>.
                  Please pay via <strong>Cash, UPI, or Card</strong> at the Cashier Counter (or hand cash to your waiter).
                </div>
              </div>
            ) : (
              <div className="pt-4 text-center print:hidden">
                <Link
                  href={`/table/${token}`}
                  className="inline-block px-6 py-2.5 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-colors"
                >
                  Start New Order Session
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
