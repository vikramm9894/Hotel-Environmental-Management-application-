"use client";

import React from "react";
import Image from "next/image";
import { Plus, Minus, Clock, Flame } from "lucide-react";
import { MenuItem } from "@/lib/mockData";
import { formatRupee } from "@/lib/money";
import { FoodVegBadge } from "./FoodVegBadge";
import { useCartStore, EMPTY_CART_ITEMS } from "@/store/useCartStore";

interface MenuItemCardProps {
  item: MenuItem;
  tableToken?: string;
}

export function MenuItemCard({ item, tableToken = "default" }: MenuItemCardProps) {
  const items = useCartStore((s) => s.cartsByTable[tableToken] ?? EMPTY_CART_ITEMS);
  const { addItem, updateQuantity } = useCartStore();
  const cartItem = items.find((ci) => ci.item.id === item.id);
  const quantity = cartItem?.quantity || 0;

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex gap-4 transition-all hover:shadow-md relative overflow-hidden">
      {/* Left Info Column */}
      <div className="flex-1 flex flex-col justify-between">
        <div>
          {/* Badge & Veg Indicator */}
          <div className="flex items-center gap-2 mb-1.5">
            <FoodVegBadge isVeg={item.isVeg} />
            {item.badge && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-100">
                <Flame className="w-3 h-3 fill-rose-500" />
                {item.badge}
              </span>
            )}
            {item.prepTimeMinutes && (
              <span className="text-[11px] text-slate-400 flex items-center gap-0.5">
                <Clock className="w-3 h-3" />
                {item.prepTimeMinutes}m
              </span>
            )}
          </div>

          {/* Title & Description */}
          <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-1">
            {item.name}
          </h3>
          <p className="text-slate-500 text-xs mt-1 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        </div>

        {/* Price */}
        <div className="mt-3 font-extrabold text-slate-900 text-base">
          {formatRupee(item.pricePaise)}
        </div>
      </div>

      {/* Right Column: Image & Add/Quantity Button */}
      <div className="flex flex-col items-center justify-between shrink-0 w-28">
        <div className="w-28 h-24 rounded-xl overflow-hidden bg-slate-100 relative shadow-inner">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              className="object-cover transition-transform duration-300 hover:scale-105"
              sizes="112px"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-3xl text-slate-300 bg-slate-50">
              🍽️
            </div>
          )}
        </div>

        {/* Add / Stepper Button */}
        <div className="w-full -mt-4 z-10">
          {!item.isAvailable ? (
            <button
              disabled
              className="w-full py-1.5 bg-slate-200 text-slate-400 text-xs font-bold rounded-lg cursor-not-allowed shadow-sm"
            >
              Sold Out
            </button>
          ) : quantity > 0 ? (
            <div className="w-full flex items-center justify-between bg-rose-600 text-white rounded-xl shadow-md py-1 px-2.5">
              <button
                onClick={() => updateQuantity(item.id, quantity - 1, tableToken)}
                className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-rose-700 active:scale-90 transition-transform"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="font-bold text-sm select-none">{quantity}</span>
              <button
                onClick={() => updateQuantity(item.id, quantity + 1, tableToken)}
                className="w-6 h-6 flex items-center justify-center rounded-md hover:bg-rose-700 active:scale-90 transition-transform"
                aria-label="Increase quantity"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => addItem(item, tableToken)}
              className="w-full py-1.5 bg-white text-rose-600 hover:bg-rose-50 border border-rose-200 text-xs font-extrabold rounded-xl shadow-sm hover:shadow transition-all flex items-center justify-center gap-1 active:scale-95"
            >
              <Plus className="w-3.5 h-3.5" />
              ADD
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
