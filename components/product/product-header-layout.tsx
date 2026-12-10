"use client";

import { useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, ChevronRight, Leaf, Lock, Star, Truck } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import DOMPurify from "isomorphic-dompurify";
import { ensureImgAltInHtml } from "@/lib/html/ensure-img-alt";
import { QuantityStepper } from "./quantity-stepper";
import { ProductMobileBuyBar } from "./product-mobile-buy-bar";

export type ProductInfoTab = { id: string; label: string; html: string };

export type ProductStockState = "in" | "low" | "out";

export interface ProductHeaderLayoutProps {
  productName: string;
  priceLabel: string;
  originalPriceLabel?: string | null;
  rating: number;
  reviewCount: number;
  images: string[];
  categoryName: string | null;
  categoryId: string | null;
  breadcrumbs: { title: string; href: string }[];
  attributes: Record<string, Array<{ value: string; disabled?: boolean }>>;
  selectedAttributes: Record<string, string>;
  onAttributeSelect: (category: string, value: string) => void;
  quantity: number;
  maxQuantity?: number;
  onQuantityChange: (qty: number) => void;
  onAddToCart: () => void;
  onBuyNow: () => void;
  isAdding: boolean;
  hemaFree: boolean;
  isProfessional: boolean;
  stockState: ProductStockState;
  stockCount: number;
  /** Signed-in shopper cannot buy this product (certification). */
  purchaseBlocked?: boolean;
  eligibilityNotice?: ReactNode;
  onReviewsClick: () => void;
  /** Rich-text tabs with content (Details, How to use, …); empty ones are omitted by the caller. */
  infoTabs: ProductInfoTab[];
  catalogueTabContent?: ReactNode;
  shippingTabText: string;
  returnsTabText: string;
  /** Optional content under Buy now (e.g. admin-only colour try-on). */
  afterPurchaseActions?: ReactNode;
  labels: {
    select: string;
    variant: string;
    addToCart: string;
    buyNow: string;
    notifyMe: string;
    certificationRequired: string;
    shipping: string;
    returns: string;
    catalogue?: string;
    reviews: string;
    review: string;
    stars: string;
    firstReview: string;
    quantity: string;
    decrease: string;
    increase: string;
    hemaFree: string;
    professional: string;
    inStock: string;
    lowStock: (count: number) => string;
    outOfStock: string;
    trustShipping: string;
    trustSecure: string;
    trustOfficial: string;
    /** Display label for a product attribute key (e.g. Size → Tamanho). Falls back to the raw key. */
    attributeLabel: (key: string) => string;
  };
}

const RICH_TEXT_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "u",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "div",
  "span",
];

function ProductBadge({
  icon,
  children,
  tone = "neutral",
}: {
  icon?: ReactNode;
  children: ReactNode;
  tone?: "neutral" | "accent" | "muted";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em]",
        tone === "neutral" && "border-gray-200 text-brand-black/75",
        tone === "accent" && "border-pink-900 bg-pink-900 text-white",
        tone === "muted" && "border-gray-200 text-gray-500"
      )}
    >
      {icon}
      {children}
    </span>
  );
}

function isVideo(url: string) {
  if (!url) return false;
  return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url) || url.startsWith("data:video/");
}

function StarRating({ rating }: { rating: number }) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;

  return (
    <div className="flex items-center gap-0.5">
      {[...Array(5)].map((_, i) => {
        if (i < fullStars) {
          return <Star key={i} className="size-4 fill-amber-400 text-amber-400" />;
        }
        if (i === fullStars && hasHalfStar) {
          return (
            <div key={i} className="relative size-4">
              <Star className="absolute size-4 fill-gray-200 text-gray-200" />
              <div className="absolute inset-0 w-1/2 overflow-hidden">
                <Star className="size-4 fill-amber-400 text-amber-400" />
              </div>
            </div>
          );
        }
        return <Star key={i} className="size-4 fill-gray-200 text-gray-200" />;
      })}
    </div>
  );
}

