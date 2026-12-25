"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  QrCode,
  Banknote,
  Users,
  Printer,
  Info,
  UtensilsCrossed,
} from "lucide-react";
import { MOCK_RESTAURANT, MOCK_TABLES } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { computeTableBill, BillLineItem } from "@/lib/billing";
import { useRestaurantStore } from "@/store/useRestaurantStore";

interface PaidReceiptSnapshot {
  invoiceNumber: string;
  items: BillLineItem[];
  subtotalPaise: number;
  gstPaise: number;
  serviceChargePaise: number;
  totalAmountPaise: number;
  orderDate: string;
}

export default function DigitalBillPage() {
  const params = useParams();
  const token = (params?.token as string) || "tbl-token-2";

  const { tables, orders, settleBill, createServiceAlert, initBroadcastSync } =
    useRestaurantStore();

  useEffect(() => {
    const cleanup = initBroadcastSync();
    return () => cleanup();
  }, [initBroadcastSync]);

  const table = tables.find((t) => t.token === token) || MOCK_TABLES[1];

  const [splitCount, setSplitCount] = useState<number>(1);
  const [applyServiceCharge, setApplyServiceCharge] = useState<boolean>(false);
  const [showUPIModal, setShowUPIModal] = useState<boolean>(false);
  const [paidSnapshot, setPaidSnapshot] = useState<PaidReceiptSnapshot | null>(null);
  const [cashNotified, setCashNotified] = useState<boolean>(false);

  const liveBill = computeTableBill(
    orders,
    table.tableNumber,
    applyServiceCharge,
    MOCK_RESTAURANT.serviceChargePercent
  );

  // Display frozen snapshot once paid, otherwise show live bill items
  const displayItems = paidSnapshot ? paidSnapshot.items : liveBill.items;
  const subtotalPaise = paidSnapshot ? paidSnapshot.subtotalPaise : liveBill.subtotalPaise;
  const gstPaise = paidSnapshot ? paidSnapshot.gstPaise : liveBill.gstPaise;
  const serviceChargePaise = paidSnapshot
    ? paidSnapshot.serviceChargePaise
    : liveBill.serviceChargePaise;
  const totalAmountPaise = paidSnapshot ? paidSnapshot.totalAmountPaise : liveBill.totalAmountPaise;
  const isPaid = Boolean(paidSnapshot);
  const perPersonPaise = Math.round(totalAmountPaise / splitCount);

  const invoiceNumber = paidSnapshot?.invoiceNumber || `PROFORMA-T${table.tableNumber}`;
  const orderDate =
    paidSnapshot?.orderDate ||
    new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  // Scannable UPI QR URI for Indian payment apps (GPay / PhonePe / Paytm / BHIM)
  const upiId = "hema.bistro@icici";
  const upiAmountRupees = (totalAmountPaise / 100).toFixed(2);
  const upiUri = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(MOCK_RESTAURANT.name)}&am=${upiAmountRupees}&cu=INR&tn=${encodeURIComponent(`Table ${table.tableNumber} Bill`)}`;
  const upiQrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=8&data=${encodeURIComponent(upiUri)}`;

  const handleSimulatePayment = () => {
    if (liveBill.items.length === 0) return;

    const generatedInvoiceId = settleBill(
      table.tableNumber,
      "UPI_QR",
      liveBill.totalAmountPaise,
      liveBill.itemsCount,
      {
        subtotalPaise: liveBill.subtotalPaise,
        taxPaise: liveBill.gstPaise,
        serviceChargePaise: liveBill.serviceChargePaise,
      }
    );

    setPaidSnapshot({
      invoiceNumber: generatedInvoiceId,
      items: liveBill.items,
      subtotalPaise: liveBill.subtotalPaise,
      gstPaise: liveBill.gstPaise,
      serviceChargePaise: liveBill.serviceChargePaise,
      totalAmountPaise: liveBill.totalAmountPaise,
      orderDate: new Date().toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    });
    setShowUPIModal(false);
  };

  const handleRequestCashPayment = () => {
    if (!cashNotified) {
      createServiceAlert(table.tableNumber, "BILL");
      setCashNotified(true);
    }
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
            Print Receipt
          </button>
        </div>

        {/* Empty Bill Guard when no unpaid items exist */}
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
          /* Paper Receipt Card */
          <div className="bg-white rounded-3xl p-6 shadow-xl border border-slate-200/80 relative overflow-hidden">
            {/* Top receipt header */}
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
                <span>{invoiceNumber}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">{orderDate}</p>
            </div>

            {/* Paid Stamp Banner */}
            {isPaid && (
              <div className="my-4 py-2 px-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-center flex items-center justify-center gap-2 font-extrabold text-sm animate-in zoom-in-95">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>BILL SETTLED & PAID • THANK YOU!</span>
              </div>
            )}

            {/* Itemized Table */}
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

            {/* Financial Totals */}
            <div className="py-4 space-y-2 text-xs border-b border-dashed border-slate-200">
              <div className="flex justify-between text-slate-600">
                <span>Net Subtotal</span>
                <span className="font-bold text-slate-800">{formatRupee(subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST Tax (5%)</span>
                <span className="font-bold text-slate-800">{formatRupee(gstPaise)}</span>
              </div>

              {/* CCPA Compliant Voluntary Service Charge Toggle */}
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
                  <span>100% voluntary per CCPA guidelines — goes directly to staff.</span>
                </p>
              </div>

              <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
                <span>Total Amount</span>
                <span className="text-rose-600 text-lg">{formatRupee(totalAmountPaise)}</span>
              </div>
            </div>

            {/* Split Bill Calculator */}
            <div className="py-4 border-b border-dashed border-slate-200">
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

            {/* Payment Actions */}
            {!isPaid ? (
              <div className="pt-4 space-y-3 print:hidden">
                <button
                  onClick={() => setShowUPIModal(true)}
                  className="w-full py-3.5 bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-rose-500/20 flex items-center justify-center gap-2 active:scale-98 transition-all"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Pay Online via UPI QR ({formatRupee(totalAmountPaise)})</span>
                </button>

                <button
                  onClick={handleRequestCashPayment}
                  disabled={cashNotified}
                  className="w-full py-3 bg-white hover:bg-slate-50 disabled:bg-amber-50 text-slate-700 font-bold text-xs rounded-2xl border border-slate-200 flex items-center justify-center gap-2 transition-colors"
                >
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span>
                    {cashNotified
                      ? "Waiter Alerted for Cash Collection"
                      : "Pay Cash to Waiter at Table"}
                  </span>
                </button>

                {cashNotified && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center text-xs text-amber-800 font-semibold animate-in fade-in">
                    🔔 Waiter alerted on Floor Map! Please have {formatRupee(totalAmountPaise)} ready.
                  </div>
                )}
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

      {/* Scannable UPI QR Modal */}
      {showUPIModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <h3 className="font-extrabold text-slate-900 text-lg">Scan to Pay via Any UPI App</h3>
            <p className="text-xs text-slate-500">Google Pay • PhonePe • Paytm • BHIM</p>

            {/* Scannable UPI QR Image */}
            <div className="w-52 mx-auto bg-white border-2 border-slate-900 rounded-2xl p-3 flex flex-col items-center justify-center shadow-inner">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={upiQrImageUrl}
                alt={`UPI QR for ${formatRupee(totalAmountPaise)}`}
                className="w-44 h-44 object-contain"
              />
              <span className="text-[10px] font-mono tracking-wider mt-1 text-slate-600">
                UPI ID: {upiId}
              </span>
            </div>

            <div className="text-sm font-extrabold text-slate-900">
              Amount: <span className="text-rose-600">{formatRupee(totalAmountPaise)}</span>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowUPIModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSimulatePayment}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold hover:bg-emerald-700 shadow-md shadow-emerald-600/20"
              >
                Confirm UPI Paid
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
