import { NextResponse } from "next/server";
import { MOCK_TABLES, MOCK_RESTAURANT } from "@/lib/mockData";

export async function GET(
  request: Request,
  { params }: { params: { token: string } }
) {
  const token = params.token;
  const table = MOCK_TABLES.find((t) => t.token === token);

  if (!table) {
    return NextResponse.json(
      { success: false, error: "Invalid or expired QR code token." },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    restaurant: {
      id: MOCK_RESTAURANT.id,
      name: MOCK_RESTAURANT.name,
      gstin: MOCK_RESTAURANT.gstin,
    },
    table: {
      id: table.id,
      tableNumber: table.tableNumber,
      capacity: table.capacity,
      token: table.token,
      status: table.status,
      guestCount: table.guestCount || 2,
    },
  });
}
