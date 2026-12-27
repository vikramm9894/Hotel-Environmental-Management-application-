import type { KitchenTicket, KitchenOrderItem } from "@/components/kitchen/OrderTicketCard";
import { MOCK_MENU_ITEMS } from "@/lib/mockData";
import { calculateGST, calculateServiceCharge } from "@/lib/money";

export interface BillLineItem {
  name: string;
  quantity: number;
  unitPricePaise: number;
  taxPercent: number;
  lineSubtotalPaise: number;
  lineTaxPaise: number;
}

export interface TableBillSummary {
  tableNumber: number;
  items: BillLineItem[];
  itemsCount: number;
  subtotalPaise: number;
  discountPaise: number;
  gstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  serviceChargePaise: number;
  roundOffPaise: number;
  totalAmountPaise: number;
}

function resolveFallbackPricePaise(name: string): number {
  const match = MOCK_MENU_ITEMS.find(
    (m) => m.name.toLowerCase() === name.toLowerCase()
  );
  return match?.pricePaise ?? 0;
}

/** Returns all active (non-cancelled) tickets for a given table. */
export function getOrdersForTable(
  orders: KitchenTicket[],
  tableNumber: number
): KitchenTicket[] {
  return orders.filter(
    (order) =>
      order.tableNumber === tableNumber && order.overallStatus !== "CANCELLED"
  );
}

/** Collects kitchen-ready items waiting to be served at a given table. */
export function getReadyItemsForTable(
  orders: KitchenTicket[],
  tableNumber: number
): Array<{ orderToken: string; item: KitchenOrderItem }> {
  const readyList: Array<{ orderToken: string; item: KitchenOrderItem }> = [];
  for (const order of getOrdersForTable(orders, tableNumber)) {
    if (order.overallStatus === "SERVED") continue;
    for (const item of order.items) {
      if (item.status === "READY") {
        readyList.push({ orderToken: order.orderToken, item });
      }
    }
  }
  return readyList;
}

/**
 * Aggregates non-cancelled ordered items for a table using integer paise math.
 * Computes exact Indian GST split (CGST + SGST), optional discount, voluntary
 * CCPA service charge, and standard nearest-₹1 invoice rounding.
 */
export function computeTableBill(
  orders: KitchenTicket[],
  tableNumber: number,
  applyServiceCharge: boolean = false,
  serviceChargePercent: number = 5,
  discountPaise: number = 0
): TableBillSummary {
  const lineMap = new Map<string, BillLineItem>();
  let itemsCount = 0;

  for (const order of getOrdersForTable(orders, tableNumber)) {
    for (const item of order.items) {
      if (item.status === "CANCELLED") continue;

      const unitPricePaise = item.pricePaise ?? resolveFallbackPricePaise(item.name);
      const taxPercent = item.taxPercent ?? 5;
      const lineSubtotalPaise = unitPricePaise * item.quantity;
      const lineTaxPaise = calculateGST(lineSubtotalPaise, taxPercent);

      itemsCount += item.quantity;
      const key = `${item.name}__${unitPricePaise}__${taxPercent}`;
      const existing = lineMap.get(key);

      if (existing) {
        existing.quantity += item.quantity;
        existing.lineSubtotalPaise += lineSubtotalPaise;
        existing.lineTaxPaise += lineTaxPaise;
      } else {
        lineMap.set(key, {
          name: item.name,
          quantity: item.quantity,
          unitPricePaise,
          taxPercent,
          lineSubtotalPaise,
          lineTaxPaise,
        });
      }
    }
  }

  const items = Array.from(lineMap.values());
  const subtotalPaise = items.reduce((sum, li) => sum + li.lineSubtotalPaise, 0);
  const rawGstPaise = items.reduce((sum, li) => sum + li.lineTaxPaise, 0);

  const safeDiscountPaise = Math.max(0, Math.min(Math.round(discountPaise), subtotalPaise));
  const taxablePaise = subtotalPaise - safeDiscountPaise;

  const gstPaise =
    subtotalPaise > 0 && safeDiscountPaise > 0
      ? Math.round((rawGstPaise * taxablePaise) / subtotalPaise)
      : rawGstPaise;

  // Split evenly into CGST + SGST with remainder on SGST (zero 1-paise loss)
  const cgstPaise = Math.floor(gstPaise / 2);
  const sgstPaise = gstPaise - cgstPaise;

  const serviceChargePaise = applyServiceCharge
    ? calculateServiceCharge(taxablePaise, serviceChargePercent)
    : 0;

  const preRoundPaise = taxablePaise + gstPaise + serviceChargePaise;
  const roundedPaise = Math.round(preRoundPaise / 100) * 100;
  const roundOffPaise = roundedPaise - preRoundPaise;

  return {
    tableNumber,
    items,
    itemsCount,
    subtotalPaise,
    discountPaise: safeDiscountPaise,
    gstPaise,
    cgstPaise,
    sgstPaise,
    serviceChargePaise,
    roundOffPaise,
    totalAmountPaise: roundedPaise,
  };
}
