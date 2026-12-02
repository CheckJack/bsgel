"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type ShopFiltersInitial = {
  sortBy?: string;
  minPrice?: string;
  maxPrice?: string;
  showFeatured?: boolean;
};

export function useShopFilters(initial: string | ShopFiltersInitial = "newest") {
  const initials: ShopFiltersInitial =
    typeof initial === "string" ? { sortBy: initial } : initial || {};
  const initialSortBy = initials.sortBy || "newest";

  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState(initialSortBy);
  const [minPrice, setMinPrice] = useState(initials.minPrice || "");
  const [maxPrice, setMaxPrice] = useState(initials.maxPrice || "");
  const [showFeatured, setShowFeatured] = useState(Boolean(initials.showFeatured));

  useEffect(() => {
    if (!showFilters) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [showFilters]);

  const clearFilters = useCallback(() => {
    setSortBy("newest");
    setMinPrice("");
    setMaxPrice("");
    setShowFeatured(false);
  }, []);

  const hasActiveFilters = useMemo(
    () => Boolean(minPrice || maxPrice || sortBy !== "newest" || showFeatured),
    [minPrice, maxPrice, sortBy, showFeatured]
  );

  const activeFilterCount = useMemo(
    () => [minPrice, maxPrice, showFeatured].filter(Boolean).length,
    [minPrice, maxPrice, showFeatured]
  );

  const appendToSearchParams = useCallback(
    (params: URLSearchParams) => {
      if (sortBy) params.set("sortBy", sortBy);
      if (minPrice) params.set("minPrice", minPrice);
      if (maxPrice) params.set("maxPrice", maxPrice);
      if (showFeatured) params.set("featured", "true");
    },
    [sortBy, minPrice, maxPrice, showFeatured]
  );

  return {
    showFilters,
    setShowFilters,
    sortBy,
    setSortBy,
    minPrice,
    setMinPrice,
    maxPrice,
    setMaxPrice,
    showFeatured,
    setShowFeatured,
    clearFilters,
    hasActiveFilters,
    activeFilterCount,
    appendToSearchParams,
  };
}

export type ShopFiltersState = ReturnType<typeof useShopFilters>;
