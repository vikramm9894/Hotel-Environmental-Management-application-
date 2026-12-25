"use client";

import React, { useState, useEffect } from "react";
import { WifiOff, Wifi, RefreshCw } from "lucide-react";
import { useRestaurantStore } from "@/store/useRestaurantStore";

export function NetworkBanner() {
  const [isOffline, setIsOffline] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    // Initial check
    if (typeof window !== "undefined" && !navigator.onLine) {
      setIsOffline(true);
    }

    const handleOffline = () => {
      setIsOffline(true);
      setJustReconnected(false);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setJustReconnected(true);

      // Core design rule: Re-fetch full fresh snapshot upon reconnect rather than replaying missed events
      try {
        useRestaurantStore.persist?.rehydrate();
        void useRestaurantStore.getState().syncFromServer();
      } catch (e) {
        console.warn("Rehydration error:", e);
      }

      // Hide the reconnected message after 3.5 seconds
      const timer = setTimeout(() => {
        setJustReconnected(false);
      }, 3500);

      return () => clearTimeout(timer);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (isOffline) {
    return (
      <div className="fixed top-0 inset-x-0 z-50 bg-amber-500 text-slate-950 px-4 py-2 text-xs font-black flex items-center justify-center gap-2 shadow-md animate-in slide-in-from-top duration-200">
        <WifiOff className="w-4 h-4 animate-pulse" />
        <span>⚠️ Offline Mode: Wi-Fi connection lost. Kitchen sync will resume automatically upon reconnect.</span>
      </div>
    );
  }

  if (justReconnected) {
    return (
      <div className="fixed top-0 inset-x-0 z-50 bg-emerald-600 text-white px-4 py-2 text-xs font-black flex items-center justify-center gap-2 shadow-md animate-in slide-in-from-top duration-200">
        <Wifi className="w-4 h-4" />
        <span>✓ Connection Restored: Table & Kitchen states successfully re-synchronized!</span>
      </div>
    );
  }

  return null;
}
