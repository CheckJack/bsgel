"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { productPath } from "@/lib/products/paths";
import { useCart } from "@/contexts/cart-context";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/contexts/language-context";
import { setAppScrollLocked, syncIosViewportHeight } from "@/lib/mobile-scroll-root";
import { toast } from "@/components/ui/toast";
import { resolveEffectiveUnitPrice } from "@/lib/pricing/effective-price";
import { FreeShippingProgress } from "@/components/cart/free-shipping-progress";
import {
  CartEmptyState,
  CartLineQuantity,
  CartStockHint,
  CartTrustLine,
  RecommendationStrip,
  cartLineStockLimit,
} from "@/components/cart/cart-ui";

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Product {
  id: string;
  slug?: string | null;
  name: string;
  price: string;
  salePrice?: string | null;
  image: string | null;
  featured?: boolean;
  outOfStock?: boolean;
}

const RECOMMENDATION_COUNT = 6;

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const { data: session, status: sessionStatus } = useSession();
  const router = useRouter();
  const { items, trainingItems, isLoading, removeItem, removeTrainingItem, itemCount, addItemDetailed } = useCart();
  const { t, language } = useLanguage();
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isSessionLoading = sessionStatus === "loading";
  const isCartReady = !isSessionLoading && !isLoading;

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const fadeInTimer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(fadeInTimer);
    }

    setShowRecommendations(false);
    setIsVisible(false);
    const fadeOutTimer = setTimeout(() => setShouldRender(false), 300);
    return () => clearTimeout(fadeOutTimer);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && isVisible) {
      setShowRecommendations(false);
      const timer = setTimeout(() => setShowRecommendations(true), 350);
      return () => clearTimeout(timer);
    }

    setShowRecommendations(false);
  }, [isOpen, isVisible]);

  // Product IDs only — quantity changes must not re-fetch / flicker the strip.
  const cartProductIdsKey = items
    .map((item) => item.product.id)
    .slice()
    .sort()
    .join(",");

  useEffect(() => {
    if (!isOpen) return;

    const fetchRecommendedProducts = async () => {
      const cartProductIds = cartProductIdsKey ? cartProductIdsKey.split(",") : [];
      // Keep existing tiles visible while refreshing after add/remove.
      if (recommendedProducts.length === 0) setIsLoadingProducts(true);
      try {
        let recommended: Product[] = [];

        try {
          const restockedRes = await fetch("/api/stock-alerts/restocked");
          if (restockedRes.ok) {
            const restockedData = await restockedRes.json();
            recommended.push(
              ...(restockedData.products || []).filter(
                (p: Product) => !cartProductIds.includes(p.id)
              )
            );
          }
        } catch {
          /* ignore */
        }

        const categoryIds = Array.from(
          new Set(
            items
              .map((item) => item.product.categoryId)
              .filter((id): id is string => id !== null)
          )
        );

        if (categoryIds.length > 0) {
          const categoryProductsArrays = await Promise.all(
            categoryIds.map((categoryId) =>
              fetch(`/api/products?categoryId=${categoryId}&limit=20`).then(async (res) => {
                if (!res.ok) return [];
                const data = await res.json();
                return Array.isArray(data) ? data : data.products || [];
              })
            )
          );

          recommended = Array.from(
            new Map(categoryProductsArrays.flat().map((p: Product) => [p.id, p])).values()
          )
            .filter((p: Product) => !cartProductIds.includes(p.id))
            .slice(0, RECOMMENDATION_COUNT);
        }

        if (recommended.length < RECOMMENDATION_COUNT) {
          const res = await fetch("/api/products?featured=true&limit=30");
          if (res.ok) {
            const data = await res.json();
            const featuredProducts = Array.isArray(data) ? data : data.products || [];
            recommended = [
              ...recommended,
              ...featuredProducts
                .filter(
                  (p: Product) =>
                    !cartProductIds.includes(p.id) && !recommended.some((r) => r.id === p.id)
                )
                .slice(0, RECOMMENDATION_COUNT - recommended.length),
            ];
          }
        }

        if (recommended.length === 0) {
          const res = await fetch(`/api/products?limit=${RECOMMENDATION_COUNT}`);
          if (res.ok) {
            const data = await res.json();
            const fallbackProducts = Array.isArray(data) ? data : data.products || [];
            recommended = fallbackProducts
              .filter((p: Product) => !cartProductIds.includes(p.id))
              .slice(0, RECOMMENDATION_COUNT);
          }
        }

        setRecommendedProducts(recommended.slice(0, RECOMMENDATION_COUNT));
      } catch (error) {
        console.error("Failed to fetch recommended products:", error);
        setRecommendedProducts([]);
      } finally {
        setIsLoadingProducts(false);
      }
    };

    void fetchRecommendedProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only reopen / product-set changes
  }, [isOpen, cartProductIdsKey]);

  useEffect(() => {
    if (isOpen) {
      setAppScrollLocked(true);
      document.body.style.overflow = "hidden";
    } else {
      setAppScrollLocked(false);
      document.body.style.overflow = "";
    }

    return () => {
      setAppScrollLocked(false);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const clearMobileCartChrome = () => {
      document.documentElement.style.removeProperty("--cart-drawer-top");
      document.documentElement.style.removeProperty("--cart-drawer-height");
    };

    // Size the mobile cart to the *visible* viewport (Safari URL bar),
    // same idea as the mobile menu — not 100lvh, which hides the footer CTAs.
    const syncMobileCartViewport = () => {
      if (!window.matchMedia("(max-width: 1023px)").matches) {
        clearMobileCartChrome();
        return;
      }

      syncIosViewportHeight();
      const vv = window.visualViewport;
      if (!vv) {
        document.documentElement.style.setProperty("--cart-drawer-top", "0px");
        document.documentElement.style.setProperty("--cart-drawer-height", "100dvh");
        return;
      }

      const top = Math.round(vv.offsetTop || 0);
      const height = Math.max(0, Math.round(vv.height));
      document.documentElement.style.setProperty("--cart-drawer-top", `${top}px`);
      document.documentElement.style.setProperty("--cart-drawer-height", `${height}px`);
    };

    syncMobileCartViewport();
    window.addEventListener("resize", syncMobileCartViewport, { passive: true });
    window.visualViewport?.addEventListener("resize", syncMobileCartViewport, { passive: true });
    window.visualViewport?.addEventListener("scroll", syncMobileCartViewport, { passive: true });

    return () => {
      clearMobileCartChrome();
      window.removeEventListener("resize", syncMobileCartViewport);
      window.visualViewport?.removeEventListener("resize", syncMobileCartViewport);
      window.visualViewport?.removeEventListener("scroll", syncMobileCartViewport);
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) onClose();
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!shouldRender || !mounted) return null;

  const subtotal =
    items.reduce(
      (sum, item) =>
        sum +
        resolveEffectiveUnitPrice(item.product.price, item.product.salePrice) * item.quantity,
      0
    ) +
    trainingItems.reduce((sum, item) => sum + parseFloat(item.program.price), 0);

  const formatTrainingSessionDate = (value: string) =>
    new Date(value).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const cartIdSet = new Set(cartProductIdsKey ? cartProductIdsKey.split(",") : []);
  const visibleRecommended = recommendedProducts.filter((p) => !cartIdSet.has(p.id));

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[1500] max-lg:inset-x-0 max-lg:bottom-auto max-lg:top-[var(--cart-drawer-top,0px)] max-lg:h-[var(--cart-drawer-height,100dvh)]"
      aria-hidden={!isVisible}
    >
      <div
        className={`pointer-events-none absolute inset-0 bg-black/40 transition-opacity duration-300 ${
          isVisible ? "pointer-events-auto opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`pointer-events-none absolute inset-y-0 right-0 flex h-dvh max-w-full transform transition-transform duration-300 ease-out max-lg:inset-0 max-lg:h-full max-lg:max-h-full max-lg:w-full ${
          isOpen && isVisible ? "pointer-events-auto translate-x-0" : "translate-x-full"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-full w-full bg-white shadow-[(-2px)_0_16px_rgba(0,0,0,0.06)] max-lg:shadow-none lg:w-auto">
          {isOpen && isVisible && (
            <div
              className={`hidden h-full w-[22rem] border-r border-gray-100 bg-white xl:block 2xl:w-[26rem] ${
                showRecommendations ? "opacity-100" : "opacity-0"
              } transition-opacity duration-300`}
            >
              <div className="flex h-full min-h-0 flex-col">
                <div className="flex h-[4.25rem] shrink-0 items-center justify-between border-b border-gray-200 px-5">
                  <h2 className="text-lg font-semibold leading-none text-brand-black">{t("cart.youMightLike")}</h2>
                  <div className="size-9 shrink-0" aria-hidden />
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                  {isLoadingProducts ? (
                    <p className="py-8 text-center text-sm text-gray-500">{t("cart.loadingProducts")}</p>
                  ) : visibleRecommended.length === 0 ? (
                    <p className="py-8 text-center text-sm text-gray-500">{t("cart.noRecommendations")}</p>
                  ) : (
                    <div className="space-y-4">
                      {visibleRecommended.map((product) => (
                        <div key={product.id} className="flex gap-3 border-b border-gray-100 pb-4 last:border-0">
                          <Link
                            href={productPath(product)}
                            onClick={onClose}
                            className="group flex min-w-0 flex-1 gap-3"
                          >
                            {product.image ? (
                              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-gray-100">
                                <Image
                                  src={product.image}
                                  alt={product.name}
                                  fill
                                  sizes="64px"
                                  className="object-contain"
                                  unoptimized={
                                    product.image.startsWith("data:") || product.image.startsWith("blob:")
                                  }
                                />
                              </div>
                            ) : (
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-gray-100 text-xs text-gray-400">
                                {t("cart.noImage")}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <h4 className="truncate text-sm font-medium text-brand-black group-hover:underline">
                                {product.name}
                              </h4>
                              <p className="mt-1 text-sm font-semibold text-brand-black">
                                {formatPrice(
                                  resolveEffectiveUnitPrice(product.price, product.salePrice)
                                )}
                              </p>
                              <button
                                type="button"
                                onClick={async (e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const result = await addItemDetailed(product.id, 1);
                                  if (result === "blocked") toast(t("cart.addFailedRetry"), "error");
                                }}
                                className="mt-1 text-xs text-gray-600 underline hover:text-brand-black"
                              >
                                {t("products.addToCart")}
                              </button>
                            </div>
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex h-full w-full flex-col bg-white lg:w-[min(100vw,24rem)] xl:w-[28rem]">
            <div className="flex h-[4.25rem] shrink-0 items-center justify-between border-b border-gray-200 px-5">
              <h2 className="text-lg font-semibold leading-none text-brand-black">{t("cart.title")}</h2>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full text-brand-black transition-colors hover:bg-gray-100"
                aria-label={t("cart.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {isSessionLoading || isLoading ? (
                <p className="py-8 text-center text-sm text-gray-500">{t("cart.loadingCart")}</p>
              ) : !session ? (
                <div className="py-10 text-center">
                  <p className="mx-auto mb-5 max-w-xs text-sm text-muted-foreground">
                    {t("cart.signInToContinue")}
                  </p>
                  <Link
                    href={`/login?callbackUrl=${encodeURIComponent(
                      typeof window !== "undefined" ? window.location.pathname : "/"
                    )}`}
                    onClick={onClose}
                  >
                    <Button className="h-11 bg-brand-black px-8 hover:bg-brand-black/90">
                      {t("cart.signIn")}
                    </Button>
                  </Link>
                </div>
              ) : isCartReady && itemCount === 0 ? (
                <CartEmptyState
                  compact
                  products={showRecommendations ? visibleRecommended : []}
                  onNavigate={onClose}
                />
              ) : (
                <>
                <FreeShippingProgress subtotal={subtotal} compact className="mb-4" />
                <div className="divide-y divide-gray-200">
                  {trainingItems.map((item) => (
                    <div key={item.id} className="flex gap-3 py-4 first:pt-0">
                      {item.program.image ? (
                        <Link
                          href={`/training/${item.program.id}`}
                          onClick={onClose}
                          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-gray-100"
                        >
                          <Image
                            src={item.program.image}
                            alt={item.program.title}
                            fill
                            sizes="64px"
                            className="object-cover"
                            unoptimized={
                              item.program.image.startsWith("data:") ||
                              item.program.image.startsWith("blob:")
                            }
                          />
                        </Link>
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-brand-champagne/15 text-xs font-medium text-brand-champagne">
                          {t("cart.trainingBadge")}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/training/${item.program.id}`}
                          onClick={onClose}
                          className="line-clamp-2 text-sm font-medium text-brand-black hover:underline"
                        >
                          {item.program.title}
                        </Link>
                        <p className="mt-1 text-xs text-gray-500">{t("cart.trainingProgram")}</p>
                        <p className="mt-1 text-sm text-gray-500">
                          {formatTrainingSessionDate(item.session.startDate)}
                          {item.session.location ? ` · ${item.session.location}` : ""}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col items-end justify-between">
                        <p className="text-sm font-semibold text-brand-black">
                          {formatPrice(item.program.price)}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void removeTrainingItem(item.id);
                          }}
                          className="relative z-10 text-xs text-red-600 hover:text-red-700"
                        >
                          {t("cart.remove")}
                        </button>
                      </div>
                    </div>
                  ))}

                  {items.map((item) => (
                    <div key={item.id} className="flex gap-3 py-4 first:pt-0">
                      {item.product.image ? (
                        <Link
                          href={productPath(item.product)}
                          onClick={onClose}
                          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-gray-100"
                        >
                          <Image
                            src={item.product.image}
                            alt={item.product.name}
                            fill
                            sizes="64px"
                            className="object-contain"
                            unoptimized={
                              item.product.image.startsWith("data:") ||
                              item.product.image.startsWith("blob:")
                            }
                          />
                        </Link>
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-gray-100 text-xs text-gray-400">
                          {t("cart.noImage")}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <Link
                          href={productPath(item.product)}
                          onClick={onClose}
                          className="line-clamp-2 text-sm font-medium text-brand-black hover:underline"
                        >
                          {item.product.name}
                        </Link>
                        <p className="mt-1 text-xs tabular-nums text-gray-500">
                          {formatPrice(
                            resolveEffectiveUnitPrice(item.product.price, item.product.salePrice)
                          )}
                        </p>
                        <CartStockHint
                          stockLimit={cartLineStockLimit(item.product)}
                          className="mt-1"
                        />
                        <CartLineQuantity
                          itemId={item.id}
                          quantity={item.quantity}
                          stockLimit={cartLineStockLimit(item.product)}
                          className="mt-2"
                        />
                      </div>

                      <div className="flex shrink-0 flex-col items-end justify-between">
                        <p className="text-sm font-semibold text-brand-black">
                          {formatPrice(
                            resolveEffectiveUnitPrice(
                              item.product.price,
                              item.product.salePrice
                            ) * item.quantity
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void removeItem(item.id);
                          }}
                          className="relative z-10 text-xs text-red-600 hover:text-red-700"
                        >
                          {t("cart.remove")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {showRecommendations && visibleRecommended.length > 0 ? (
                  <RecommendationStrip
                    title={t("cart.youMightLike")}
                    products={visibleRecommended}
                    onNavigate={onClose}
                    className="mt-4 border-t border-gray-200 pt-5 xl:hidden"
                  />
                ) : null}
                </>
              )}
            </div>

            {isCartReady && session && itemCount > 0 && (
              <div className="shrink-0 border-t border-gray-200 bg-white px-5 py-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-medium text-brand-black">{t("cart.subtotal")}</span>
                  <span className="text-base font-semibold tabular-nums text-brand-black">{formatPrice(subtotal)}</span>
                </div>
                <p className="mb-3 text-xs text-gray-500">{t("cart.taxAtCheckout")}</p>
                <div className="space-y-2">
                  <Button
                    className="h-11 w-full bg-brand-black hover:bg-brand-black/90"
                    onClick={() => {
                      onClose();
                      router.push("/checkout");
                    }}
                  >
                    {t("cart.proceedToCheckout")}
                  </Button>
                  <Link href="/cart" onClick={onClose} className="block">
                    <Button variant="outline" className="h-11 w-full">
                      {t("cart.viewFullCart")}
                    </Button>
                  </Link>
                </div>
                <CartTrustLine className="mt-3" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
