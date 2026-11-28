import { describe, it, expect } from "vitest";
import { canTransition } from "../src/lib/stateMachine";

describe("Order Finite State Machine", () => {
  describe("Legal Lifecycle Progression", () => {
    it("should allow PLACED -> ACCEPTED by staff/system", () => {
      const res = canTransition("PLACED", "ACCEPTED", "KITCHEN");
      expect(res.allowed).toBe(true);
    });

    it("should allow ACCEPTED -> COOKING by kitchen staff", () => {
      const res = canTransition("ACCEPTED", "COOKING", "KITCHEN");
      expect(res.allowed).toBe(true);
    });

    it("should allow COOKING -> READY by kitchen staff", () => {
      const res = canTransition("COOKING", "READY", "KITCHEN");
      expect(res.allowed).toBe(true);
    });

    it("should allow READY -> SERVED by waiter", () => {
      const res = canTransition("READY", "SERVED", "WAITER");
      expect(res.allowed).toBe(true);
    });

    it("should allow identical state transition as no-op", () => {
      const res = canTransition("COOKING", "COOKING", "KITCHEN");
      expect(res.allowed).toBe(true);
    });
  });

  describe("Cancellation Rules", () => {
    it("should allow CUSTOMER to cancel when PLACED", () => {
      const res = canTransition("PLACED", "CANCELLED", "CUSTOMER");
      expect(res.allowed).toBe(true);
    });

    it("should allow WAITER/ADMIN to cancel when ACCEPTED", () => {
      const res = canTransition("ACCEPTED", "CANCELLED", "WAITER");
      expect(res.allowed).toBe(true);
    });

    it("should strictly FORBID cancellation once food is in COOKING status", () => {
      const customerRes = canTransition("COOKING", "CANCELLED", "CUSTOMER");
      expect(customerRes.allowed).toBe(false);

      const waiterRes = canTransition("COOKING", "CANCELLED", "WAITER");
      expect(waiterRes.allowed).toBe(false);

      const kitchenRes = canTransition("COOKING", "CANCELLED", "KITCHEN");
      expect(kitchenRes.allowed).toBe(false);
    });

    it("should forbid cancellation when food is READY", () => {
      const res = canTransition("READY", "CANCELLED", "CUSTOMER");
      expect(res.allowed).toBe(false);
    });

    it("should forbid cancellation after food is SERVED", () => {
      const res = canTransition("SERVED", "CANCELLED", "CUSTOMER");
      expect(res.allowed).toBe(false);
    });
  });

  describe("Role Authorization Checks", () => {
    it("should forbid CUSTOMER from marking food as COOKING or READY", () => {
      const resCooking = canTransition("ACCEPTED", "COOKING", "CUSTOMER");
      expect(resCooking.allowed).toBe(false);

      const resReady = canTransition("COOKING", "READY", "CUSTOMER");
      expect(resReady.allowed).toBe(false);
    });

    it("should forbid WAITER from starting cook station", () => {
      const res = canTransition("ACCEPTED", "COOKING", "WAITER");
      expect(res.allowed).toBe(false);
    });

    it("should forbid KITCHEN from marking order as SERVED to table", () => {
      const res = canTransition("READY", "SERVED", "KITCHEN");
      expect(res.allowed).toBe(false);
    });

    it("should allow ADMIN to perform any legal transition", () => {
      expect(canTransition("ACCEPTED", "COOKING", "ADMIN").allowed).toBe(true);
      expect(canTransition("COOKING", "READY", "ADMIN").allowed).toBe(true);
      expect(canTransition("READY", "SERVED", "ADMIN").allowed).toBe(true);
    });
  });

  describe("Invalid Jumps", () => {
    it("should reject illegal jump from PLACED directly to READY", () => {
      const res = canTransition("PLACED", "READY", "KITCHEN");
      expect(res.allowed).toBe(false);
    });

    it("should reject transition out of terminal state CANCELLED", () => {
      const res = canTransition("CANCELLED", "COOKING", "KITCHEN");
      expect(res.allowed).toBe(false);
    });
  });
});
