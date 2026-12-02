"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { useCart } from "@/contexts/cart-context";
import { useLanguage } from "@/contexts/language-context";
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price";
import { productPath } from "@/lib/products/paths";
import { FreeShippingProgress } from "@/components/cart/free-shipping-progress";
import {
  CartCouponForm,
  CartEmptyState,
  CartLineQuantity,
  CartStockHint,
  CartTrustLine,
  cartLineStockLimit,
  useFeaturedProducts,
  type CartCouponState,
} from "@/components/cart/cart-ui";

export default function CartPage() {
  const { t, language } = useLanguage();
  const { data: session, status } = useSession();
  const router = useRouter();
  const { items, trainingItems, isLoading, removeItem, removeTrainingItem, itemCount } = useCart();
  const [coupon, setCoupon] = useState<CartCouponState>(null);
  const isEmpty = !isLoading && itemCount === 0;
  const featured = useFeaturedProducts(Boolean(session) && isEmpty);

  const couponItems = useMemo(
    () => items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
    [items]
  );

  if (status === "loading") {
    return <div className="container mx-auto px-4 py-8 text-center">{t("cart.loadingCart")}</div>;
  }

  if (!session) {
    return (
      <div className="container mx-auto max-w-md px-4 py-16 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#f6f5f3]">
          <ShoppingBag className="h-6 w-6 text-brand-black/60" strokeWidth={1.5} aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-semibold">{t("cart.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("cart.signInToContinue")}</p>
        <Link href="/login?callbackUrl=%2Fcart" className="mt-6 inline-block">
          <Button className="h-11 bg-brand-black px-8 hover:bg-brand-black/90">{t("cart.signIn")}</Button>
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return <div className="container mx-auto px-4 py-8 text-center">{t("cart.loadingCart")}</div>;
  }

  if (isEmpty) {
    return (
      <div className="container mx-auto px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="text-2xl font-bold sm:text-3xl md:text-4xl">{t("cart.title")}</h1>
        <CartEmptyState products={featured} />
      </div>
    );
  }

  const subtotal =
    items.reduce(
      (sum, item) =>
        sum +
        resolveEffectiveUnitPrice(item.product.price, item.product.salePrice) * item.quantity,
      0
    ) +
    trainingItems.reduce((sum, item) => sum + parseFloat(item.program.price), 0);
  const discount = coupon ? Math.min(coupon.discountAmount, subtotal) : 0;
  const total = Math.max(0, subtotal - discount);
  const formatTrainingSessionDate = (value: string) =>
    new Date(value).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="container mx-auto px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex items-baseline justify-between gap-4 sm:mb-8">
        <h1 className="text-2xl font-bold sm:text-3xl md:text-4xl">{t("cart.title")}</h1>
        <span className="text-sm text-muted-foreground">
          {itemCount === 1 ? t("cart.itemOne") : t("cart.items", { n: String(itemCount) })}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <FreeShippingProgress
            subtotal={subtotal - discount}
            freeShippingByCoupon={coupon?.freeShipping}
            className="mb-4 lg:hidden"
          />
          <ul className="divide-y divide-gray-200 border-y border-gray-200">
            {trainingItems.map((item) => (
              <li key={item.id} className="flex gap-4 py-5">
                <Link
                  href={`/training/${item.program.id}`}
                  className="relative h-24 w-24 shrink-0 overflow-hidden rounded-sm bg-brand-champagne/15 sm:h-28 sm:w-28"
                >
                  {item.program.image ? (
                    <Image
                      src={item.program.image}
                      alt={item.program.title}
                      fill
                      sizes="112px"
                      className="object-cover"
                      unoptimized={
                        item.program.image.startsWith("data:") ||
                        item.program.image.startsWith("blob:")
                      }
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-xs font-medium text-brand-champagne">
                      {t("cart.trainingBadge")}
                    </span>
                  )}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/training/${item.program.id}`}
                        className="line-clamp-2 text-sm font-medium text-brand-black hover:underline sm:text-base"
                      >
                        {item.program.title}
                      </Link>
                      <p className="mt-1 text-xs text-muted-foreground">{t("cart.trainingProgram")}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatTrainingSessionDate(item.session.startDate)}
                        {item.session.location ? ` · ${item.session.location}` : ""}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums sm:text-base">
                      {formatPrice(item.program.price)}
                    </p>
                  </div>
                  <div className="mt-auto pt-3">
                    <button
                      type="button"
                      onClick={() => removeTrainingItem(item.id)}
                      className="text-xs text-muted-foreground underline underline-offset-4 hover:text-red-600"
                    >
                      {t("cart.remove")}
                    </button>
                  </div>
                </div>
              </li>
            ))}
            {items.map((item) => {
              const unit = resolveEffectiveUnitPrice(item.product.price, item.product.salePrice);
              const stockLimit = cartLineStockLimit(item.product);
              return (
                <li key={item.id} className="flex gap-4 py-5">
                  <Link
                    href={productPath(item.product)}
                    className="relative h-24 w-24 shrink-0 overflow-hidden rounded-sm bg-[#f6f5f3] sm:h-28 sm:w-28"
                  >
                    {item.product.image ? (
                      <Image
                        src={item.product.image}
                        alt={item.product.name}
                        fill
                        sizes="112px"
                        className="object-contain p-1.5"
                        priority
                        loading="eager"
                        unoptimized={
                          item.product.image.startsWith("data:") ||
                          item.product.image.startsWith("blob:")
                        }
                      />
                    ) : (
                      <span className="flex h-full items-center justify-center text-xs text-gray-400">
                        {t("cart.noImage")}
                      </span>
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={productPath(item.product)}
                          className="line-clamp-2 text-sm font-medium text-brand-black hover:underline sm:text-base"
                        >
                          {item.product.name}
                        </Link>
                        <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                          {formatPrice(unit)}
                        </p>
                        <CartStockHint stockLimit={stockLimit} className="mt-1.5" />
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums sm:text-base">
                        {formatPrice(unit * item.quantity)}
                      </p>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-3 pt-3">
                      <CartLineQuantity
                        itemId={item.id}
                        quantity={item.quantity}
                        stockLimit={stockLimit}
                      />
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-xs text-muted-foreground underline underline-offset-4 hover:text-red-600"
                      >
                        {t("cart.remove")}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <Link
            href="/products"
            className="mt-4 inline-block text-sm text-brand-black underline underline-offset-4 hover:text-brand-black/70"
          >
            {t("cart.continueShopping")}
          </Link>
        </div>

        <div className="lg:sticky lg:top-[calc(var(--site-header-height,113px)+1.5rem)] lg:self-start">
          <div className="space-y-4 rounded-sm border border-gray-200 bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t("cart.orderSummary")}</h2>
            <FreeShippingProgress
              subtotal={subtotal - discount}
              freeShippingByCoupon={coupon?.freeShipping}
              compact
              className="hidden lg:block"
            />
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>{t("cart.subtotal")}</span>
                <span className="tabular-nums">{formatPrice(subtotal)}</span>
              </div>
              {coupon && discount > 0 ? (
                <div className="flex justify-between text-brand-black">
                  <span>
                    {t("cart.discount")} ({coupon.code})
                  </span>
                  <span className="tabular-nums">-{formatPrice(discount)}</span>
                </div>
              ) : null}
              {coupon?.freeShipping ? (
                <div className="flex justify-between">
                  <span>{t("checkout.shipping")}</span>
                  <span>{t("checkout.couponFreeShipping")}</span>
                </div>
              ) : null}
            </div>
            <CartCouponForm subtotal={subtotal} cartItems={couponItems} onChange={setCoupon} />
            <div className="flex justify-between border-t pt-4 text-base font-semibold sm:text-lg">
              <span>{coupon ? t("cart.estimatedTotal") : t("cart.total")}</span>
              <span className="tabular-nums">{formatPrice(total)}</span>
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">{t("cart.taxAtCheckout")}</p>
            <Button
              className="h-12 w-full bg-brand-black text-base hover:bg-brand-black/90"
              size="lg"
              onClick={() => router.push("/checkout")}
            >
              {t("cart.proceedToCheckout")}
            </Button>
            <CartTrustLine />
          </div>
        </div>
      </div>
    </div>
  );
}