function GalleryMedia({
  src,
  alt,
  priority,
}: {
  src: string;
  alt: string;
  priority?: boolean;
}) {
  if (isVideo(src)) {
    return (
      <video
        src={src}
        className="absolute inset-0 size-full object-contain"
        playsInline
        muted
        loop
        autoPlay
        preload={priority ? "auto" : "metadata"}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      className="!object-contain"
      sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 50vw"
      priority={priority}
      unoptimized={src.startsWith("data:") || src.startsWith("blob:") || !src.startsWith("http")}
    />
  );
}

function ProductMobileGalleryCarousel({
  images,
  productName,
}: {
  images: string[];
  productName: string;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, align: "start" });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  useEffect(() => {
    emblaApi?.reInit();
  }, [emblaApi, images]);

  if (images.length === 0) {
    return <div className="relative aspect-square w-full bg-gray-100" />;
  }

  return (
    <div className="w-full">
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {images.map((src, index) => (
            <div
              key={`${src}-${index}`}
              className="relative aspect-square min-w-0 shrink-0 grow-0 basis-full overflow-hidden bg-gray-50"
            >
              <GalleryMedia
                src={src}
                alt={`${productName} - ${index + 1}`}
                priority={index === 0}
              />
            </div>
          ))}
        </div>
      </div>

      {images.length > 1 ? (
        <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Product images">
          {images.map((_, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={index === selectedIndex}
              aria-label={`Image ${index + 1}`}
              onClick={() => emblaApi?.scrollTo(index)}
              className={cn(
                "carousel-dot h-1.5 w-1.5 rounded-full p-0 transition-colors sm:h-2 sm:w-2",
                index === selectedIndex ? "bg-brand-black" : "bg-gray-300"
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function GalleryThumb({ src, alt }: { src: string; alt: string }) {
  if (isVideo(src)) {
    return (
      <video
        src={src}
        className="absolute inset-0 size-full object-contain"
        muted
        playsInline
        preload="metadata"
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      className="!object-contain"
      sizes="80px"
      unoptimized={src.startsWith("data:") || src.startsWith("blob:") || !src.startsWith("http")}
    />
  );
}

/** Desktop/tablet: vertical thumbs + one square. Mobile carousel is separate. */
function ProductDesktopGallery({
  images,
  productName,
}: {
  images: string[];
  productName: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setSelectedIndex(0);
  }, [images]);

  const activeIndex = images.length === 0 ? 0 : Math.min(selectedIndex, images.length - 1);
  const activeSrc = images[activeIndex];
  const hasThumbs = images.length > 1;

  if (!activeSrc) {
    return <div className="relative aspect-square w-full bg-gray-100" />;
  }

  return (
    <div className="flex w-full gap-2.5 md:gap-3 lg:gap-3.5">
      {hasThumbs ? (
        <div
          className="flex shrink-0 flex-col gap-1.5 overflow-y-auto md:gap-2"
          role="tablist"
          aria-label="Product images"
        >
          {images.map((src, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={`${src}-${index}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`Image ${index + 1}`}
                onClick={() => setSelectedIndex(index)}
                className={cn(
                  "gallery-thumb-btn relative aspect-square shrink-0 overflow-hidden bg-gray-50 p-0",
                  "size-12 md:size-[3.25rem] lg:size-16",
                  "outline-none transition-shadow",
                  selected
                    ? "shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.28)]"
                    : "shadow-none hover:shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.12)] focus-visible:shadow-[inset_0_0_0_0.5px_rgba(0,0,0,0.28)]"
                )}
              >
                <GalleryThumb src={src} alt="" />
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="relative min-w-0 flex-1 aspect-square overflow-hidden bg-gray-50">
        <GalleryMedia
          key={activeSrc}
          src={activeSrc}
          alt={`${productName} - ${activeIndex + 1}`}
          priority
        />
      </div>
    </div>
  );
}

export function ProductHeaderLayout({
  productName,
  priceLabel,
  originalPriceLabel,
  rating,
  reviewCount,
  images,
  breadcrumbs,
  attributes,
  selectedAttributes,
  onAttributeSelect,
  quantity,
  maxQuantity,
  onQuantityChange,
  onAddToCart,
  onBuyNow,
  isAdding,
  hemaFree,
  isProfessional,
  stockState,
  stockCount,
  purchaseBlocked = false,
  eligibilityNotice,
  onReviewsClick,
  infoTabs,
  catalogueTabContent,
  shippingTabText,
  returnsTabText,
  afterPurchaseActions,
  labels,
}: ProductHeaderLayoutProps) {
  // Product-specific tabs replace the generic shipping/returns pair when present.
  const hasProductSpecificTabs = infoTabs.some((tab) =>
    tab.id === "howToUse" || tab.id === "ingredients" || tab.id === "specifications"
  );
  const tabs: Array<{ id: string; label: string }> = [
    ...infoTabs.map(({ id, label }) => ({ id, label })),
    ...(catalogueTabContent ? [{ id: "catalogue", label: labels.catalogue ?? "Catalogue" }] : []),
    ...(!hasProductSpecificTabs
      ? [
          { id: "shipping", label: labels.shipping },
          { id: "returns", label: labels.returns },
        ]
      : []),
  ];
  const [activeTab, setActiveTab] = useState<string>(tabs[0].id);
  const currentTab = tabs.some((tab) => tab.id === activeTab) ? activeTab : tabs[0].id;
  const activeInfoTab = infoTabs.find((tab) => tab.id === currentTab);

  const attributeEntries = Object.entries(attributes).filter(([, values]) => values.length > 0);
  const ratingDisplay = rating > 0 ? rating.toFixed(1) : null;
  const isOutOfStock = stockState === "out";
  const primaryLabel = purchaseBlocked
    ? labels.certificationRequired
    : isOutOfStock
      ? labels.notifyMe
      : labels.addToCart;
  const stepperLabels = {
    quantity: labels.quantity,
    decrease: labels.decrease,
    increase: labels.increase,
  };

  const purchaseRowRef = useRef<HTMLDivElement>(null);

  const detailTabs = (
    <div>
      <div
        className="mb-5 flex items-center gap-6 overflow-x-auto whitespace-nowrap border-b border-gray-200 [scrollbar-width:none] md:mb-6 md:flex-wrap [&::-webkit-scrollbar]:hidden"
        role="tablist"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`pdp-tab-${tab.id}`}
            aria-selected={currentTab === tab.id}
            aria-controls="pdp-tabpanel"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "-mb-px shrink-0 border-b-[1.5px] px-0 py-2.5 text-sm font-medium transition-colors",
              currentTab === tab.id
                ? "border-brand-black text-brand-black"
                : "border-transparent text-gray-500 hover:text-brand-black"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div id="pdp-tabpanel" role="tabpanel" aria-labelledby={`pdp-tab-${currentTab}`}>
        {activeInfoTab ? (
          <div
            className="product-details-prose prose prose-sm max-w-none text-gray-700"
            dangerouslySetInnerHTML={{
              __html: ensureImgAltInHtml(
                DOMPurify.sanitize(activeInfoTab.html, {
                  ALLOWED_TAGS: RICH_TEXT_TAGS,
                  ALLOWED_ATTR: ["href", "src", "alt", "class", "target", "rel"],
                }),
                productName
              ),
            }}
          />
        ) : null}
        {currentTab === "catalogue" && catalogueTabContent}
        {currentTab === "shipping" && (
          <p className="leading-relaxed text-gray-700">{shippingTabText}</p>
        )}
        {currentTab === "returns" && (
          <p className="leading-relaxed text-gray-700">{returnsTabText}</p>
        )}
      </div>
    </div>
  );

  const purchasePanel = (
    <>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm">
        <ol className="flex flex-wrap items-center gap-1.5 break-words text-brand-black sm:gap-2">
          {breadcrumbs.map((item, index) => (
            <li key={item.href} className="inline-flex items-center gap-1.5">
              {index > 0 && (
                <ChevronRight className="size-4 shrink-0 text-gray-400" aria-hidden />
              )}
              <Link
                href={item.href}
                className={cn(
                  "hover:text-brand-champagne transition-colors",
                  index === breadcrumbs.length - 1 && "font-medium"
                )}
              >
                {item.title}
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      <h1 className="mb-4 text-balance text-2xl font-bold leading-snug text-brand-black md:text-3xl lg:text-4xl">
        {productName}
      </h1>

      <div className="mb-5 flex flex-wrap items-center gap-2 md:mb-6">
        {hemaFree ? (
          <ProductBadge tone="accent" icon={<Leaf className="size-3" strokeWidth={2} />}>
            {labels.hemaFree}
          </ProductBadge>
        ) : null}
        {isProfessional ? (
          <ProductBadge icon={<BadgeCheck className="size-3" strokeWidth={2} />}>
            {labels.professional}
          </ProductBadge>
        ) : null}
        {stockState === "in" ? (
          <ProductBadge icon={<span className="size-1.5 rounded-full bg-brand-black/50" />}>
            {labels.inStock}
          </ProductBadge>
        ) : stockState === "low" ? (
          <ProductBadge icon={<span className="size-1.5 rounded-full bg-brand-black/50" />}>
            {labels.lowStock(stockCount)}
          </ProductBadge>
        ) : (
          <ProductBadge tone="muted">{labels.outOfStock}</ProductBadge>
        )}
      </div>

      <div className="mb-5 flex flex-wrap items-end gap-x-5 gap-y-2 md:mb-6">
        <div className="flex flex-col">
          {originalPriceLabel ? (
            <p className="text-sm text-brand-black/50 line-through md:text-base">
              {originalPriceLabel}
            </p>
          ) : null}
          <p className="text-xl font-bold tabular-nums text-brand-black md:text-2xl">{priceLabel}</p>
        </div>
        <button
          type="button"
          onClick={onReviewsClick}
          className="group flex items-center gap-2 pb-0.5 text-sm text-gray-600 transition-colors hover:text-brand-black"
        >
          {reviewCount > 0 ? (
            <>
              {ratingDisplay && <StarRating rating={rating} />}
              <span className="underline-offset-4 group-hover:underline">
                {ratingDisplay ? `${ratingDisplay} · ` : ""}
                {reviewCount} {reviewCount === 1 ? labels.review : labels.reviews}
              </span>
            </>
          ) : (
            <>
              <Star className="size-4 text-gray-300" />
              <span className="underline underline-offset-4">{labels.firstReview}</span>
            </>
          )}
        </button>
      </div>

      {eligibilityNotice ? <div className="mb-6">{eligibilityNotice}</div> : null}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAddToCart();
        }}
      >
        <div className="grid grid-cols-1 gap-6">
          {attributeEntries.map(([category, values], attrIndex) => {
            const selected = selectedAttributes[category] ?? values[0]?.value;
            const useSelect = values.length > 5 && attrIndex === 0;

            return (
              <div key={category} className="flex flex-col">
                <label className="mb-2 text-sm font-medium text-brand-black">
                  {labels.attributeLabel(category)}
                </label>
                {useSelect ? (
                  <Select
                    value={selected}
                    onChange={(e) => onAttributeSelect(category, e.target.value)}
                    className="min-h-11 rounded-none border-gray-300"
                  >
                    <option value="">{labels.select}</option>
                    {values.map((v) => (
                      <option key={v.value} value={v.value} disabled={v.disabled}>
                        {v.value}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="flex flex-wrap gap-3">
                    {values.map((v) => {
                      const isSelected = selected === v.value;
                      return (
                        <button
                          key={v.value}
                          type="button"
                          disabled={v.disabled}
                          onClick={() => onAttributeSelect(category, v.value)}
                          className={cn(
                            "inline-flex min-h-10 items-center justify-center border px-4 py-2 text-sm font-medium transition-colors",
                            isSelected
                              ? "border-brand-black bg-brand-black text-white"
                              : "border-gray-300 bg-white text-brand-black hover:border-brand-black",
                            v.disabled && "pointer-events-none opacity-25"
                          )}
                        >
                          {v.value}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className={cn(attributeEntries.length > 0 ? "mt-8" : "mt-2")}>
          <div ref={purchaseRowRef} className="flex gap-3">
            {!isOutOfStock && !purchaseBlocked ? (
              <QuantityStepper
                value={quantity}
                onChange={onQuantityChange}
                max={maxQuantity}
                labels={stepperLabels}
                className="w-[8.5rem] shrink-0"
              />
            ) : null}
            <Button
              type="submit"
              disabled={isAdding || purchaseBlocked}
              className="h-12 flex-1 rounded-none bg-brand-black text-white hover:bg-brand-black/90 disabled:opacity-60"
            >
              {primaryLabel}
            </Button>
          </div>
          {!isOutOfStock && !purchaseBlocked ? (
            <Button
              type="button"
              variant="outline"
              className="mt-3 h-12 w-full rounded-none border-gray-300 hover:border-brand-black"
              onClick={onBuyNow}
              disabled={isAdding}
            >
              {labels.buyNow}
            </Button>
          ) : null}
          {afterPurchaseActions}
          <ul className="mt-6 grid grid-cols-3 gap-2 border-t border-gray-100 pt-5 text-center text-[11px] leading-snug text-gray-600">
            <li className="flex flex-col items-center gap-1.5">
              <Truck className="size-[18px] text-brand-black/70" strokeWidth={1.5} />
              {labels.trustShipping}
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Lock className="size-[18px] text-brand-black/70" strokeWidth={1.5} />
              {labels.trustSecure}
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <BadgeCheck className="size-[18px] text-brand-black/70" strokeWidth={1.5} />
              {labels.trustOfficial}
            </li>
          </ul>
        </div>
      </form>
    </>
  );

  return (
    <header className="w-full bg-white" data-product-header>
      {/*
        Phone (< md): carousel. Tablet+ (md): one square + thumbs; free page scroll.
      */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start md:gap-8 lg:gap-12">
        <div className="md:hidden">
          <ProductMobileGalleryCarousel images={images} productName={productName} />
        </div>

        <div className="hidden md:block md:pl-[4%] md:pr-2 md:pt-10 lg:sticky lg:top-[calc(var(--site-header-height,113px)+1rem)] lg:self-start lg:pl-[5vw] lg:pr-3 lg:pt-20">
          <ProductDesktopGallery images={images} productName={productName} />
        </div>

        <div
          className={cn(
            "relative px-[5%] pb-6 pt-6",
            "md:px-0 md:pb-16 md:pt-10 md:pl-6 md:pr-[4%]",
            "lg:pb-20 lg:pt-20 lg:pl-12 lg:pr-[5vw] xl:pl-20"
          )}
        >
          <div className="w-full max-w-md bg-white md:max-w-none lg:max-w-md">
            {purchasePanel}
            <div className="mt-8 md:mt-9 lg:mt-10">{detailTabs}</div>
          </div>
        </div>
      </div>
      {!purchaseBlocked ? (
        <ProductMobileBuyBar
          anchorRef={purchaseRowRef}
          priceLabel={priceLabel}
          originalPriceLabel={originalPriceLabel}
          quantity={quantity}
          maxQuantity={maxQuantity}
          onQuantityChange={onQuantityChange}
          onPrimary={onAddToCart}
          primaryLabel={primaryLabel}
          isBusy={isAdding}
          hideStepper={isOutOfStock}
          stepperLabels={stepperLabels}
        />
      ) : null}
    </header>
  );
}
