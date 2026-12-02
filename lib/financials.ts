import {
  ManualPaymentReviewStatus,
  ShopPaymentMethod,
  type OrderStatus,
} from "@prisma/client";

export function money(n: number) {
  return Math.round(n * 100) / 100;
}

export type OrderPaymentFields = {
  status: OrderStatus | string;
  shopPaymentMethod: ShopPaymentMethod | null;
  manualPaymentStatus: ManualPaymentReviewStatus | null;
};

export function isOfflineMethod(method: ShopPaymentMethod | null) {
  return (
    method === ShopPaymentMethod.MBWAY ||
    method === ShopPaymentMethod.BANK_TRANSFER
  );
}

/** Non-cancelled order counts as recognized sale (may be unpaid). */
export function isSaleOrder(order: OrderPaymentFields) {
  return order.status !== "CANCELLED";
}

/** Money actually received / confirmed. */
export function isPaidOrder(order: OrderPaymentFields) {
  if (order.status === "CANCELLED") return false;
  if (isOfflineMethod(order.shopPaymentMethod)) {
    return order.manualPaymentStatus === ManualPaymentReviewStatus.CONFIRMED;
  }
  // Card / Klarna / legacy: non-pending, or has a payment method after checkout
  return order.status !== "PENDING" || !!order.shopPaymentMethod;
}

/** Sold but payment not yet confirmed (typically offline awaiting review). */
export function isOutstandingOrder(order: OrderPaymentFields) {
  return isSaleOrder(order) && !isPaidOrder(order);
}

export function parsePeriod(period: string | null): {
  start: Date;
  end: Date;
  label: string;
} {
  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const now = new Date();
  const p = (period || "30").toLowerCase();

  if (p === "mtd" || p === "this_month") {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    start.setHours(0, 0, 0, 0);
    return { start, end, label: "mtd" };
  }

  if (p === "last_month") {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    start.setHours(0, 0, 0, 0);
    const lastEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { start, end: lastEnd, label: "last_month" };
  }

  if (p === "ytd" || p === "year") {
    const start = new Date(now.getFullYear(), 0, 1);
    start.setHours(0, 0, 0, 0);
    return { start, end, label: "ytd" };
  }

  const days = Math.min(Math.max(parseInt(p, 10) || 30, 1), 366);
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  start.setHours(0, 0, 0, 0);
  return { start, end, label: String(days) };
}

export function monthBounds(year: number, month: number) {
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  return { start, end };
}

export const EXPENSE_CATEGORIES = [
  "PRODUCT_PURCHASE",
  "ADVERTISING",
  "DELIVERY_PACKAGING",
  "SOFTWARE",
  "SALARIES",
  "RENT",
  "OTHER",
] as const;

export const GOAL_METRICS = [
  "NET_SALES",
  "PRODUCT_SALES",
  "TRAINING_SALES",
  "PAYMENTS_RECEIVED",
  "GROSS_PROFIT",
] as const;

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number];
export type GoalMetricValue = (typeof GOAL_METRICS)[number];
