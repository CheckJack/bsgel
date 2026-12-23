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
} from "@/lib/checkout/payment-fees-shared";
import { useLanguage } from "@/contexts/language-context";

type FormState = {
  mbwayPhone: string;
  bankAccountName: string;
  bankName: string;
  bankIban: string;
  bankBic: string;
};

const FEE_ROWS: { key: PaymentFeeMethod; labelKey: string }[] = [
  { key: "STRIPE_CARD", labelKey: "admin.paymentInstructions.feeCard" },
  { key: "STRIPE_KLARNA", labelKey: "admin.paymentInstructions.feeKlarna" },
  { key: "MBWAY", labelKey: "admin.paymentInstructions.feeMbway" },
  { key: "BANK_TRANSFER", labelKey: "admin.paymentInstructions.feeBankTransfer" },
];

export default function OfflinePaymentInstructionsPage() {
  const { t } = useLanguage();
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
          toast(t("admin.paymentInstructions.loadFailed"), "error");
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
        toast(t("admin.paymentInstructions.loadFailed"), "error");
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
        toast(data.error || t("admin.paymentInstructions.saveFailed"), "error");
        return;
      }
      setPreview({
        mbwayHtml: data.mbwayHtml || "",
        bankTransferHtml: data.bankTransferHtml || "",
      });
      if (data.fees) setFees({ ...DEFAULT_PAYMENT_FEE_CONFIG, ...data.fees });
      toast(
        data.bankIban
          ? t("admin.paymentInstructions.saved")
          : t("admin.paymentInstructions.savedNoIban"),
        data.bankIban ? "success" : "info",
        5000
      );
    } catch {
      toast(t("admin.paymentInstructions.saveFailedRetry"), "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.paymentInstructions.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.paymentInstructions.subtitle")}
          </p>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle>{t("admin.paymentInstructions.detailsTitle")}</CardTitle>
              <CardDescription>
                {t("admin.paymentInstructions.detailsDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80" htmlFor="mbwayPhone">
                  {t("admin.paymentInstructions.mbwayPhone")}
                </label>
                <Input
                  id="mbwayPhone"
                  value={form.mbwayPhone}
                  onChange={(e) => setForm((f) => ({ ...f, mbwayPhone: e.target.value }))}
                  placeholder="+351 935 172 295"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80" htmlFor="bankAccountName">
                  {t("admin.paymentInstructions.bankBeneficiary")}
                </label>
                <Input
                  id="bankAccountName"
                  value={form.bankAccountName}
                  onChange={(e) => setForm((f) => ({ ...f, bankAccountName: e.target.value }))}
                  placeholder="BS Gel lda"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80" htmlFor="bankName">
                  {t("admin.paymentInstructions.bank")}
                </label>
                <Input
                  id="bankName"
                  value={form.bankName}
                  onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
                  placeholder="Santander"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80" htmlFor="bankIban">
                  {t("admin.paymentInstructions.iban")}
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
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80" htmlFor="bankBic">
                  {t("admin.paymentInstructions.bicOptional")}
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

          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle>{t("admin.paymentInstructions.feesTitle")}</CardTitle>
              <CardDescription>
                {t("admin.paymentInstructions.feesDescription")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {FEE_ROWS.map(({ key, labelKey }) => (
                <div
                  key={key}
                  className="grid grid-cols-1 gap-3 rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/50 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:grid-cols-[1fr_7rem_7rem]"
                >
                  <p className="flex items-center text-sm font-medium text-[#211f1c] dark:text-white">
                    {t(labelKey)}
                  </p>
                  <div>
                    <label className="mb-1 block text-xs text-brand-champagne" htmlFor={`${key}-fixed`}>
                      {t("admin.paymentInstructions.fixedEur")}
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
                    <label className="mb-1 block text-xs text-brand-champagne" htmlFor={`${key}-percent`}>
                      {t("admin.paymentInstructions.percent")}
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
                    {t("common.saving")}
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    {t("admin.paymentInstructions.saveSettings")}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle>{t("admin.paymentInstructions.mbwayPreview")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="admin-offline-payment-preview overflow-hidden rounded-md border border-brand-champagne/15 bg-[#f7f5f2] text-[#211f1c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white [&_a]:text-pink-900 dark:[&_a]:text-brand-sweet-bianca"
                dangerouslySetInnerHTML={{ __html: preview.mbwayHtml }}
              />
            </CardContent>
          </Card>
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle>{t("admin.paymentInstructions.bankTransferPreview")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="admin-offline-payment-preview overflow-hidden rounded-md border border-brand-champagne/15 bg-[#f7f5f2] text-[#211f1c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white [&_a]:text-pink-900 dark:[&_a]:text-brand-sweet-bianca"
                dangerouslySetInnerHTML={{ __html: preview.bankTransferHtml }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
