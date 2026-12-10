"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ListFilter } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { ShopFiltersState } from "@/hooks/use-shop-filters";
import { cn } from "@/lib/utils";

type ShopFilterSortBarProps = {
  filters: ShopFiltersState;
  hasActiveFilters?: boolean;
  className?: string;
};

/**
 * Full-width Filters + Sort bar flush under the hero, then sticky.
 * On phone/tablet, scroll lives in `.app-scroll-root` below the fixed header → top: 0.
 * On desktop (lg+), the window scrolls → offset by --site-header-height.
 * White upward seal only while stuck (so it doesn't fake a gap under the hero).
 */
export function ShopFilterSortBar({
  filters,
  hasActiveFilters,
  className,
}: ShopFilterSortBarProps) {
  const { t } = useLanguage();
  const active = hasActiveFilters ?? filters.hasActiveFilters;
  const open = filters.showFilters;
  const barRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = barRef.current;
    if (!el) return;

    const readTop = () => {
      const styles = getComputedStyle(el);
      const raw = styles.top;
      const parsed = Number.parseFloat(raw);
      return Number.isFinite(parsed) ? parsed : 0;
    };

    const update = () => {
      const top = readTop();
      // Sticky when the bar's viewport top is at (or above) its sticky offset.
      setStuck(el.getBoundingClientRect().top <= top + 0.5);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const scrollRoot = document.querySelector(".app-scroll-root");
    scrollRoot?.addEventListener("scroll", update, { passive: true });

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      scrollRoot?.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <div
      ref={barRef}
      className={cn(
        // Keep below the site header (z-100+) so a sticky mis-measure never covers the logo.
        "sticky z-40 w-full border-y border-black/10 bg-brand-white",
        "top-0 lg:top-[var(--site-header-height,113px)]",
        stuck && "lg:shadow-[0_-8px_0_0_#ffffff]",
        className
      )}
    >
      <div className="mx-auto flex max-w-7xl items-stretch">
        <button
          type="button"
          onClick={() => filters.setShowFilters(true)}
          aria-expanded={open}
          aria-controls="shop-filters-drawer"
          className="flex min-h-12 flex-1 items-center gap-2 px-4 text-left text-[11px] font-medium uppercase tracking-[0.14em] text-brand-black sm:min-h-[52px] sm:px-6"
        >
          <ListFilter className="size-4 shrink-0" aria-hidden />
          <span>{t("shop.filters")}</span>
          {active ? (
            <span className="rounded-full bg-brand-black px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-brand-white">
              {filters.activeFilterCount || 1}
            </span>
          ) : null}
        </button>

        <label className="relative flex min-h-12 flex-1 cursor-pointer items-center justify-end gap-2 px-4 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-black sm:min-h-[52px] sm:px-6">
          <span className="pointer-events-none">{t("shop.sortBy")}</span>
          <ChevronDown className="size-3.5 shrink-0 opacity-60" aria-hidden />
          <select
            value={filters.sortBy}
            onChange={(event) => filters.setSortBy(event.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={t("shop.sortBy")}
          >
            <option value="newest">{t("shop.newestFirst")}</option>
            <option value="oldest">{t("shop.oldestFirst")}</option>
            <option value="price-asc">{t("shop.priceLowToHigh")}</option>
            <option value="price-desc">{t("shop.priceHighToLow")}</option>
            <option value="name-asc">{t("shop.nameAtoZ")}</option>
            <option value="name-desc">{t("shop.nameZtoA")}</option>
          </select>
        </label>
      </div>
    </div>
  );
}
