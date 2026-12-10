"use client";

import { Suspense, useEffect, useState, useRef, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { BlogFaq } from "@/components/blog/blog-faq";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import { ShopFiltersDrawer } from "@/components/shop/shop-filters";
import { ShopFilterSortBar } from "@/components/shop/shop-filter-sort-bar";
import { ShopSplitHero } from "@/components/shop/shop-split-hero";
import { ShopEmptyProducts } from "@/components/shop/shop-empty-products";
import { ColourToneSwatches } from "@/components/shop/colour-tone-swatches";
import { useShopFilters } from "@/hooks/use-shop-filters";
import { SHOP_COLOUR_GRID_CLASS } from "@/lib/shop-layout";
import type { FaqItem } from "@/lib/faq";
import {
  COLOUR_TONE_SECTIONS,
  colourToneSections,
  getColourToneById,
  getColourToneLabel,
  type ColourTone,
  DEFAULT_COLOUR_TONES,
  isValidToneSlug,
} from "@/lib/colour-tones";
import {
  BRAND_LINE_SLUGS,
  COLOURS_GAMA_SHOWCASING,
} from "@/lib/brand-lines";
import Image from "next/image";

interface Product {
  id: string;
  slug?: string;
  name: string;
  description: string | null;
  price: string;
  image: string | null;
  images?: string[];
  featured: boolean;
  rating?: number;
  reviewCount?: number;
  showcasingSections?: string[];
  category: {
    id: string;
    name: string;
  } | null;
}

const BRAND_UI_VALUES = ["all", "evo", "gemini", "bio gel"] as const;
type BrandUiValue = (typeof BRAND_UI_VALUES)[number];

function brandFromQuery(raw: string | null): BrandUiValue {
  const v = (raw || "all").trim().toLowerCase();
  if (v === "evo" || v === "gemini") return v;
  if (v === "biogel" || v === "bio-gel" || v === "bio gel") return "bio gel";
  return "all";
}

function brandToQuery(brand: string): string | null {
  if (brand === "evo" || brand === "gemini") return brand;
  if (brand === "bio gel") return "biogel";
  return null;
}

function toneFromQuery(raw: string | null, tones: ColourTone[]): string {
  const id = (raw || "all").trim().toLowerCase();
  if (!id || id === "all") return "all";
  if (!isValidToneSlug(id)) return "all";
  if (getColourToneById(id, tones) || getColourToneById(id, DEFAULT_COLOUR_TONES)) {
    return id;
  }
  // Allow unknown slug-shaped ids until tones load from API (then validate again).
  return id;
}

function parsePage(raw: string | null): number {
  const n = parseInt(raw || "1", 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className={SHOP_COLOUR_GRID_CLASS}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          id={product.id}
          slug={product.slug}
          name={product.name}
          price={product.price}
          salePrice={(product as any).salePrice}
          image={product.image}
          images={product.images}
          featured={product.featured}
          outOfStock={(product as { outOfStock?: boolean }).outOfStock}
          hemaFree={(product as { hemaFree?: boolean }).hemaFree}
          rating={product.rating}
          reviewCount={product.reviewCount}
          showNailTryOn
        />
      ))}
    </div>
  );
}

