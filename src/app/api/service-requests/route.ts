import { NextResponse } from "next/server";
import { MOCK_TABLES } from "@/lib/mockData";

let activeServiceRequests: any[] = [
  { id: "alt-1", tableNumber: 2, type: "WAITER", status: "PENDING", createdAt: new Date(Date.now() - 2 * 60 * 1000).toISOString() },
  { id: "alt-2", tableNumber: 7, type: "BILL", status: "PENDING", createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString() },
];

export async function GET() {
  return NextResponse.json({
    success: true,
    count: activeServiceRequests.length,
    requests: activeServiceRequests,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tableNumber, type } = body;

    const validTypes = ["WATER", "WAITER", "BILL", "CUTLERY"];
    if (!tableNumber || !type || !validTypes.includes(type)) {
      return NextResponse.json(
        { success: false, error: `Invalid payload. Required: tableNumber, and type in [${validTypes.join(", ")}].` },
        { status: 400 }
      );
    }

    const newRequest = {
      id: `alt-${Date.now()}`,
      tableNumber,
      type,
      status: "PENDING",
      createdAt: new Date().toISOString(),
    };

    activeServiceRequests.unshift(newRequest);

    return NextResponse.json({
      success: true,
      message: `Service request '${type}' dispatched for Table ${tableNumber}.`,
      request: newRequest,
    }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
