"use client";

import { useEffect, useState } from "react";
import { Loader2, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

type ShipOrderTrackingModalProps = {
  isOpen: boolean;
  isSubmitting?: boolean;
  initialUrl?: string | null;
  onClose: () => void;
  onConfirm: (trackingUrl: string) => void;
};

export function ShipOrderTrackingModal({
  isOpen,
  isSubmitting = false,
  initialUrl = "",
  onClose,
  onConfirm,
}: ShipOrderTrackingModalProps) {
  const { t } = useLanguage();
  const [url, setUrl] = useState(initialUrl || "");
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setUrl(initialUrl || "");
      setError("");
    }
  }, [isOpen, initialUrl]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      setError(t("orders.trackingUrlRequired"));
      return;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setError(t("orders.trackingUrlInvalid"));
        return;
      }
    } catch {
      setError(t("orders.trackingUrlInvalid"));
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        className="relative w-full max-w-md rounded-md border border-brand-champagne/25 bg-white p-6 shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-md bg-pink-900 p-2 text-white">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">
                {t("orders.trackingModalTitle")}
              </h2>
              <p className="mt-1 text-sm text-brand-champagne dark:text-white/55">
                {t("orders.trackingModalDescription")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/50 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
            aria-label={t("common.close")}
            disabled={isSubmitting}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="tracking-url"
              className="mb-1.5 block text-sm font-medium text-[#211f1c] dark:text-white"
            >
              {t("orders.trackingUrlLabel")} <span className="text-pink-900">*</span>
            </label>
            <input
              id="tracking-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError("");
              }}
              className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
              disabled={isSubmitting}
              autoFocus
            />
            {error ? <p className="mt-1.5 text-sm text-red-600">{error}</p> : null}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="border-brand-champagne/30"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-brand-black text-white hover:bg-pink-900"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t("orders.trackingModalConfirm")
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