function ColoursPageInner() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const urlBrand = brandFromQuery(searchParams.get("brand"));
  const urlTone = toneFromQuery(searchParams.get("tone"), DEFAULT_COLOUR_TONES);
  const urlPage = parsePage(searchParams.get("page"));
  const urlSortBy = searchParams.get("sortBy") || "newest";
  const urlMinPrice = searchParams.get("minPrice") || "";
  const urlMaxPrice = searchParams.get("maxPrice") || "";
  const urlFeatured = searchParams.get("featured") === "true";

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(urlPage);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const filters = useShopFilters({
    sortBy: urlSortBy,
    minPrice: urlMinPrice,
    maxPrice: urlMaxPrice,
    showFeatured: urlFeatured,
  });
  const [selectedBrand, setSelectedBrand] = useState<string>(urlBrand);
  const [selectedTone, setSelectedTone] = useState<string>(urlTone);
  const [colourTones, setColourTones] = useState<ColourTone[]>(DEFAULT_COLOUR_TONES);
  const productsSectionRef = useRef<HTMLElement>(null);
  const skipPageReset = useRef(true);
  /** After menu/back navigation, sync state from URL once and skip the reverse replace. */
  const applyingUrlRef = useRef(false);
  // Refs so URL→state can compare without putting local state in effect deps (pagination race).
  const selectedBrandRef = useRef(selectedBrand);
  const selectedToneRef = useRef(selectedTone);
  const currentPageRef = useRef(currentPage);
  selectedBrandRef.current = selectedBrand;
  selectedToneRef.current = selectedTone;
  currentPageRef.current = currentPage;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/colour-tones")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.tones?.length) return;
        setColourTones(data.tones);
      })
      .catch(() => {
        /* keep defaults */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Menu / back / shared links: apply query into state only when the URL changes.
  // Set applyingUrlRef/skipPageReset synchronously HERE (not inside setState updaters) so
  // the same-tick state→URL effect skips and does not wipe ?tone= before state catches up.
  useEffect(() => {
    const brandChanged = urlBrand !== selectedBrandRef.current;
    const toneChanged = urlTone !== selectedToneRef.current;
    const pageChanged = urlPage !== currentPageRef.current;
    if (!brandChanged && !toneChanged && !pageChanged) return;

    applyingUrlRef.current = true;
    skipPageReset.current = true;
    if (brandChanged) setSelectedBrand(urlBrand);
    if (toneChanged) setSelectedTone(urlTone);
    if (pageChanged) setCurrentPage(urlPage);
  }, [urlBrand, urlTone, urlPage]);

  // Drop invalid tone once DB tones are loaded.
  useEffect(() => {
    if (selectedTone === "all") return;
    if (!getColourToneById(selectedTone, colourTones)) {
      setSelectedTone("all");
    }
  }, [colourTones, selectedTone]);

  useEffect(() => {
    if (skipPageReset.current) {
      skipPageReset.current = false;
      return;
    }
    setCurrentPage(1);
  }, [
    selectedBrand,
    selectedTone,
    filters.sortBy,
    filters.minPrice,
    filters.maxPrice,
    filters.showFeatured,
  ]);

  // Keep filters in the URL so browser back restores them.
  useEffect(() => {
    if (applyingUrlRef.current) {
      applyingUrlRef.current = false;
      return;
    }

    const params = new URLSearchParams();
    if (selectedTone !== "all") params.set("tone", selectedTone);
    const brandQ = brandToQuery(selectedBrand);
    if (brandQ) params.set("brand", brandQ);
    if (filters.sortBy && filters.sortBy !== "newest") params.set("sortBy", filters.sortBy);
    if (filters.minPrice) params.set("minPrice", filters.minPrice);
    if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
    if (filters.showFeatured) params.set("featured", "true");
    if (currentPage > 1) params.set("page", String(currentPage));

    const qs = params.toString();
    const next = qs ? `${pathname}?${qs}` : pathname;
    const current = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
    if (next !== current) {
      router.replace(next, { scroll: false });
    }
  }, [
    selectedBrand,
    selectedTone,
    filters.sortBy,
    filters.minPrice,
    filters.maxPrice,
    filters.showFeatured,
    currentPage,
    pathname,
    router,
    searchParams,
  ]);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "12",
        sortBy: filters.sortBy,
      });

      // Gama = showcasing tag only (keep category CORES so brand catalogue pages stay unchanged).
      if (selectedBrand !== "all") {
        const gamaTag =
          COLOURS_GAMA_SHOWCASING[
            selectedBrand.toLowerCase().trim() as keyof typeof COLOURS_GAMA_SHOWCASING
          ];
        if (gamaTag) {
          params.set("requireShowcasingSection", gamaTag);
        }
      }

      if (selectedTone !== "all") {
        const tone = getColourToneById(selectedTone, colourTones);
        if (tone) {
          params.set("showcasingSection", tone.showcasingSection);
        }
      } else {
        const sections = colourToneSections(colourTones);
        params.set(
          "showcasingSections",
          (sections.length ? sections : COLOUR_TONE_SECTIONS).join(",")
        );
      }

      if (filters.minPrice) params.set("minPrice", filters.minPrice);
      if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
      if (filters.showFeatured) params.set("featured", "true");

      const res = await fetch(`/api/products?${params.toString()}`);

      if (!res.ok) {
        throw new Error("Failed to fetch products");
      }

      const data = await res.json();
      if (data.pagination) {
        setProducts(data.products || []);
        setTotalPages(data.pagination.totalPages || 1);
      } else {
        setProducts(Array.isArray(data) ? data : data.products || []);
        setTotalPages(1);
      }
    } catch (fetchError) {
      console.error("Failed to fetch products:", fetchError);
      setError("Failed to load products. Please try again later.");
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    filters.sortBy,
    filters.minPrice,
    filters.maxPrice,
    filters.showFeatured,
    selectedBrand,
    selectedTone,
    colourTones,
  ]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    if (window.location.hash !== "#products") return;

    const scrollToProducts = () => {
      productsSectionRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
    };

    scrollToProducts();
    const timer = window.setTimeout(scrollToProducts, 100);
    return () => window.clearTimeout(timer);
  }, []);

  const clearAllFilters = () => {
    filters.clearFilters();
    setSelectedBrand("all");
    setSelectedTone("all");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    filters.hasActiveFilters || selectedBrand !== "all" || selectedTone !== "all";

  const selectedToneObj = getColourToneById(selectedTone, colourTones);
  const selectedToneLabel =
    selectedTone === "all" || !selectedToneObj
      ? t("productPages.colours.allTones")
      : getColourToneLabel(selectedToneObj, language, t);

  return (
    <>
      <ShopSplitHero
        title={t("productPages.coloursProducts")}
        description={t("productPages.colours.heroDescription")}
        videoSrc="/colours-hero.mp4"
        imageAlt={t("productPages.colours.heroDescription")}
        badge={
          <div className="pointer-events-none absolute right-3 top-3 z-10 sm:right-4 sm:top-4">
            <Image
              src="/colours-hero-badge.png"
              alt={t("productPages.colours.heroBadgeAlt")}
              width={2083}
              height={2083}
              className="h-auto w-16 sm:w-20 md:w-28 lg:w-32"
              unoptimized
            />
          </div>
        }
      />

      <ShopFilterSortBar filters={filters} hasActiveFilters={hasActiveFilters} />

      <ShopFiltersDrawer
        filters={filters}
        onClearAll={clearAllFilters}
        activeFilterTags={
          <>
            {selectedTone !== "all" && (
              <span className="rounded bg-brand-champagne/20 px-2 py-1 text-xs font-light text-brand-black">
                {selectedToneLabel}
              </span>
            )}
            {selectedBrand !== "all" && (
              <span className="rounded bg-brand-champagne/20 px-2 py-1 text-xs font-light text-brand-black">
                {selectedBrand === BRAND_LINE_SLUGS.evo
                  ? t("nav.shopMenu.evo")
                  : selectedBrand === BRAND_LINE_SLUGS.gemini
                    ? t("nav.shopMenu.gemini")
                    : selectedBrand === "bio gel"
                      ? t("nav.shopMenu.bioGel")
                      : selectedBrand}
              </span>
            )}
          </>
        }
      >
        <div className="space-y-2">
          <label className="text-sm font-medium text-brand-black">{t("shop.colourTone")}</label>
          <ColourToneSwatches
            selectedTone={selectedTone}
            tones={colourTones}
            onToneChange={(toneId) => {
              setSelectedTone(toneId);
              setCurrentPage(1);
            }}
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-brand-black">{t("shop.brand")}</label>
          <Select
            value={selectedBrand}
            onChange={(e) => {
              setSelectedBrand(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="all">{t("shop.all")}</option>
            <option value="evo">{t("nav.shopMenu.evo")}</option>
            <option value="gemini">{t("nav.shopMenu.gemini")}</option>
            <option value="bio gel">{t("nav.shopMenu.bioGel")}</option>
          </Select>
        </div>
      </ShopFiltersDrawer>

      <section
        id="products"
        ref={productsSectionRef}
        className="relative w-full min-h-screen scroll-mt-28 bg-brand-white py-10 pb-16 md:py-14"
      >
        <div className="relative container mx-auto max-w-7xl px-4">
          {error ? (
            <div className="text-center py-12">
              <p className="text-red-600 mb-4">{error}</p>
              <Button onClick={() => fetchProducts()} variant="outline">
                {t("common.tryAgain")}
              </Button>
            </div>
          ) : isLoading ? (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-brand-champagne"></div>
              <p className="text-gray-600 mt-4">{t("products.loadingProducts")}</p>
            </div>
          ) : products.length === 0 ? (
            <ShopEmptyProducts
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearAllFilters}
              browseHref="/products"
            />
          ) : (
            <>
              <ProductGrid products={products} />
              {totalPages > 1 && (
                <div className="mt-12">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section className="w-full bg-brand-white pb-12 pt-4 md:pb-16">
        <div className="container mx-auto max-w-7xl px-4">
          <BlogFaq
            title={t("productPages.coloursFaqTitle")}
            intro={t("productPages.coloursFaqIntro")}
            keepOneOpen
            layout="split"
            items={
              [
                {
                  question: t("productPages.coloursFaqQ1"),
                  answer: t("productPages.coloursFaqA1"),
                },
                {
                  question: t("productPages.coloursFaqQ2"),
                  answer: t("productPages.coloursFaqA2"),
                },
                {
                  question: t("productPages.coloursFaqQ3"),
                  answer: t("productPages.coloursFaqA3"),
                },
                {
                  question: t("productPages.coloursFaqQ4"),
                  answer: t("productPages.coloursFaqA4"),
                },
                {
                  question: t("productPages.coloursFaqQ5"),
                  answer: t("productPages.coloursFaqA5"),
                },
              ] satisfies FaqItem[]
            }
          />
        </div>
      </section>

      <ProductReviews productIds={products.map((product) => product.id)} />
    </>
  );
}

export default function ColoursPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-b-2 border-brand-champagne" />
        </div>
      }
    >
      <ColoursPageInner />
    </Suspense>
  );
}
