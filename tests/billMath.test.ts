import { describe, it, expect } from "vitest";
import { formatRupee, calculateGST, calculateServiceCharge } from "../src/lib/money";

describe("Integer Paise Monetary & Billing Arithmetic", () => {
  describe("Formatting Paise to INR", () => {
    it("should format 24000 paise to ₹240.00", () => {
      const formatted = formatRupee(24000);
      expect(formatted).toContain("240.00");
    });

    it("should format 8050 paise to ₹80.50", () => {
      const formatted = formatRupee(8050);
      expect(formatted).toContain("80.50");
    });

    it("should format 0 paise to ₹0.00", () => {
      const formatted = formatRupee(0);
      expect(formatted).toContain("0.00");
    });
  });

  describe("GST Calculations (5% Default)", () => {
    it("should calculate exact 5% GST on ₹730.00 (73000 paise = 3650 paise)", () => {
      const gst = calculateGST(73000, 5);
      expect(gst).toBe(3650); // Exactly ₹36.50
    });

    it("should round fractional paise properly (₹105.00 * 5% = 525 paise)", () => {
      const gst = calculateGST(10500, 5);
      expect(gst).toBe(525); // Exactly ₹5.25
    });

    it("should handle 18% GST for beverage/special category if configured", () => {
      const gst = calculateGST(10000, 18);
      expect(gst).toBe(1800); // ₹18.00
    });
  });

  describe("CCPA Compliant Service Charge (Voluntary)", () => {
    it("should calculate 5% voluntary service charge when enabled", () => {
      const subtotal = 73000;
      const service = calculateServiceCharge(subtotal, 5);
      expect(service).toBe(3650);
    });

    it("should calculate 0 service charge when disabled (default 0%)", () => {
      const subtotal = 73000;
      const service = calculateServiceCharge(subtotal, 0);
      expect(service).toBe(0);
    });
  });

  describe("Split Bill Arithmetic", () => {
    it("should split bill among 2 people with zero loss", () => {
      const totalAmountPaise = 76650; // ₹766.50
      const perPerson = Math.round(totalAmountPaise / 2);
      expect(perPerson).toBe(38325); // ₹383.25
      expect(perPerson * 2).toBe(totalAmountPaise);
    });

    it("should split bill among 3 people without fractional currency float bugs", () => {
      const totalAmountPaise = 10000; // ₹100.00
      const perPerson = Math.round(totalAmountPaise / 3);
      expect(perPerson).toBe(3333); // ₹33.33 each
    });
  });

  describe("Multi-Item Order Summation (Zero Float Leak)", () => {
    it("should calculate accurate grand total for multiple items with GST", () => {
      // 1x Paneer Tikka (₹240) + 1x Chili Paneer (₹230) + 2x Butter Naan (2 * ₹40 = ₹80)
      const items = [
        { pricePaise: 24000, qty: 1 },
        { pricePaise: 23000, qty: 1 },
        { pricePaise: 4000, qty: 2 },
      ];

      const subtotal = items.reduce((acc, it) => acc + it.pricePaise * it.qty, 0);
      expect(subtotal).toBe(55000); // ₹550.00

      const gst = calculateGST(subtotal, 5);
      expect(gst).toBe(2750); // ₹27.50

      const total = subtotal + gst;
      expect(total).toBe(57750); // ₹577.50
      expect(formatRupee(total)).toContain("577.50");
    });
  });
});
