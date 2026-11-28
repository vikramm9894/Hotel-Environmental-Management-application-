/**
 * ==============================================================================
 * 🔄 HEMA - Finite Order State Machine (Single Source of Truth)
 *
 * Enforces strict business logic across Customer, Kitchen, Waiter, and Admin.
 * Prevents invalid state jumps and unauthorized cancellations.
 * ==============================================================================
 */

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "COOKING"
  | "READY"
  | "SERVED"
  | "CANCELLED";

export type UserRole = "CUSTOMER" | "WAITER" | "KITCHEN" | "ADMIN";

export interface TransitionResult {
  allowed: boolean;
  error?: string;
}

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["COOKING", "CANCELLED"],
  COOKING: ["READY"], // Strictly NO cancellation once chef starts cooking!
  READY: ["SERVED"],
  SERVED: [], // Terminal state for the order item
  CANCELLED: [], // Terminal state
};

export function canTransition(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  role: UserRole = "CUSTOMER"
): TransitionResult {
  // 1. Same status is a no-op
  if (fromStatus === toStatus) {
    return { allowed: true };
  }

  // 2. Check if transition is topologically allowed
  const possibleTransitions = ALLOWED_TRANSITIONS[fromStatus] || [];
  if (!possibleTransitions.includes(toStatus)) {
    return {
      allowed: false,
      error: `Invalid transition: Cannot move order from ${fromStatus} to ${toStatus}.`,
    };
  }

  // 3. Role-based cancellation rules
  if (toStatus === "CANCELLED") {
    if (fromStatus === "COOKING" || fromStatus === "READY" || fromStatus === "SERVED") {
      return {
        allowed: false,
        error: `Cancellation forbidden: Dishes already in ${fromStatus} status cannot be cancelled.`,
      };
    }

    if (role === "CUSTOMER" && fromStatus !== "PLACED") {
      return {
        allowed: false,
        error: "Guests can only cancel orders while status is PLACED. Contact floor staff.",
      };
    }
  }

  // 4. Role authorization checks for progressing food
  if (toStatus === "COOKING" && role !== "KITCHEN" && role !== "ADMIN") {
    return {
      allowed: false,
      error: "Only kitchen staff or admin can mark orders as COOKING.",
    };
  }

  if (toStatus === "READY" && role !== "KITCHEN" && role !== "ADMIN") {
    return {
      allowed: false,
      error: "Only kitchen staff or admin can mark orders as READY.",
    };
  }

  if (toStatus === "SERVED" && role !== "WAITER" && role !== "ADMIN") {
    return {
      allowed: false,
      error: "Only floor waiters or admin can mark orders as SERVED.",
    };
  }

  return { allowed: true };
}
