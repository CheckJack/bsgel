"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Lock, Plus, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { QuantityStepper } from "@/components/product/quantity-stepper";
import { toast } from "@/components/ui/toast";
import { useCart } from "@/contexts/cart-context";
import { useLanguage } from "@/contexts/language-context";
import { cn, formatPrice } from "@/lib/utils";
import { productPath } from "@/lib/products/paths";
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price";
import {
  readStoredCartCoupon,
  storeCartCoupon,
  translateCouponError,
} from "@/lib/cart/cart-coupon";

const LOW_STOCK_DISPLAY_THRESHOLD = 2;
const QUANTITY_COMMIT_DELAY_MS = 450;

export type RecommendedProduct = {
  id: string;
  slug?: string | null;
  name: string;
  price: string;
  salePrice?: string | null;
  image: string | null;
  outOfStock?: boolean;
};

/** Stock limit for a cart line; null when the product doesn't track stock. */
export function cartLineStockLimit(product: {
  stockQuantity?: number | null;
  outOfStock?: boolean;
}): number | null {
  if (product.outOfStock) return 0;
  return typeof product.stockQuantity === "number" ? Math.max(0, product.stockQuantity) : null;
}

export function CartLineQuantity({
  itemId,
  quantity,
  stockLimit,
  className,
}: {
  itemId: string;
  quantity: number;
  stockLimit: number | null;
  className?: string;
}) {
  const { updateQuantity } = useCart();
  const { t } = useLanguage();
  const [value, setValue] = useState(quantity);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!timer.current) setValue(quantity);
  }, [quantity]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    []
  );

  const onChange = (next: number) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      if (next !== quantity) void updateQuantity(itemId, next);
    }, QUANTITY_COMMIT_DELAY_MS);
  };

  return (
    <QuantityStepper
      value={value}
      onChange={onChange}
      max={stockLimit && stockLimit > 0 ? stockLimit : undefined}
      disabled={stockLimit === 0}
      size="sm"
      className={cn("w-[7.25rem]", className)}
      labels={{
        decrease: t("cart.decreaseQuantity"),
        increase: t("cart.increaseQuantity"),
        quantity: t("cart.quantity"),
      }}
    />
  );
}

export function CartStockHint({
  stockLimit,
  className,
}: {
  stockLimit: number | null;
  className?: string;
}) {
  const { t } = useLanguage();
  if (stockLimit === null || stockLimit > LOW_STOCK_DISPLAY_THRESHOLD) return null;

  const label =
    stockLimit <= 0
      ? t("cart.outOfStockLine")
      : stockLimit === 1
        ? t("cart.lowStockOne")
        : t("cart.lowStockFew", { n: String(stockLimit) });

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em]",
        stockLimit <= 0 ? "text-brand-black/45" : "text-brand-black/70",
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          stockLimit <= 0 ? "bg-brand-black/25" : "bg-brand-black/50"
        )}
        aria-hidden
      />
      {label}
    </span>
  );
}

export function CartTrustLine({ className }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <p
      className={cn(
        "flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground",
        className
      )}
    >
      <Lock className="h-3 w-3 shrink-0" aria-hidden />
      <span>
        {t("cart.trustSecure")} · {t("cart.trustVat")} · {t("cart.trustShipping")}
      </span>
    </p>
  );
}

function RecommendationCard({
  product,
  onNavigate,
  className,
}: {
  product: RecommendedProduct;
  onNavigate?: () => void;
  className?: string;
}) {
  const { addItemDetailed } = useCart();
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);

  return (
    <div className={cn("flex w-36 shrink-0 snap-start flex-col", className)}>
      <Link
        href={productPath(product)}
        onClick={onNavigate}
        className="relative block aspect-square overflow-hidden"
      >
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="144px"
            className="object-contain"
            unoptimized={product.image.startsWith("data:") || product.image.startsWith("blob:")}
          />
        ) : (
          <span className="flex h-full items-center justify-center text-xs text-gray-400">
            {t("cart.noImage")}
          </span>
        )}
      </Link>
      <Link
        href={productPath(product)}
        onClick={onNavigate}
        className="mt-2 line-clamp-2 min-h-[2.5rem] text-xs font-medium leading-snug text-brand-black hover:underline"
      >
        {product.name}
      </Link>
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tabular-nums text-brand-black">
          {formatPrice(resolveEffectiveUnitPrice(product.price, product.salePrice))}
        </span>
        <button
          type="button"
          disabled={adding}
          onClick={async () => {
            setAdding(true);
            try {
              const result = await addItemDetailed(product.id, 1);
              if (result === "blocked") toast(t("cart.addFailedRetry"), "error");
            } finally {
              setAdding(false);
            }
          }}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-brand-black/20 text-brand-black transition-colors hover:bg-brand-black hover:text-white disabled:opacity-40"
          aria-label={`${t("products.addToCart")}: ${product.name}`}
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

export function RecommendationStrip({
  title,
  products,
  onNavigate,
  className,
}: {
  title: string;
  products: RecommendedProduct[];
  onNavigate?: () => void;
  className?: string;
}) {
  const visible = products.filter((p) => !p.outOfStock);
  if (visible.length === 0) return null;

  return (
    <section className={className}>
      <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-black/60">
        {title}
      </h3>
      <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {visible.map((product) => (
          <RecommendationCard key={product.id} product={product} onNavigate={onNavigate} />
        ))}
      </div>
    </section>
  );
}

