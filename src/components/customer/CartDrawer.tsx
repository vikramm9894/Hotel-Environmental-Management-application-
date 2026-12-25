"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { X, Plus, Minus, Trash2, ArrowRight, ShieldCheck, Info } from "lucide-react";
import { useCartStore, EMPTY_CART_ITEMS } from "@/store/useCartStore";
import { useRestaurantStore } from "@/store/useRestaurantStore";
import { formatRupee } from "@/lib/money";
import { FoodVegBadge } from "./FoodVegBadge";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  tableToken: string;
  tableNumber: number;
}

export function CartDrawer({ isOpen, onClose, tableToken, tableNumber }: CartDrawerProps) {
  const router = useRouter();
  const items = useCartStore((s) => s.cartsByTable[tableToken] ?? EMPTY_CART_ITEMS);
  const { updateQuantity, clearCart, getSubtotalPaise, getGSTPaise, getTotalPaise } = useCartStore();
  const [cookingNotes, setCookingNotes] = useState("");
  const [applyServiceCharge, setApplyServiceCharge] = useState(false);
  const [isPlacing, setIsPlacing] = useState(false);

  if (!isOpen) return null;

  const subtotalPaise = getSubtotalPaise(tableToken);
  const gstPaise = getGSTPaise(tableToken);
  const totalPaise = getTotalPaise(applyServiceCharge, 5, tableToken);

  const handlePlaceOrder = () => {
    if (items.length === 0) return;
    setIsPlacing(true);

    // Place order with cooking notes forwarded into Kitchen KDS
    const token = useRestaurantStore
      .getState()
      .placeOrder(tableNumber, items, cookingNotes);

    setTimeout(() => {
      setIsPlacing(false);
      setCookingNotes("");
      clearCart(tableToken);
      onClose();
      // Navigate to Live Order Status Tracker
      router.push(`/table/${tableToken}/status?order=${token}`);
    }, 350);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm transition-opacity animate-in fade-in duration-200">
      {/* Backdrop click to close */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Drawer content */}
      <div className="relative w-full max-w-lg bg-white rounded-t-3xl shadow-2xl max-h-[90vh] flex flex-col z-10 animate-in slide-in-from-bottom duration-300">
        {/* Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">Your Table Cart</h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                Table {tableNumber}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">Shared with all guests at this table</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-slate-100">
          {items.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="text-4xl">🛒</div>
              <p className="text-slate-500 font-medium text-sm">Your cart is empty</p>
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-rose-600 bg-rose-50 rounded-xl hover:bg-rose-100"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <>
              {items.map(({ item, quantity }) => (
                <div key={item.id} className="pt-3 first:pt-0 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 flex-1">
                    <FoodVegBadge isVeg={item.isVeg} className="mt-1" />
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm leading-tight">{item.name}</h4>
                      <p className="text-slate-500 text-xs font-semibold mt-0.5">
                        {formatRupee(item.pricePaise)} each
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Stepper */}
                    <div className="flex items-center bg-slate-100 rounded-lg p-0.5">
                      <button
                        onClick={() => updateQuantity(item.id, quantity - 1, tableToken)}
                        className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white text-slate-700 transition-colors"
                      >
                        {quantity === 1 ? <Trash2 className="w-3.5 h-3.5 text-rose-500" /> : <Minus className="w-3.5 h-3.5" />}
                      </button>
                      <span className="w-6 text-center font-bold text-xs text-slate-800">{quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, quantity + 1, tableToken)}
                        className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-white text-slate-700 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Total item price */}
                    <span className="font-extrabold text-slate-900 text-sm w-16 text-right">
                      {formatRupee(item.pricePaise * quantity)}
                    </span>
                  </div>
                </div>
              ))}

              {/* Cooking Notes */}
              <div className="pt-4">
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Special Instructions / Allergy Notes:
                </label>
                <input
                  type="text"
                  placeholder="e.g., Less spicy, no onion, extra napkins..."
                  value={cookingNotes}
                  onChange={(e) => setCookingNotes(e.target.value)}
                  className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-transparent"
                />
              </div>

              {/* Bill Breakdown */}
              <div className="pt-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-800">{formatRupee(subtotalPaise)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST (5%)</span>
                  <span className="font-semibold text-slate-800">{formatRupee(gstPaise)}</span>
                </div>

                {/* CCPA Compliant Voluntary Service Charge Toggle */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={applyServiceCharge}
                      onChange={(e) => setApplyServiceCharge(e.target.checked)}
                      className="rounded text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-slate-700 font-medium">Voluntary Staff Tip / Service (5%)</span>
                  </label>
                  <span className="font-semibold text-slate-800">
                    {applyServiceCharge ? formatRupee(Math.round((subtotalPaise * 5) / 100)) : "₹0.00"}
                  </span>
                </div>

                {/* Grand Total */}
                <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>To Pay</span>
                  <span className="text-rose-600">{formatRupee(totalPaise)}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Action */}
        {items.length > 0 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50 rounded-b-3xl">
            <button
              onClick={handlePlaceOrder}
              disabled={isPlacing}
              className="w-full py-3.5 bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-rose-500/25 flex items-center justify-center gap-2 active:scale-98 transition-all disabled:opacity-75"
            >
              {isPlacing ? (
                <span>Sending to Kitchen...</span>
              ) : (
                <>
                  <span>Place Order • {formatRupee(totalPaise)}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
