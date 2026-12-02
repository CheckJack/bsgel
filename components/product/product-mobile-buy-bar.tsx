"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { getAppScrollIntersectionRoot } from "@/lib/mobile-scroll-root";
import { QuantityStepper } from "./quantity-stepper";

type ProductMobileBuyBarProps = {
  /** Main in-page purchase row; the bar shows only while it is off-screen. */
  anchorRef: RefObject<HTMLElement>;
  priceLabel: string;
  originalPriceLabel?: string | null;
  quantity: number;
  maxQuantity?: number;
  onQuantityChange: (qty: number) => void;
  onPrimary: () => void;
  primaryLabel: string;
  isBusy: boolean;
  hideStepper?: boolean;
  stepperLabels: { decrease: string; increase: string; quantity: string };
};

const MOBILE_QUERY = "(max-width: 767px)";

export function ProductMobileBuyBar({
  anchorRef,
  priceLabel,
  originalPriceLabel,
  quantity,
  maxQuantity,
  onQuantityChange,
  onPrimary,
  primaryLabel,
  isBusy,
  hideStepper,
  stepperLabels,
}: ProductMobileBuyBarProps) {
  const [visible, setVisible] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const mq = window.matchMedia(MOBILE_QUERY);
    let observer: IntersectionObserver | null = null;

    const setup = () => {
      observer?.disconnect();
      if (!mq.matches) {
        setVisible(false);
        return;
      }
      observer = new IntersectionObserver(
        ([entry]) => setVisible(!entry.isIntersecting),
        { root: getAppScrollIntersectionRoot(), threshold: 0 }
      );
      observer.observe(anchor);
    };

    setup();
    mq.addEventListener("change", setup);
    return () => {
      observer?.disconnect();
      mq.removeEventListener("change", setup);
    };
  }, [anchorRef]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.pdpBuybar = visible ? "visible" : "mounted";
    const height = barRef.current?.offsetHeight;
    if (height) root.style.setProperty("--pdp-buybar-h", `${height}px`);
  }, [visible]);

  useEffect(() => {
    const root = document.documentElement;
    return () => {
      delete root.dataset.pdpBuybar;
      root.style.removeProperty("--pdp-buybar-h");
    };
  }, []);

  return (
    <div
      ref={barRef}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 backdrop-blur-sm md:hidden",
        "shadow-[0_-8px_24px_rgba(0,0,0,0.06)] transition-[transform,visibility] duration-300 ease-out",
        "pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3",
        visible ? "visible translate-y-0" : "pointer-events-none invisible translate-y-full"
      )}
      aria-hidden={!visible}
    >
      <div className="flex items-center gap-3 px-4">
        <div className="flex min-w-0 shrink-0 flex-col leading-tight">
          {originalPriceLabel ? (
            <span className="text-[11px] text-brand-black/45 line-through">{originalPriceLabel}</span>
          ) : null}
          <span className="text-base font-bold tabular-nums text-brand-black">{priceLabel}</span>
        </div>
        {!hideStepper ? (
          <QuantityStepper
            value={quantity}
            onChange={onQuantityChange}
            max={maxQuantity}
            size="sm"
            labels={stepperLabels}
            className="h-11 w-[7.25rem] shrink-0"
          />
        ) : null}
        <button
          type="button"
          onClick={onPrimary}
          disabled={isBusy}
          className="h-11 min-w-0 flex-1 truncate bg-brand-black px-3 text-sm font-medium text-white transition-colors hover:bg-brand-black/90 disabled:opacity-60"
        >
          {primaryLabel}
        </button>
      </div>
    </div>
  );
}
