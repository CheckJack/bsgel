"use client";

import { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { useSession } from "next-auth/react";
import { useLanguage } from "@/contexts/language-context";
import { cn, formatPrice } from "@/lib/utils";

type ShippingHint = {
  zone: { name: string; freeShippingThreshold: number | null } | null;
  fromSavedAddress: boolean;
  otherZonesThreshold: number | null;
};

let cachedHint: ShippingHint | null = null;
let cachedForUser: string | null = null;
let inflight: Promise<ShippingHint | null> | null = null;

function loadHint(userId: string): Promise<ShippingHint | null> {
  if (cachedHint && cachedForUser === userId) return Promise.resolve(cachedHint);
  if (inflight && cachedForUser === userId) return inflight;
  cachedForUser = userId;
  inflight = fetch("/api/cart/shipping-hint", { cache: "no-store" })
    .then((res) => (res.ok ? (res.json() as Promise<ShippingHint>) : null))
    .then((data) => {
      if (data && cachedForUser === userId) cachedHint = data;
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

function useShippingHint(): ShippingHint | null {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;
  const [hint, setHint] = useState<ShippingHint | null>(
    userId && cachedForUser === userId ? cachedHint : null
  );

  useEffect(() => {
    if (!userId) {
      setHint(null);
      return;
    }
    let cancelled = false;
    void loadHint(userId).then((data) => {
      if (!cancelled) setHint(data);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return hint;
}

type Props = {
  /** Merchandise subtotal after any cart coupon discount. */
  subtotal: number;
  /** Coupon grants free shipping regardless of threshold. */
  freeShippingByCoupon?: boolean;
  className?: string;
  compact?: boolean;
};

export function FreeShippingProgress({
  subtotal,
  freeShippingByCoupon = false,
  className,
  compact = false,
}: Props) {
  const { t } = useLanguage();
  const hint = useShippingHint();
  const threshold = hint?.zone?.freeShippingThreshold ?? null;

  if (!freeShippingByCoupon && (threshold == null || threshold <= 0)) return null;

  const unlocked = freeShippingByCoupon || subtotal >= (threshold ?? 0);
  const remaining = Math.max(0, (threshold ?? 0) - subtotal);
  const pct = unlocked ? 100 : Math.min(100, Math.max(4, (subtotal / (threshold || 1)) * 100));

  return (
    <div
      className={cn(
        "rounded-sm border border-brand-black/10 bg-[#faf9f7]",
        compact ? "px-3 py-2.5" : "px-4 py-3",
        className
      )}
    >
      <div className="flex items-center gap-2 text-sm text-brand-black">
        <Truck className="h-4 w-4 shrink-0 text-brand-black/60" aria-hidden />
        <span className="min-w-0 leading-snug">
          {unlocked
            ? t("cart.freeShippingUnlocked")
            : t("cart.freeShippingRemaining", { amount: formatPrice(remaining) })}
        </span>
      </div>
      <div
        className="mt-2 h-1 w-full overflow-hidden rounded-full bg-brand-black/10"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
      >
        <div
          className="h-full rounded-full bg-brand-black transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      {!unlocked && hint?.otherZonesThreshold ? (
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
          {t("cart.freeShippingOtherZones", { amount: formatPrice(hint.otherZonesThreshold) })}
        </p>
      ) : null}
    </div>
  );
}
