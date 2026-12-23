"use client";

import { useEffect, useState } from "react";
import {
  CardCvcElement,
  CardExpiryElement,
  CardNumberElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { useLanguage } from "@/contexts/language-context";
import { formatPrice } from "@/lib/utils";
import { OfflinePaymentPanel } from "@/components/checkout/offline-payment-panel";
import {
  PaymentMethodBrands,
  type CheckoutPaymentChoice,
} from "@/components/checkout/payment-method-brands";
import type { OfflinePaymentDetails } from "@/lib/checkout/offline-payment-instructions";
import {
  calculatePaymentFee,
  checkoutChoiceToPaymentMethod,
  type PaymentFeeConfig,
} from "@/lib/checkout/payment-fees-shared";

const fieldStyle = {
  base: {
    fontSize: "16px",
    lineHeight: "24px",
    color: "#1a1a1a",
    fontFamily: "Helvetica, Arial, sans-serif",
    "::placeholder": {
      color: "#9ca3af",
    },
  },
  invalid: {
    color: "#9e2146",
  },
};

function StripeField({ children }: { children: React.ReactNode }) {
  return (
    <div className="stripe-card-field h-11 rounded-md border border-gray-200 bg-white px-3 py-2.5">
      {children}
    </div>
  );
}

type Props = {
  paymentChoice: CheckoutPaymentChoice;
  onPaymentChoiceChange: (value: CheckoutPaymentChoice) => void;
  offlineDetails: OfflinePaymentDetails | null;
  expiryDays: number;
  /** Subtotal after discount + shipping (base used for fee %). */
  feeBaseAmount: number;
  paymentFees: PaymentFeeConfig;
  isProcessing: boolean;
};

export function PaymentMethodSection({
  paymentChoice,
  onPaymentChoiceChange,
  offlineDetails,
  expiryDays,
  feeBaseAmount,
  paymentFees,
  isProcessing,
}: Props) {
  const { t } = useLanguage();
  const stripe = useStripe();
  const elements = useElements();
  const [cardReady, setCardReady] = useState(false);

  useEffect(() => {
    if (paymentChoice === "CARD") {
      setCardReady(false);
    }
  }, [paymentChoice]);

  const methods = (
    [
      ["CARD", t("checkout.payCard")],
      ["KLARNA", t("checkout.payKlarna")],
      ["MBWAY", t("checkout.payMbway")],
      ["BANK", t("checkout.payBank")],
    ] as const
  );

  const stripeReady = Boolean(stripe && elements);

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("checkout.choosePaymentMethod")}</p>

      <div className="grid gap-2">
        {methods.map(([value, label]) => {
          const fee = calculatePaymentFee(
            checkoutChoiceToPaymentMethod(value),
            feeBaseAmount,
            paymentFees
          );
          const selected = paymentChoice === value;

          return (
            <div key={value} className="space-y-2">
              <label
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-sm border p-3 ${
                  selected
                    ? "border-brand-champagne bg-[#faf9f7]"
                    : "border-gray-200"
                }`}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <input
                    type="radio"
                    name="paymentChoice"
                    className="mt-1 shrink-0"
                    checked={selected}
                    onChange={() => onPaymentChoiceChange(value)}
                    disabled={isProcessing}
                  />
                  <div className="min-w-0">
                    <span className="block text-sm leading-snug sm:text-base">
                      {label}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {fee > 0
                        ? `${t("checkout.paymentFee")}: +${formatPrice(fee)}`
                        : t("checkout.noPaymentFee")}
                    </span>
                  </div>
                </div>
                <PaymentMethodBrands method={value} />
              </label>

              {selected && value === "CARD" && (
                <div className="space-y-3 rounded-md border border-gray-200 bg-white p-3 sm:p-4">
                  {!stripeReady ? (
                    <p className="text-sm text-muted-foreground">
                      {t("checkout.cardLoading")}
                    </p>
                  ) : (
                    <>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-600">
                          {t("checkout.cardNumber")}
                        </label>
                        <StripeField>
                          <CardNumberElement
                            options={{
                              showIcon: true,
                              placeholder: t("checkout.cardNumberPlaceholder"),
                              style: fieldStyle,
                            }}
                            onReady={() => setCardReady(true)}
                          />
                        </StripeField>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-600">
                            {t("checkout.cardExpiry")}
                          </label>
                          <StripeField>
                            <CardExpiryElement
                              options={{
                                placeholder: t("checkout.cardExpiryPlaceholder"),
                                style: fieldStyle,
                              }}
                            />
                          </StripeField>
                        </div>
                        <div>
                          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-gray-600">
                            {t("checkout.cardCvc")}
                          </label>
                          <StripeField>
                            <CardCvcElement
                              options={{
                                placeholder: "CVC",
                                style: fieldStyle,
                              }}
                            />
                          </StripeField>
                        </div>
                      </div>
                      {!cardReady && (
                        <p className="text-xs text-muted-foreground">
                          {t("checkout.cardLoading")}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              {selected && value === "KLARNA" && (
                <p className="px-1 text-sm text-muted-foreground">
                  {t("checkout.klarnaHint")}
                </p>
              )}

              {selected &&
                (value === "MBWAY" || value === "BANK") &&
                offlineDetails && (
                  <OfflinePaymentPanel
                    method={value}
                    details={offlineDetails}
                    expiryDays={expiryDays}
                  />
                )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
