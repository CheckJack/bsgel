import "server-only";

import { db } from "@/lib/db";
import type { ShopPaymentMethod } from "@prisma/client";
import {
  DEFAULT_PAYMENT_FEE_CONFIG,
  PAYMENT_FEES_KEY,
  mergePaymentFeeConfig,
  calculatePaymentFee,
  shopMethodToFeeMethod as shopMethodToFeeMethodShared,
  type PaymentFeeConfig,
  type PaymentFeeMethod,
} from "@/lib/checkout/payment-fees-shared";

export * from "@/lib/checkout/payment-fees-shared";

export function shopMethodToFeeMethod(
  method: ShopPaymentMethod | string | null | undefined
): PaymentFeeMethod | null {
  return shopMethodToFeeMethodShared(method);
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
