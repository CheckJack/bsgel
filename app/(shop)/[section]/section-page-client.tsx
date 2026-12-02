"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { CategoryHeroBadge } from "@/components/layout/category-hero-badge";
import { DesktopHeroVideo } from "@/components/layout/desktop-hero-video";
import { ShopFiltersDrawer, ShopFiltersToolbar } from "@/components/shop/shop-filters";
import { ShopProductsTitle } from "@/components/shop/shop-products-title";
import { ShopEmptyProducts } from "@/components/shop/shop-empty-products";
import {
  SHOP_SECTION_FAQ_KEY,
  ShopCategoryFaq,
} from "@/components/shop/shop-category-faq";
import { Pagination } from "@/components/ui/pagination";
import { useLanguage } from "@/contexts/language-context";
import { useShopFilters } from "@/hooks/use-shop-filters";
import type { ProductListItem } from "@/lib/products/get-product-list";
import { SECTIONS_WITH_HOME_BADGE, type ShopSectionConfig } from "./section-config";

type ShopSectionPageClientProps = {
  section: string;
  config: ShopSectionConfig;
  initialProducts: ProductListItem[];
  initialPage: number;
  initialTotalPages: number;
};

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
      <section className="relative h-[36vh] w-full overflow-hidden md:h-[44vh]">
        {SECTIONS_WITH_HOME_BADGE.has(section) ? <CategoryHeroBadge /> : null}
        {config.mobileHero ? (
          <>
            <Image
              src={config.mobileHero}
              alt={sectionTitle}
              fill
              className="object-cover md:hidden"
              priority
              unoptimized
            />
            {config.heroVideo ? (
              <DesktopHeroVideo
                src={config.heroVideo}
                ariaLabel={sectionTitle}
                className="hidden md:block"
              />
            ) : (
              <Image
                src={config.hero}
                alt={sectionTitle}
                fill
                className="hidden object-cover md:block"
                priority
                unoptimized
              />
            )}
          </>
        ) : (
          <Image src={config.hero} alt={sectionTitle} fill className="object-cover" priority unoptimized />
        )}
      </section>

      <section id="products" className="min-h-screen bg-brand-white px-4 py-16">
        <div className="container mx-auto max-w-7xl">
          <div className="mb-12 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <ShopProductsTitle>
                {config.showcasingSection === "utensilios" ||
                config.showcasingSection === "promocoes"
                  ? sectionTitle
                  : `${sectionTitle} BIO Sculpture`}
              </ShopProductsTitle>
            </div>
            <ShopFiltersToolbar filters={filters} />
          </div>

          {isLoading ? (
            <div className="py-16 text-center text-gray-600">{t("products.loadingProducts")}</div>
          ) : products.length === 0 ? (
            <ShopEmptyProducts
              hasActiveFilters={filters.hasActiveFilters}
              onClearFilters={() => filters.clearFilters()}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 justify-items-start gap-x-5 gap-y-12 md:grid-cols-2 md:gap-x-8 md:gap-y-16 lg:grid-cols-3 lg:gap-x-12">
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

      <ShopFiltersDrawer filters={filters} />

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
