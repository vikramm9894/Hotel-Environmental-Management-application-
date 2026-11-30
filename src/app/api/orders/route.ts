import { NextResponse } from "next/server";
import { canTransition } from "@/lib/stateMachine";
import { calculateGST } from "@/lib/money";
import { MOCK_MENU_ITEMS, MOCK_TABLES } from "@/lib/mockData";

// In-memory server-side active order registry for local API execution
let activeServerOrders: any[] = [
  {
    id: "ord-102",
    orderToken: "K-102",
    tableNumber: 2,
    status: "COOKING",
    placedAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
    items: [
      { id: "oi-1", name: "Butter Chicken", pricePaise: 34000, quantity: 1, status: "COOKING", notes: "Extra spicy" },
      { id: "oi-2", name: "Butter Naan", pricePaise: 4000, quantity: 2, status: "COOKING" },
    ],
    totalPaise: 42000,
  },
];

let globalOrderSequence = 104;

// GET /api/orders -> Return all active kitchen orders
export async function GET() {
  return NextResponse.json({
    success: true,
    count: activeServerOrders.length,
    orders: activeServerOrders,
  });
}

// POST /api/orders -> Place new customer order
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tableNumber, items, customerNotes } = body;

    if (!tableNumber || !items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Invalid payload: tableNumber and items array required." },
        { status: 400 }
      );
    }

    // Verify table exists
    const tableExists = MOCK_TABLES.some((t) => t.tableNumber === tableNumber);
    if (!tableExists) {
      return NextResponse.json(
        { success: false, error: `Table ${tableNumber} not found.` },
        { status: 404 }
      );
    }

    // Validate state machine rule (initial transition is PLACED)
    const transitionCheck = canTransition("PLACED", "ACCEPTED", "CUSTOMER");
    if (!transitionCheck.allowed) {
      return NextResponse.json(
        { success: false, error: transitionCheck.error },
        { status: 422 }
      );
    }

    globalOrderSequence += 1;
    const orderToken = `K-${globalOrderSequence}`;

    // Freeze price snapshot in integer paise and calculate GST
    let subtotalPaise = 0;
    let totalTaxPaise = 0;

    const orderItems = items.map((it: any, idx: number) => {
      // Look up catalog item or use provided snapshot
      const catalogItem = MOCK_MENU_ITEMS.find((m) => m.id === it.itemId || m.name === it.name);
      const pricePaise = catalogItem ? catalogItem.pricePaise : (it.pricePaise || 20000);
      const taxPercent = catalogItem ? catalogItem.taxPercent : 5;
      const quantity = Math.max(1, parseInt(it.quantity) || 1);

      const itemSubtotal = pricePaise * quantity;
      const itemTax = calculateGST(itemSubtotal, taxPercent);

      subtotalPaise += itemSubtotal;
      totalTaxPaise += itemTax;

      return {
        id: `oi-${Date.now()}-${idx}`,
        name: catalogItem ? catalogItem.name : it.name,
        priceSnapshotPaise: pricePaise, // Frozen price
        taxPercentSnapshot: taxPercent,
        quantity,
        status: "PLACED",
        notes: it.notes || customerNotes || null,
      };
    });

    const newOrder = {
      id: `ord-${Date.now()}`,
      orderToken,
      tableNumber,
      status: "PLACED",
      placedAt: new Date().toISOString(),
      subtotalPaise,
      taxPaise: totalTaxPaise,
      totalPaise: subtotalPaise + totalTaxPaise,
      items: orderItems,
    };

    activeServerOrders.unshift(newOrder);

    return NextResponse.json({
      success: true,
      message: "Order placed successfully.",
      orderToken,
      order: newOrder,
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
