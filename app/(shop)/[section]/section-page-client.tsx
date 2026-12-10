"use client";

import { useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { CategoryHeroBadge } from "@/components/layout/category-hero-badge";
import { ShopFiltersDrawer } from "@/components/shop/shop-filters";
import { ShopFilterSortBar } from "@/components/shop/shop-filter-sort-bar";
import { ShopSplitHero } from "@/components/shop/shop-split-hero";
import { ShopEmptyProducts } from "@/components/shop/shop-empty-products";
import {
  SHOP_SECTION_FAQ_KEY,
  ShopCategoryFaq,
} from "@/components/shop/shop-category-faq";
import { Pagination } from "@/components/ui/pagination";
import { useLanguage } from "@/contexts/language-context";
import { useShopFilters } from "@/hooks/use-shop-filters";
import { SHOP_PRODUCT_GRID_CLASS } from "@/lib/shop-layout";
import type { ProductListItem } from "@/lib/products/get-product-list";
import { SECTIONS_WITH_HOME_BADGE, type ShopSectionConfig } from "./section-config";

type ShopSectionPageClientProps = {
  section: string;
  config: ShopSectionConfig;
  initialProducts: ProductListItem[];
  initialPage: number;
  initialTotalPages: number;
};

function sectionDescription(section: string, t: (key: string) => string): string {
  const key = `productPages.sectionIntros.${section}`;
  const value = t(key);
  return value === key ? "" : value;
}

export function ShopSectionPageClient({
  section,
  config,
  initialProducts,
  initialPage,
  initialTotalPages,
}: ShopSectionPageClientProps) {
  const { t } = useLanguage();
  const [products, setProducts] = useState(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const filters = useShopFilters();
  const skipNextFetch = useRef(true);
  const skipPageReset = useRef(true);

  const sectionTitle = config.titleKey ? t(config.titleKey) : config.title ?? "";
  const heroTitle =
    config.showcasingSection === "utensilios" || config.showcasingSection === "promocoes"
      ? sectionTitle
      : `${sectionTitle} BIO Sculpture`;
  const description = sectionDescription(section, t);

  useEffect(() => {
    if (skipPageReset.current) {
      skipPageReset.current = false;
      return;
    }
    setCurrentPage(1);
  }, [filters.sortBy, filters.minPrice, filters.maxPrice, filters.showFeatured]);

  useEffect(() => {
    if (skipNextFetch.current) {
      skipNextFetch.current = false;
      return;
    }
    const fetchProducts = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          showcasingSection: config.showcasingSection,
          page: currentPage.toString(),
          limit: "12",
        });
        filters.appendToSearchParams(params);

        const res = await fetch(`/api/products?${params.toString()}`);
        if (!res.ok) throw new Error("Failed to fetch products");
        const data = await res.json();
        setProducts(data.products || []);
        setTotalPages(data.pagination?.totalPages || 1);
      } catch {
        setProducts([]);
        setTotalPages(1);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProducts();
  }, [
    config.showcasingSection,
    currentPage,
    filters.sortBy,
    filters.minPrice,
    filters.maxPrice,
    filters.showFeatured,
  ]);

  return (
    <>
      <ShopSplitHero
        title={heroTitle}
        description={description}
        imageSrc={config.hero}
        mobileImageSrc={config.mobileHero}
        videoSrc={config.heroVideo}
        imageAlt={sectionTitle}
        badge={SECTIONS_WITH_HOME_BADGE.has(section) ? <CategoryHeroBadge /> : null}
      />

      <ShopFilterSortBar filters={filters} />
      <ShopFiltersDrawer filters={filters} />

      <section id="products" className="min-h-screen scroll-mt-28 bg-brand-white px-4 py-10 md:py-14">
        <div className="container mx-auto max-w-7xl">
          {isLoading ? (
            <div className="py-16 text-center text-gray-600">{t("products.loadingProducts")}</div>
          ) : products.length === 0 ? (
            <ShopEmptyProducts
              hasActiveFilters={filters.hasActiveFilters}
              onClearFilters={() => filters.clearFilters()}
            />
          ) : (
            <>
              <div className={SHOP_PRODUCT_GRID_CLASS}>
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    id={product.id}
                    slug={product.slug}
                    name={product.name}
                    price={product.price}
                    salePrice={product.salePrice}
                    image={product.image}
                    images={product.images}
                    featured={product.featured}
                    outOfStock={product.outOfStock}
                    hemaFree={product.hemaFree}
                    rating={product.rating}
                    reviewCount={product.reviewCount}
                  />
                ))}
              </div>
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

      {SHOP_SECTION_FAQ_KEY[section] ? (
        <ShopCategoryFaq faqKey={SHOP_SECTION_FAQ_KEY[section]} />
      ) : null}

      <ProductReviews
        showcasingSection={config.showcasingSection}
        productIds={products.map((product) => product.id)}
      />
    </>
  );
}
