import { formatPrice } from "@/lib/utils";

type Translate = (key: string, params?: Record<string, string>) => string;

const STORAGE_KEY = "bs-cart-coupon";

/** Coupon code chosen in the cart, handed to checkout (which re-validates it). */
export function readStoredCartCoupon(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY);
    return value?.trim() ? value.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function storeCartCoupon(code: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (code?.trim()) window.sessionStorage.setItem(STORAGE_KEY, code.trim().toUpperCase());
    else window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

/** Maps English API coupon errors to localized copy. */
export function translateCouponError(error: unknown, t: Translate): string {
  const message = typeof error === "string" ? error : "";
  if (!message) return t("checkout.couponFailed");
  if (/coupon code is required/i.test(message)) return t("checkout.couponEnterCode");
  if (/invalid coupon code/i.test(message)) return t("checkout.couponNotFound");
  if (/not active/i.test(message)) return t("checkout.couponInactive");
  if (/not yet valid/i.test(message)) return t("checkout.couponNotYetValid");
  if (/expired/i.test(message)) return t("checkout.couponExpired");
  if (/maximum usage limit/i.test(message)) return t("checkout.couponUserLimit");
  if (/usage limit/i.test(message)) return t("checkout.couponUsageLimit");
  if (/does not apply/i.test(message)) return t("checkout.couponNoEligibleItems");
  const min = message.match(/minimum purchase amount of ([\d.]+)/i);
  if (min) return t("checkout.couponMinPurchase", { amount: formatPrice(Number(min[1])) });
  return t("checkout.couponFailed");
}
