import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function getRangeStart(range: string): string | null {
  const now = new Date();
  if (range === "TODAY") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return start.toISOString();
  }
  if (range === "YESTERDAY") {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    return start.toISOString();
  }
  if (range === "WEEK") {
    const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return start.toISOString();
  }
  if (range === "MONTH") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return start.toISOString();
  }
  return null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const range = (searchParams.get("range") || "TODAY").toUpperCase();
  const rangeStart = getRangeStart(range);

  if (!isSupabaseConfigured) {
    return NextResponse.json({
      success: true,
      mode: "MOCK",
      range,
      summary: {
        grossRevenuePaise: 0,
        subtotalPaise: 0,
        taxPaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        serviceChargePaise: 0,
        billCount: 0,
      },
      paymentSplit: { CASH: 0, UPI_QR: 0, CARD: 0, ONLINE: 0 },
      topDishes: [],
      bills: [],
      auditLogs: [],
    });
  }

  try {
    let billsQuery = supabase
      .from("bills")
      .select(
        "id, invoice_number, subtotal_paise, tax_amount_paise, service_charge_paise, total_amount_paise, status, created_at, payments(payment_method, amount_paise), table_sessions(tables(table_number))"
      )
      .eq("status", "PAID")
      .order("created_at", { ascending: false });

    let itemsQuery = supabase
      .from("order_items")
      .select("name_snapshot, quantity, price_snapshot_paise, status, updated_at")
      .neq("status", "CANCELLED");

    if (rangeStart) {
      billsQuery = billsQuery.gte("created_at", rangeStart);
      itemsQuery = itemsQuery.gte("updated_at", rangeStart);
    }

    const auditQuery = supabase
      .from("audit_logs")
      .select("id, action, details, created_at, staff(name, role)")
      .order("created_at", { ascending: false })
      .limit(50);

    const [billsRes, itemsRes, auditRes] = await Promise.all([
      billsQuery,
      itemsQuery,
      auditQuery,
    ]);

    if (billsRes.error) throw billsRes.error;
    if (itemsRes.error) throw itemsRes.error;

    const bills = billsRes.data || [];
    let grossRevenuePaise = 0;
    let subtotalPaise = 0;
    let taxPaise = 0;
    let serviceChargePaise = 0;
    const paymentSplit: Record<string, number> = { CASH: 0, UPI_QR: 0, CARD: 0, ONLINE: 0 };

    const formattedBills = bills.map((b) => {
      grossRevenuePaise += b.total_amount_paise || 0;
      subtotalPaise += b.subtotal_paise || 0;
      taxPaise += b.tax_amount_paise || 0;
      serviceChargePaise += b.service_charge_paise || 0;

      const payments = (b.payments || []) as Array<{ payment_method: string; amount_paise: number }>;
      for (const p of payments) {
        const key = p.payment_method in paymentSplit ? p.payment_method : "UPI_QR";
        paymentSplit[key] += p.amount_paise || 0;
      }

      const sessionJoin = b.table_sessions as unknown as {
        tables?: { table_number?: number } | null;
      } | null;

      return {
        invoiceNumber: b.invoice_number || b.id.slice(0, 8),
        tableNumber: sessionJoin?.tables?.table_number || 0,
        createdAt: b.created_at,
        subtotalPaise: b.subtotal_paise,
        taxPaise: b.tax_amount_paise,
        serviceChargePaise: b.service_charge_paise || 0,
        totalPaise: b.total_amount_paise,
        methods: payments.map((p) => p.payment_method).join(" + ") || "UPI_QR",
      };
    });

    // Aggregate top-selling dishes
    const dishMap = new Map<string, { name: string; quantity: number; revenuePaise: number }>();
    for (const it of itemsRes.data || []) {
      const existing = dishMap.get(it.name_snapshot);
      const rev = (it.price_snapshot_paise || 0) * (it.quantity || 0);
      if (existing) {
        existing.quantity += it.quantity || 0;
        existing.revenuePaise += rev;
      } else {
        dishMap.set(it.name_snapshot, {
          name: it.name_snapshot,
          quantity: it.quantity || 0,
          revenuePaise: rev,
        });
      }
    }

    const topDishes = Array.from(dishMap.values())
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .slice(0, 10);

    const cgstPaise = Math.floor(taxPaise / 2);
    const sgstPaise = taxPaise - cgstPaise;

    const auditLogs = (auditRes.data || []).map((log) => {
      const staffJoin = log.staff as unknown as { name?: string; role?: string } | null;
      return {
        id: log.id,
        action: log.action,
        details: log.details,
        createdAt: log.created_at,
        staffName: staffJoin?.name || "System",
        staffRole: staffJoin?.role || "STAFF",
      };
    });

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      range,
      summary: {
        grossRevenuePaise,
        subtotalPaise,
        taxPaise,
        cgstPaise,
        sgstPaise,
        serviceChargePaise,
        billCount: bills.length,
      },
      paymentSplit,
      topDishes,
      bills: formattedBills,
      auditLogs,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
