import React from "react";

interface FoodVegBadgeProps {
  isVeg: boolean;
  className?: string;
}

export function FoodVegBadge({ isVeg, className = "" }: FoodVegBadgeProps) {
  return (
    <div
      className={`w-4 h-4 rounded-sm border flex items-center justify-center p-[2px] shrink-0 ${
        isVeg
          ? "border-emerald-600 bg-emerald-50/50"
          : "border-rose-600 bg-rose-50/50"
      } ${className}`}
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
    >
      <div
        className={`w-2 h-2 rounded-full ${
          isVeg ? "bg-emerald-600" : "bg-rose-600"
        }`}
      />
    </div>
  );
}
