"use client";

import type { ReactNode } from "react";
import { ShopFiltersDrawer } from "@/components/shop/shop-filters";
import { ShopFilterSortBar } from "@/components/shop/shop-filter-sort-bar";
import type { ShopFiltersState } from "@/hooks/use-shop-filters";

type ShopProductsHeaderProps = {
  /** @deprecated Title belongs in ShopSplitHero; kept optional for gradual migration. */
  title?: ReactNode;
  filters: ShopFiltersState;
  hasActiveFilters?: boolean;
  drawerChildren?: ReactNode;
  activeFilterTags?: ReactNode;
  onClearAll?: () => void;
};

export function ShopProductsHeader({
  title,
  filters,
  hasActiveFilters,
  drawerChildren,
  activeFilterTags,
  onClearAll,
}: ShopProductsHeaderProps) {
  return (
    <>
      {title ? <div className="mb-4 sm:mb-6">{title}</div> : null}
      <ShopFilterSortBar filters={filters} hasActiveFilters={hasActiveFilters} />
      <ShopFiltersDrawer
        filters={filters}
        onClearAll={onClearAll}
        activeFilterTags={activeFilterTags}
      >
        {drawerChildren}
      </ShopFiltersDrawer>
    </>
  );
}
