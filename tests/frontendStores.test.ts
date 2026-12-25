import { describe, it, expect, beforeEach } from "vitest";
import { computeTableBill, getReadyItemsForTable } from "../src/lib/billing";
import { useRestaurantStore } from "../src/store/useRestaurantStore";
import { useCartStore } from "../src/store/useCartStore";
import { MOCK_MENU_ITEMS } from "../src/lib/mockData";

describe("Billing Aggregation & Ready Slip Helpers", () => {
  it("computes multi-round table bill excluding cancelled items and tickets", () => {
    const mockOrders = [
      {
        id: "t-1",
        orderToken: "K-201",
        tableNumber: 4,
        placedAt: new Date(),
        overallStatus: "SERVED" as const,
        items: [
          { id: "a", name: "Paneer Tikka", quantity: 1, pricePaise: 24000, taxPercent: 5, status: "READY" as const },
          { id: "b", name: "Butter Naan", quantity: 2, pricePaise: 4000, taxPercent: 5, status: "CANCELLED" as const },
        ],
      },
      {
        id: "t-2",
        orderToken: "K-202",
        tableNumber: 4,
        placedAt: new Date(),
        overallStatus: "COOKING" as const,
        items: [
          { id: "c", name: "Butter Naan", quantity: 2, pricePaise: 4000, taxPercent: 5, status: "COOKING" as const },
        ],
      },
      {
        id: "t-3",
        orderToken: "K-203",
        tableNumber: 4,
        placedAt: new Date(),
        overallStatus: "CANCELLED" as const,
        items: [
          { id: "d", name: "Dal Makhani", quantity: 1, pricePaise: 22000, taxPercent: 5, status: "CANCELLED" as const },
        ],
      },
    ];

    const withoutTip = computeTableBill(mockOrders, 4, false, 5);
    expect(withoutTip.subtotalPaise).toBe(32000); // 24000 + 8000
    expect(withoutTip.gstPaise).toBe(1600); // 5% of 32000
    expect(withoutTip.serviceChargePaise).toBe(0);
    expect(withoutTip.totalAmountPaise).toBe(33600);
    expect(withoutTip.itemsCount).toBe(3);

    const withTip = computeTableBill(mockOrders, 4, true, 5);
    expect(withTip.serviceChargePaise).toBe(1600);
    expect(withTip.totalAmountPaise).toBe(35200);
  });

  it("extracts only unserved READY items for Waiter slip", () => {
    const orders = [
      {
        id: "t-1",
        orderToken: "K-101",
        tableNumber: 2,
        placedAt: new Date(),
        overallStatus: "COOKING" as const,
        items: [
          { id: "i-1", name: "Paneer Tikka", quantity: 1, status: "READY" as const },
          { id: "i-2", name: "Butter Chicken", quantity: 1, status: "COOKING" as const },
        ],
      },
      {
        id: "t-2",
        orderToken: "K-100",
        tableNumber: 2,
        placedAt: new Date(),
        overallStatus: "SERVED" as const,
        items: [{ id: "i-3", name: "Fresh Lime Soda", quantity: 2, status: "READY" as const }],
      },
    ];

    const ready = getReadyItemsForTable(orders, 2);
    expect(ready).toHaveLength(1);
    expect(ready[0].orderToken).toBe("K-101");
    expect(ready[0].item.name).toBe("Paneer Tikka");
  });
});

