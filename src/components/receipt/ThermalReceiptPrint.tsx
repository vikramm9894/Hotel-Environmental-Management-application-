"use client";

import React from "react";
import { formatRupee } from "@/lib/money";
import type { BillLineItem } from "@/lib/billing";
import type { SplitPaymentLeg } from "@/store/useRestaurantStore";

export interface ThermalReceiptProps {
  paperWidth?: "58mm" | "80mm";
  restaurantName: string;
  restaurantAddress?: string;
  gstin?: string;
  upiId?: string;
  invoiceNumber: string;
  tableNumber: number;
  dateTimeLabel: string;
  items: BillLineItem[];
  subtotalPaise: number;
  discountPaise?: number;
  discountReason?: string;
  cgstPaise: number;
  sgstPaise: number;
  serviceChargePaise?: number;
  roundOffPaise?: number;
  totalAmountPaise: number;
  status: "UNPAID" | "PAID";
  payments?: SplitPaymentLeg[];
  cashierName?: string;
}

export function ThermalReceiptPrint({
  paperWidth = "80mm",
  restaurantName,
  restaurantAddress,
  gstin,
  upiId,
  invoiceNumber,
  tableNumber,
  dateTimeLabel,
  items,
  subtotalPaise,
  discountPaise = 0,
  discountReason,
  cgstPaise,
  sgstPaise,
  serviceChargePaise = 0,
  roundOffPaise = 0,
  totalAmountPaise,
  status,
  payments,
  cashierName,
}: ThermalReceiptProps) {
  const widthClass = paperWidth === "58mm" ? "w-[220px]" : "w-[300px]";
  const qrUri =
    upiId && status === "UNPAID"
      ? `upi://pay?pa=${upiId}&pn=${encodeURIComponent(restaurantName)}&am=${(totalAmountPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(invoiceNumber)}`
      : null;

  return (
    <div
      className={`thermal-receipt mx-auto bg-white text-black font-mono text-[11px] leading-snug p-3 border border-slate-300 shadow-sm ${widthClass} print:border-0 print:shadow-none print:p-1 print:m-0`}
    >
      {/* Header */}
      <div className="text-center border-b border-dashed border-black pb-2 mb-2">
        <div className="font-black text-sm uppercase tracking-tight">{restaurantName}</div>
        {restaurantAddress && <div className="text-[10px]">{restaurantAddress}</div>}
        {gstin && <div className="text-[10px] font-bold mt-0.5">GSTIN: {gstin}</div>}
        <div className="text-[10px] font-bold uppercase mt-1 border-y border-black py-0.5">
          {status === "PAID" ? "TAX INVOICE (PAID)" : "PROFORMA BILL"}
        </div>
      </div>

      {/* Meta */}
      <div className="text-[10px] space-y-0.5 border-b border-dashed border-black pb-1.5 mb-1.5">
        <div className="flex justify-between">
          <span>Bill No:</span>
          <span className="font-bold">{invoiceNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Table:</span>
          <span className="font-bold">Table {tableNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>Date:</span>
          <span>{dateTimeLabel}</span>
        </div>
        {cashierName && (
          <div className="flex justify-between">
            <span>Cashier:</span>
            <span>{cashierName}</span>
          </div>
        )}
      </div>

      {/* Line Items */}
      <div className="border-b border-dashed border-black pb-1.5 mb-1.5">
        <div className="flex justify-between font-bold text-[10px] border-b border-black pb-0.5 mb-1">
          <span className="flex-1">ITEM</span>
          <span className="w-8 text-center">QTY</span>
          <span className="w-16 text-right">AMT</span>
        </div>
        {items.map((it, idx) => (
          <div key={idx} className="flex justify-between text-[10px] py-0.5">
            <span className="flex-1 pr-1 break-words">{it.name}</span>
            <span className="w-8 text-center">{it.quantity}</span>
            <span className="w-16 text-right">{(it.lineSubtotalPaise / 100).toFixed(2)}</span>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="space-y-0.5 text-[10px] border-b border-dashed border-black pb-1.5 mb-1.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatRupee(subtotalPaise)}</span>
        </div>
        {discountPaise > 0 && (
          <div className="flex justify-between font-bold">
            <span>Discount {discountReason ? `(${discountReason})` : ""}</span>
            <span>-{formatRupee(discountPaise)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>CGST (2.5%)</span>
          <span>{formatRupee(cgstPaise)}</span>
        </div>
        <div className="flex justify-between">
          <span>SGST (2.5%)</span>
          <span>{formatRupee(sgstPaise)}</span>
        </div>
        {serviceChargePaise > 0 && (
          <div className="flex justify-between">
            <span>Service Chg (Vol.)</span>
            <span>{formatRupee(serviceChargePaise)}</span>
          </div>
        )}
        {roundOffPaise !== 0 && (
          <div className="flex justify-between">
            <span>Round Off</span>
            <span>
              {roundOffPaise > 0 ? "+" : ""}
              {formatRupee(roundOffPaise)}
            </span>
          </div>
        )}
        <div className="flex justify-between font-black text-xs border-t border-black pt-1 mt-1">
          <span>GRAND TOTAL</span>
          <span>{formatRupee(totalAmountPaise)}</span>
        </div>
      </div>

      {/* Payment Breakdown */}
      {status === "PAID" && payments && payments.length > 0 && (
        <div className="border-b border-dashed border-black pb-1.5 mb-1.5 text-[10px]">
          <div className="font-bold mb-0.5">PAYMENT RECEIVED:</div>
          {payments.map((p, idx) => (
            <div key={idx} className="flex justify-between">
              <span>{p.method}</span>
              <span className="font-bold">{formatRupee(p.amountPaise)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Optional static UPI QR on unpaid thermal slip */}
      {qrUri && (
        <div className="text-center border-b border-dashed border-black pb-2 mb-2">
          <div className="text-[9px] font-bold mb-1">SCAN TO PAY (VERIFY AT COUNTER)</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=140x140&margin=4&data=${encodeURIComponent(qrUri)}`}
            alt="UPI Payment QR"
            className="w-24 h-24 mx-auto"
          />
          <div className="text-[9px] mt-0.5">{upiId}</div>
        </div>
      )}

      {/* Footer */}
      <div className="text-center text-[9px] space-y-0.5 pt-1">
        <div className="font-bold">Thank You! Visit Again 🙏</div>
        <div>Powered by HEMA Smart Dining</div>
      </div>
    </div>
  );
}