export function useFeaturedProducts(enabled: boolean, limit = 8): RecommendedProduct[] {
  const [products, setProducts] = useState<RecommendedProduct[]>([]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch(`/api/products?featured=true&limit=${limit}&skipReviews=true`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data) ? data : data.products || [];
        setProducts(list.slice(0, limit));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled, limit]);

  return products;
}

export function CartEmptyState({
  products,
  onNavigate,
  compact = false,
}: {
  products: RecommendedProduct[];
  onNavigate?: () => void;
  compact?: boolean;
}) {
  const { t } = useLanguage();

  return (
    <div className={cn("text-center", compact ? "py-6" : "py-10 sm:py-14")}>
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f6f5f3]">
        <ShoppingBag className="h-6 w-6 text-brand-black/60" strokeWidth={1.5} aria-hidden />
      </span>
      <h2 className={cn("mt-4 font-semibold text-brand-black", compact ? "text-base" : "text-xl sm:text-2xl")}>
        {t("cart.emptyTitle")}
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">{t("cart.emptyBody")}</p>
      <div className={cn("mx-auto mt-6 flex max-w-sm flex-col gap-2", !compact && "sm:flex-row sm:justify-center")}>
        <Link href="/products" onClick={onNavigate} className="block">
          <Button className="h-11 w-full bg-brand-black px-6 hover:bg-brand-black/90">
            {t("cart.exploreProducts")}
          </Button>
        </Link>
        <Link href="/colours" onClick={onNavigate} className="block">
          <Button variant="outline" className="h-11 w-full px-6">
            {t("cart.exploreColours")}
          </Button>
        </Link>
      </div>
      {products.length > 0 ? (
        <div className={cn("text-left", compact ? "mt-8" : "mx-auto mt-12 max-w-4xl")}>
          <RecommendationStrip
            title={t("cart.popularPicks")}
            products={products}
            onNavigate={onNavigate}
          />
        </div>
      ) : null}
    </div>
  );
}

export type CartCouponState = {
  code: string;
  discountAmount: number;
  freeShipping: boolean;
} | null;

/**
 * Cart-page coupon preview. The code is handed to checkout via sessionStorage
 * and re-validated there; this never changes what the order charges.
 */
export function CartCouponForm({
  subtotal,
  cartItems,
  onChange,
}: {
  subtotal: number;
  cartItems: Array<{ productId: string; quantity: number }>;
  onChange: (coupon: CartCouponState) => void;
}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<CartCouponState>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cartKey = JSON.stringify(cartItems);
  const restored = useRef(false);

  const validate = async (raw: string, quiet = false) => {
    const value = raw.trim().toUpperCase();
    if (!value) {
      setError(t("checkout.couponEnterCode"));
      return;
    }
    setBusy(true);
    if (!quiet) setError("");
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: value, subtotal, cartItems }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.valid) {
        setApplied(null);
        onChange(null);
        storeCartCoupon(null);
        setCode(value);
        setOpen(true);
        setError(translateCouponError(data?.error, t));
        return;
      }
      const next: CartCouponState = {
        code: data.coupon.code,
        discountAmount: parseFloat(data.discountAmount) || 0,
        freeShipping: Boolean(data.freeShipping ?? data.coupon?.freeShipping),
      };
      setApplied(next);
      onChange(next);
      storeCartCoupon(next.code);
      setCode(next.code);
      setError("");
    } catch {
      setError(t("checkout.couponFailed"));
    } finally {
      setBusy(false);
    }
  };

  // Restore once, then re-check whenever cart contents change.
  useEffect(() => {
    const stored = restored.current ? applied?.code : readStoredCartCoupon();
    restored.current = true;
    if (stored && cartItems.length > 0) void validate(stored, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on cart contents
  }, [cartKey]);

  const remove = () => {
    setApplied(null);
    onChange(null);
    storeCartCoupon(null);
    setCode("");
    setError("");
  };

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-sm border border-brand-black/10 bg-[#faf9f7] px-3 py-2.5">
        <div className="min-w-0 text-sm">
          <p className="font-medium text-brand-black">
            {t("cart.couponAppliedLabel", { code: applied.code })}
          </p>
          <p className="text-xs text-muted-foreground">{t("cart.couponAtCheckout")}</p>
        </div>
        <button
          type="button"
          onClick={remove}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brand-black/60 hover:bg-white hover:text-brand-black"
          aria-label={t("cart.couponRemove")}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm text-brand-black underline underline-offset-4 hover:text-brand-black/70"
      >
        {t("cart.couponTitle")}
      </button>
    );
  }

  return (
    <div className="space-y-1.5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void validate(code);
        }}
      >
        <Input
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError("");
          }}
          placeholder={t("cart.couponPlaceholder")}
          aria-label={t("cart.couponPlaceholder")}
          autoCapitalize="characters"
          autoComplete="off"
          className="h-10 min-w-0 flex-1 uppercase placeholder:normal-case"
          autoFocus
        />
        <Button type="submit" variant="outline" className="h-10 shrink-0" disabled={busy || !code.trim()}>
          {busy ? t("cart.couponApplying") : t("cart.couponApply")}
        </Button>
      </form>
      {error ? (
        <p className="text-xs text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
