import { describe, it, expect } from "vitest";
import { computeTableBill } from "../src/lib/billing";
import { signStaffSession, verifyStaffSessionToken } from "../src/lib/authSession";
import { useRestaurantStore } from "../src/store/useRestaurantStore";

describe("Phase P1: Indian GST (CGST/SGST), Discounts & Rounding", () => {
  it("splits GST evenly into CGST + SGST with zero 1-paise loss and rounds to nearest ₹1", () => {
    const orders = [
      {
        id: "t-1",
        orderToken: "K-301",
        tableNumber: 1,
        placedAt: new Date(),
        overallStatus: "SERVED" as const,
        items: [
          { id: "i1", name: "Paneer Tikka", quantity: 1, pricePaise: 24000, taxPercent: 5, status: "READY" as const },
          { id: "i2", name: "Honey Chili Potato", quantity: 1, pricePaise: 18500, taxPercent: 5, status: "READY" as const },
        ],
      },
    ];

    const bill = computeTableBill(orders, 1, false, 5, 0);
    // Subtotal = ₹425.00 (42500 paise); 5% GST = ₹21.25 (2125 paise)
    expect(bill.subtotalPaise).toBe(42500);
    expect(bill.gstPaise).toBe(2125);
    expect(bill.cgstPaise + bill.sgstPaise).toBe(bill.gstPaise);
    expect(bill.cgstPaise).toBe(1062);
    expect(bill.sgstPaise).toBe(1063);
    // Pre-round = ₹446.25 -> rounds to ₹446.00 (roundOff = -25 paise)
    expect(bill.totalAmountPaise % 100).toBe(0);
    expect(bill.totalAmountPaise).toBe(44600);
    expect(bill.roundOffPaise).toBe(-25);
  });

  it("caps discount safely at subtotal and recalculates GST proportionally", () => {
    const orders = [
      {
        id: "t-2",
        orderToken: "K-302",
        tableNumber: 2,
        placedAt: new Date(),
        overallStatus: "SERVED" as const,
        items: [
          { id: "i1", name: "Dal Makhani", quantity: 1, pricePaise: 20000, taxPercent: 5, status: "READY" as const },
        ],
      },
    ];

    const overDiscount = computeTableBill(orders, 2, false, 5, 999999);
    expect(overDiscount.discountPaise).toBe(20000);
    expect(overDiscount.gstPaise).toBe(0);
    expect(overDiscount.totalAmountPaise).toBe(0);
  });
});

describe("Phase P1: Staff Session HMAC Cookie Signing & Cashier Role", () => {
  it("signs and verifies valid CASHIER session tokens", () => {
    const token = signStaffSession({
      id: "stf-cashier-1",
      name: "Priya Cashier",
      role: "CASHIER",
    });

    const verified = verifyStaffSessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.role).toBe("CASHIER");
    expect(verified?.name).toBe("Priya Cashier");
  });

  it("rejects tampered tokens cleanly", () => {
    const token = signStaffSession({
      id: "stf-waiter-1",
      name: "Walter Floor",
      role: "WAITER",
    });
    const tampered = token.slice(0, -4) + "xxxx";
    expect(verifyStaffSessionToken(tampered)).toBeNull();
    expect(verifyStaffSessionToken("invalid")).toBeNull();
    expect(verifyStaffSessionToken(undefined)).toBeNull();
  });

  it("supports Cashier PIN login (2468) in local fallback store", () => {
    const session = useRestaurantStore.getState().loginStaff("2468");
    expect(session).not.toBeNull();
    expect(session?.role).toBe("CASHIER");
  });
});
