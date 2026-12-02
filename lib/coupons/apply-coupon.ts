/**
 * Server-side coupon eligibility + discount.
 * Cart may mix eligible and non-eligible items — discount applies only to eligible units.
 * No coupon code → callers skip this entirely (normal checkout unchanged).
 */

export type CouponCartItem = {
  productId: string;
  quantity: number;
  /** Unit price already resolved (sale/base). */
  unitPrice: number;
  categoryId?: string | null;
  /** Product showcasing / shop-menu section slugs. */
  showcasingSections?: string[] | null;
};

export type CouponForDiscount = {
  discountType: "PERCENTAGE" | "FIXED" | string;
  discountValue: unknown;
  maxDiscountAmount?: unknown;
  minPurchaseAmount?: unknown;
  minPurchaseIncludesDelivery?: boolean | null;
  /** When true, callers should force shipping to €0. */
  freeShipping?: boolean | null;
  includedProducts?: string[] | null;
  excludedProducts?: string[] | null;
  includedCategories?: string[] | null;
  excludedCategories?: string[] | null;
  includedShowcasingSections?: string[] | null;
  excludedShowcasingSections?: string[] | null;
  /** Max discountable qty per product id. Missing / 0 / negative = unlimited. */
  includedProductLimits?: unknown;
};

export type CouponDiscountResult =
  | {
      ok: true;
      discountAmount: number;
      eligibleSubtotal: number;
      eligibleItemCount: number;
    }
  | {
      ok: false;
      error: string;
      code:
        | "NO_ELIGIBLE_ITEMS"
        | "MIN_PURCHASE"
        | "INVALID";
    };

/** Parse admin JSON map { [productId]: maxQty }. Invalid entries ignored. */
export function parseIncludedProductLimits(
  raw: unknown
): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const id = String(key || "").trim();
    if (!id) continue;
    const n =
      typeof value === "number" ? value : parseInt(String(value ?? ""), 10);
    if (!Number.isFinite(n) || n <= 0) continue;
    out[id] = Math.floor(n);
  }
  return out;
}

export function normalizeIncludedProductLimitsInput(
  raw: unknown
): Record<string, number> {
  return parseIncludedProductLimits(raw);
}

function toMoney(value: unknown): number {
  if (value == null) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "object" && value !== null && "toNumber" in value) {
    try {
      return (value as { toNumber: () => number }).toNumber();
    } catch {
      return Number(value) || 0;
    }
  }
  const n = parseFloat(String(value));
  return Number.isFinite(n) ? n : 0;
}

export function isCartItemCouponEligible(
  item: CouponCartItem,
  coupon: CouponForDiscount
): boolean {
  const includedProducts = coupon.includedProducts || [];
  const excludedProducts = coupon.excludedProducts || [];
  const includedCategories = coupon.includedCategories || [];
  const excludedCategories = coupon.excludedCategories || [];
  const includedShowcasing = coupon.includedShowcasingSections || [];
  const excludedShowcasing = coupon.excludedShowcasingSections || [];
  const itemSections = item.showcasingSections || [];

  if (excludedProducts.includes(item.productId)) return false;
  if (
    item.categoryId &&
    excludedCategories.length > 0 &&
    excludedCategories.includes(item.categoryId)
  ) {
    return false;
  }
  if (
    excludedShowcasing.length > 0 &&
    itemSections.some((s) => excludedShowcasing.includes(s))
  ) {
    return false;
  }
  if (
    includedProducts.length > 0 &&
    !includedProducts.includes(item.productId)
  ) {
    return false;
  }
  // Include lists: category OR showcasing (OR). Empty lists = no restriction on that axis.
  const hasIncludeFilter =
    includedCategories.length > 0 || includedShowcasing.length > 0;
  if (hasIncludeFilter) {
    const catOk =
      includedCategories.length > 0 &&
      !!item.categoryId &&
      includedCategories.includes(item.categoryId);
    const scOk =
      includedShowcasing.length > 0 &&
      itemSections.some((s) => includedShowcasing.includes(s));
    if (!catOk && !scOk) return false;
  }
  return true;
}

