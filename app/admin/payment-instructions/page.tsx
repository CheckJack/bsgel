"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { Loader2, Save } from "lucide-react";
import {
  DEFAULT_PAYMENT_FEE_CONFIG,
  type PaymentFeeConfig,
  type PaymentFeeMethod,
} from "@/lib/checkout/payment-fees";

type FormState = {
  mbwayPhone: string;
  bankAccountName: string;
  bankName: string;
  bankIban: string;
  bankBic: string;
};

const FEE_ROWS: { key: PaymentFeeMethod; label: string }[] = [
  { key: "STRIPE_CARD", label: "Card (Stripe)" },
  { key: "STRIPE_KLARNA", label: "Klarna" },
  { key: "MBWAY", label: "MB Way" },
  { key: "BANK_TRANSFER", label: "Bank transfer" },
];

export default function OfflinePaymentInstructionsPage() {
  const [form, setForm] = useState<FormState>({
    mbwayPhone: "",
    bankAccountName: "",
    bankName: "",
    bankIban: "",
    bankBic: "",
  });
  const [fees, setFees] = useState<PaymentFeeConfig>({ ...DEFAULT_PAYMENT_FEE_CONFIG });
  const [preview, setPreview] = useState({ mbwayHtml: "", bankTransferHtml: "" });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        setIsLoading(true);
        const res = await fetch("/api/admin/offline-payment-instructions");
        if (!res.ok) {
          toast("Failed to load payment instructions", "error");
          return;
        }
        const data = await res.json();
        setForm({
          mbwayPhone: data.mbwayPhone || "",
          bankAccountName: data.bankAccountName || "",
          bankName: data.bankName || "",
          bankIban: data.bankIban || "",
          bankBic: data.bankBic || "",
        });
        if (data.fees) {
          setFees({ ...DEFAULT_PAYMENT_FEE_CONFIG, ...data.fees });
        }
        setPreview({
          mbwayHtml: data.mbwayHtml || "",
          bankTransferHtml: data.bankTransferHtml || "",
        });
      } catch {
        toast("Failed to load payment instructions", "error");
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, []);

  const updateFee = (
    method: PaymentFeeMethod,
    field: "fixed" | "percent",
    value: string
  ) => {
    const n = parseFloat(value);
    setFees((prev) => ({
      ...prev,
      [method]: {
        ...prev[method],
        [field]: Number.isFinite(n) && n >= 0 ? n : 0,
      },
    }));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      const res = await fetch("/api/admin/offline-payment-instructions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, fees }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to save", "error");
        return;
      }
      setPreview({
        mbwayHtml: data.mbwayHtml || "",
        bankTransferHtml: data.bankTransferHtml || "",
      });
      if (data.fees) setFees({ ...DEFAULT_PAYMENT_FEE_CONFIG, ...data.fees });
      toast(
        data.bankIban
          ? "Payment settings saved"
          : "Saved — add the IBAN when you have it so bank transfer shows full details",
        data.bankIban ? "success" : "info",
        5000
      );
    } catch {
      toast("Failed to save payment instructions", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          Payment methods
        </h1>
        <p className="mt-1 text-gray-600 dark:text-gray-400">
          Offline payment details and optional fees per method. Fees update the checkout total when
          the customer selects a method.
        </p>
      </div>

      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Payment details</CardTitle>
              <CardDescription>
                Use the business MB Way number and IBAN. Without an IBAN, bank transfer still works but
                asks the customer to request it by email/phone.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="mbwayPhone">
                  MB Way phone
                </label>
                <Input
                  id="mbwayPhone"
                  value={form.mbwayPhone}
                  onChange={(e) => setForm((f) => ({ ...f, mbwayPhone: e.target.value }))}
                  placeholder="+351 935 172 295"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="bankAccountName">
                  Bank beneficiary
                </label>
                <Input
                  id="bankAccountName"
                  value={form.bankAccountName}
                  onChange={(e) => setForm((f) => ({ ...f, bankAccountName: e.target.value }))}
                  placeholder="BS Gel lda"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="bankName">
                  Bank
                </label>
                <Input
                  id="bankName"
                  value={form.bankName}
                  onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                  placeholder="Santander"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="bankIban">
                  IBAN
                </label>
                <Input
                  id="bankIban"
                  value={form.bankIban}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, bankIban: e.target.value.toUpperCase() }))
                  }
                  placeholder="PT50 ACCT-000003"
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium" htmlFor="bankBic">
                  BIC / SWIFT (optional)
                </label>
                <Input
                  id="bankBic"
                  value={form.bankBic}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, bankBic: e.target.value.toUpperCase() }))
                  }
                  placeholder="XXXXPTPL"
                  autoComplete="off"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment fees</CardTitle>
              <CardDescription>
                Optional fee added to the order total. Percent applies to (subtotal after discount +
                shipping). Leave both at 0 for no fee.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {FEE_ROWS.map(({ key, label }) => (
                <div
                  key={key}
                  className="grid grid-cols-1 gap-3 rounded-md border border-gray-200 p-3 dark:border-gray-700 sm:grid-cols-[1fr_7rem_7rem]"
                >
                  <p className="flex items-center text-sm font-medium text-gray-900 dark:text-gray-100">
                    {label}
                  </p>
                  <div>
                    <label className="mb-1 block text-xs text-gray-500" htmlFor={`${key}-fixed`}>
                      Fixed (€)
                    </label>
                    <Input
                      id={`${key}-fixed`}
                      type="number"
                      min={0}
                      step="0.01"
                      value={fees[key]?.fixed ?? 0}
                      onChange={(e) => updateFee(key, "fixed", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-gray-500" htmlFor={`${key}-percent`}>
                      Percent (%)
                    </label>
                    <Input
                      id={`${key}-percent`}
                      type="number"
                      min={0}
                      step="0.01"
                      value={fees[key]?.percent ?? 0}
                      onChange={(e) => updateFee(key, "percent", e.target.value)}
                    />
                  </div>
                </div>
              ))}
              <Button type="button" onClick={handleSave} disabled={isSaving} className="w-full sm:w-auto">
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save settings
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>MB Way preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="overflow-hidden bg-white [&_a]:text-brand-champagne"
                dangerouslySetInnerHTML={{ __html: preview.mbwayHtml }}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Bank transfer preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="overflow-hidden bg-white [&_a]:text-brand-champagne"
                dangerouslySetInnerHTML={{ __html: preview.bankTransferHtml }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
