import { db } from "@/lib/db";
import type { ShopPaymentMethod } from "@prisma/client";

export const PAYMENT_FEES_KEY = "checkout_payment_fees";

export type PaymentFeeMethod =
  | "STRIPE_CARD"
  | "STRIPE_KLARNA"
  | "MBWAY"
  | "BANK_TRANSFER";

export type CheckoutPaymentChoice = "CARD" | "KLARNA" | "MBWAY" | "BANK";

export type PaymentFeeRule = {
  /** Fixed fee in EUR */
  fixed: number;
  /** Percentage of (subtotal after discount + shipping) */
  percent: number;
};

export type PaymentFeeConfig = Record<PaymentFeeMethod, PaymentFeeRule>;

const ZERO: PaymentFeeRule = { fixed: 0, percent: 0 };

export const DEFAULT_PAYMENT_FEE_CONFIG: PaymentFeeConfig = {
  STRIPE_CARD: { ...ZERO },
  STRIPE_KLARNA: { ...ZERO },
  MBWAY: { ...ZERO },
  BANK_TRANSFER: { ...ZERO },
};

function sanitizeRule(raw: unknown): PaymentFeeRule {
  if (!raw || typeof raw !== "object") return { ...ZERO };
  const obj = raw as Record<string, unknown>;
  const fixed = Number(obj.fixed);
  const percent = Number(obj.percent);
  return {
    fixed: Number.isFinite(fixed) && fixed > 0 ? Math.round(fixed * 100) / 100 : 0,
    percent:
      Number.isFinite(percent) && percent > 0 ? Math.round(percent * 100) / 100 : 0,
  };
}

export function mergePaymentFeeConfig(raw: unknown): PaymentFeeConfig {
  const obj =
    typeof raw === "string"
      ? (() => {
          try {
            return JSON.parse(raw);
          } catch {
            return {};
          }
        })()
      : raw && typeof raw === "object"
        ? raw
        : {};

  const source = obj as Record<string, unknown>;
  return {
    STRIPE_CARD: sanitizeRule(source.STRIPE_CARD),
    STRIPE_KLARNA: sanitizeRule(source.STRIPE_KLARNA),
    MBWAY: sanitizeRule(source.MBWAY),
    BANK_TRANSFER: sanitizeRule(source.BANK_TRANSFER),
  };
}

export function checkoutChoiceToPaymentMethod(
  choice: CheckoutPaymentChoice
): PaymentFeeMethod {
  switch (choice) {
    case "KLARNA":
      return "STRIPE_KLARNA";
    case "MBWAY":
      return "MBWAY";
    case "BANK":
      return "BANK_TRANSFER";
    case "CARD":
    default:
      return "STRIPE_CARD";
  }
}

export function shopMethodToFeeMethod(
  method: ShopPaymentMethod | string | null | undefined
): PaymentFeeMethod | null {
  if (!method) return null;
  if (
    method === "STRIPE_CARD" ||
    method === "STRIPE_KLARNA" ||
    method === "MBWAY" ||
    method === "BANK_TRANSFER"
  ) {
    return method;
  }
  return null;
}

/** Fee from (subtotal after discount + shipping). */
export function calculatePaymentFee(
  method: PaymentFeeMethod,
  baseAmount: number,
  config: PaymentFeeConfig = DEFAULT_PAYMENT_FEE_CONFIG
): number {
  const rule = config[method] || ZERO;
  const base = Math.max(0, Number(baseAmount) || 0);
  const fee = rule.fixed + (base * rule.percent) / 100;
  return Math.round(Math.max(0, fee) * 100) / 100;
}

export async function getPaymentFeeConfig(): Promise<PaymentFeeConfig> {
  const row = await db.systemSettings.findUnique({
    where: { key: PAYMENT_FEES_KEY },
  });
  if (!row?.value) return { ...DEFAULT_PAYMENT_FEE_CONFIG };
  return mergePaymentFeeConfig(row.value);
}

export async function savePaymentFeeConfig(
  config: PaymentFeeConfig
): Promise<PaymentFeeConfig> {
  const cleaned = mergePaymentFeeConfig(config);
  await db.systemSettings.upsert({
    where: { key: PAYMENT_FEES_KEY },
    update: {
      value: JSON.stringify(cleaned),
      description: "Checkout payment method fees (fixed EUR + percent)",
    },
    create: {
      key: PAYMENT_FEES_KEY,
      value: JSON.stringify(cleaned),
      description: "Checkout payment method fees (fixed EUR + percent)",
    },
  });
  return cleaned;
}

export async function resolvePaymentFee(
  method: PaymentFeeMethod,
  baseAmount: number
): Promise<number> {
  const config = await getPaymentFeeConfig();
  return calculatePaymentFee(method, baseAmount, config);
}