describe("Restaurant Store Lifecycle, Cancellation Guards & Menu Sync", () => {
  beforeEach(() => {
    useRestaurantStore.getState().resetDemoState();
  });

  it("preserves price snapshot and forwards cooking notes into KDS ticket", () => {
    const paneer = MOCK_MENU_ITEMS[0];
    const token = useRestaurantStore
      .getState()
      .placeOrder(6, [{ item: paneer, quantity: 2 }], "No garlic, less spicy");

    const placed = useRestaurantStore
      .getState()
      .orders.find((o) => o.orderToken === token);

    expect(placed).toBeDefined();
    expect(placed?.items[0].pricePaise).toBe(paneer.pricePaise);
    expect(placed?.items[0].taxPercent).toBe(paneer.taxPercent);
    expect(placed?.items[0].notes).toBe("No garlic, less spicy");
  });

  it("allows customer to cancel NEW item but forbids cancellation once COOKING starts", () => {
    const paneer = MOCK_MENU_ITEMS[0];
    const token = useRestaurantStore
      .getState()
      .placeOrder(8, [{ item: paneer, quantity: 1 }]);

    const ticket = useRestaurantStore.getState().orders.find((o) => o.orderToken === token)!;
    const itemId = ticket.items[0].id;

    // Customer cancellation succeeds while NEW
    const cancelOk = useRestaurantStore
      .getState()
      .cancelOrderItem(ticket.id, itemId, "CUSTOMER");
    expect(cancelOk.allowed).toBe(true);

    // Place another order and start cooking
    const token2 = useRestaurantStore
      .getState()
      .placeOrder(8, [{ item: paneer, quantity: 1 }]);
    const ticket2 = useRestaurantStore.getState().orders.find((o) => o.orderToken === token2)!;
    const item2Id = ticket2.items[0].id;

    useRestaurantStore.getState().updateItemStatus(ticket2.id, item2Id, "COOKING");
    const cancelBlocked = useRestaurantStore
      .getState()
      .cancelOrderItem(ticket2.id, item2Id, "CUSTOMER");

    expect(cancelBlocked.allowed).toBe(false);
    expect(cancelBlocked.error).toContain("COOKING");
  });

  it("requires non-empty reason to void a kitchen ticket", () => {
    const firstTicket = useRestaurantStore.getState().orders[0];
    const emptyRes = useRestaurantStore.getState().voidTicket(firstTicket.id, "   ", "KITCHEN");
    expect(emptyRes.allowed).toBe(false);

    const validRes = useRestaurantStore
      .getState()
      .voidTicket(firstTicket.id, "Out of ingredients", "KITCHEN");
    expect(validRes.allowed).toBe(true);

    const updated = useRestaurantStore
      .getState()
      .orders.find((o) => o.id === firstTicket.id);
    expect(updated?.overallStatus).toBe("CANCELLED");
  });

  it("syncs menu stock toggles and settles bills resetting table to FREE", () => {
    const firstItem = useRestaurantStore.getState().menuItems[0];
    const initialAvail = firstItem.isAvailable;
    useRestaurantStore.getState().toggleMenuItemStock(firstItem.id);
    expect(useRestaurantStore.getState().menuItems[0].isAvailable).toBe(!initialAvail);

    // Settle Table 2 (pre-seeded in initial state)
    const invId = useRestaurantStore
      .getState()
      .settleBill(2, "CASH", 44100, 3, { subtotalPaise: 42000, taxPaise: 2100, serviceChargePaise: 0 });
    expect(invId).toMatch(/^INV-/);

    const table2 = useRestaurantStore.getState().tables.find((t) => t.tableNumber === 2);
    expect(table2?.status).toBe("FREE");
  });
});

describe("Table-Scoped Cart Store Isolation", () => {
  it("keeps carts strictly isolated per tableToken", () => {
    const store = useCartStore.getState();
    store.clearCart("tbl-token-1");
    store.clearCart("tbl-token-2");

    const dish1 = MOCK_MENU_ITEMS[0];
    const dish2 = MOCK_MENU_ITEMS[1];

    store.addItem(dish1, "tbl-token-1");
    store.addItem(dish2, "tbl-token-2");
    store.addItem(dish2, "tbl-token-2");

    expect(useCartStore.getState().getItemCount("tbl-token-1")).toBe(1);
    expect(useCartStore.getState().getItemCount("tbl-token-2")).toBe(2);

    useCartStore.getState().clearCart("tbl-token-1");
    expect(useCartStore.getState().getItemCount("tbl-token-1")).toBe(0);
    expect(useCartStore.getState().getItemCount("tbl-token-2")).toBe(2);
  });
});
