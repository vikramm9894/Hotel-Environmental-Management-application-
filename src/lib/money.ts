/**
 * Integer Paise Utilities
 * All monetary amounts are stored and calculated in integer paise (1 INR = 100 paise)
 * to completely eliminate JavaScript floating-point arithmetic errors.
 */

export function formatRupee(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(rupees);
}

export function calculateGST(amountPaise: number, taxPercent: number = 5): number {
  return Math.round((amountPaise * taxPercent) / 100);
}

export function calculateServiceCharge(subtotalPaise: number, serviceChargePercent: number = 0): number {
  return Math.round((subtotalPaise * serviceChargePercent) / 100);
}
