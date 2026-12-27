import React from "react";

interface FoodVegBadgeProps {
  isVeg: boolean;
  className?: string;
}

export function FoodVegBadge({ isVeg: _isVeg = true, className = "" }: FoodVegBadgeProps) {
  return (
    <div
      className={`w-4 h-4 rounded-sm border border-emerald-600 bg-emerald-50/50 flex items-center justify-center p-[2px] shrink-0 ${className}`}
      title="100% Pure Veg"
    >
      <div className="w-2 h-2 rounded-full bg-emerald-600" />
    </div>
  );
}
