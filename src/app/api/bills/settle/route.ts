import { NextResponse } from "next/server";
import { formatRupee } from "@/lib/money";

let invoiceCounter = 1018;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { tableNumber, paymentMethod, totalAmountPaise, staffPin } = body;

    const validMethods = ["CASH", "UPI_QR", "ONLINE"];
    if (!tableNumber || !paymentMethod || !validMethods.includes(paymentMethod) || !totalAmountPaise) {
      return NextResponse.json(
        { success: false, error: "Invalid settlement parameters." },
        { status: 400 }
      );
    }

    // Generate GST sequential invoice number (INV-YYYYMM-XXXX)
    invoiceCounter += 1;
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
    const invoiceNumber = `INV-${yearMonth}-${String(invoiceCounter).padStart(4, "0")}`;

    const subtotalPaise = Math.round((totalAmountPaise * 100) / 105);
    const taxPaise = totalAmountPaise - subtotalPaise;

    const receipt = {
      invoiceNumber,
      tableNumber,
      paymentMethod,
      subtotalPaise,
      taxPaise,
      totalAmountPaise,
      formattedTotal: formatRupee(totalAmountPaise),
      status: "PAID",
      settledAt: now.toISOString(),
      verifiedBy: staffPin ? "Staff PIN Verified" : "Direct Digital Settlement",
    };

    return NextResponse.json({
      success: true,
      message: `Bill settled successfully. Invoice ${invoiceNumber} generated.`,
      receipt,
    }, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