export function getEligibleDiscountableQuantity(
  item: CouponCartItem,
  limits: Record<string, number>
): number {
  const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
  if (qty <= 0) return 0;
  const limit = limits[item.productId];
  if (limit == null || limit <= 0) return qty;
  return Math.min(qty, limit);
}

export function getEligibleSubtotal(
  items: CouponCartItem[],
  coupon: CouponForDiscount
): { eligibleSubtotal: number; eligibleItemCount: number } {
  const limits = parseIncludedProductLimits(coupon.includedProductLimits);
  let eligibleSubtotal = 0;
  let eligibleItemCount = 0;

  for (const item of items) {
    if (!isCartItemCouponEligible(item, coupon)) continue;
    const qty = getEligibleDiscountableQuantity(item, limits);
    if (qty <= 0) continue;
    const unit = Math.max(0, Number(item.unitPrice) || 0);
    eligibleSubtotal += unit * qty;
    eligibleItemCount += qty;
  }

  return {
    eligibleSubtotal: Math.round(eligibleSubtotal * 100) / 100,
    eligibleItemCount,
  };
}

/**
 * Compute discount for a cart. Does not check active/dates/usage — callers do that.
 * Min purchase uses full cart subtotal (+ optional delivery estimate).
 */
export function calculateCouponDiscount(opts: {
  coupon: CouponForDiscount;
  items: CouponCartItem[];
  /** Full cart merchandise subtotal (all items). */
  cartSubtotal: number;
  /** Used only when coupon.minPurchaseIncludesDelivery. */
  deliveryEstimate?: number;
}): CouponDiscountResult {
  const { coupon, items, cartSubtotal } = opts;
  const { eligibleSubtotal, eligibleItemCount } = getEligibleSubtotal(
    items,
    coupon
  );

  if (eligibleItemCount <= 0 || eligibleSubtotal <= 0) {
    return {
      ok: false,
      code: "NO_ELIGIBLE_ITEMS",
      error:
        "This coupon does not apply to any products in your cart.",
    };
  }

  const minPurchase = toMoney(coupon.minPurchaseAmount);
  if (minPurchase > 0) {
    const delivery =
      coupon.minPurchaseIncludesDelivery
        ? Math.max(0, Number(opts.deliveryEstimate) || 0)
        : 0;
    const amountForCheck = Math.max(0, Number(cartSubtotal) || 0) + delivery;
    if (amountForCheck < minPurchase) {
      const required = minPurchase - delivery;
      return {
        ok: false,
        code: "MIN_PURCHASE",
        error: `Minimum purchase amount of ${required.toFixed(2)}€ is required for this coupon${
          coupon.minPurchaseIncludesDelivery ? " (excluding delivery)" : ""
        }`,
      };
    }
  }

  const discountValue = toMoney(coupon.discountValue);
  const grantsFreeShipping = Boolean(coupon.freeShipping);

  // Free-shipping-only coupons may have discountValue 0.
  if (discountValue <= 0 && !grantsFreeShipping) {
    return { ok: false, code: "INVALID", error: "Invalid coupon discount" };
  }

  let discountAmount = 0;
  if (discountValue > 0) {
    if (String(coupon.discountType).toUpperCase() === "PERCENTAGE") {
      discountAmount = (eligibleSubtotal * discountValue) / 100;
      const max = toMoney(coupon.maxDiscountAmount);
      if (max > 0) {
        discountAmount = Math.min(discountAmount, max);
      }
    } else {
      discountAmount = Math.min(discountValue, eligibleSubtotal);
    }
    discountAmount = Math.min(discountAmount, eligibleSubtotal);
    discountAmount = Math.round(Math.max(0, discountAmount) * 100) / 100;
  }

  return {
    ok: true,
    discountAmount,
    eligibleSubtotal,
    eligibleItemCount,
  };
}
