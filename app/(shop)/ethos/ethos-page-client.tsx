"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { GeminiHeroBadge } from "@/components/layout/category-hero-badge";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { ShopCategoryFaq } from "@/components/shop/shop-category-faq";
import { ShopProductsHeader } from "@/components/shop/shop-products-header";
import { ShopProductsTitle } from "@/components/shop/shop-products-title";
import { ShopEmptyProducts } from "@/components/shop/shop-empty-products";
import { Pagination } from "@/components/ui/pagination";
import { useLanguage } from "@/contexts/language-context";
import { useShopFilters } from "@/hooks/use-shop-filters";
import { fetchShopCategories } from "@/lib/shop-categories";
import { BRAND_LINE_SLUGS, findCategoryByBrandSlug } from "@/lib/brand-lines";
import type { ProductListItem } from "@/lib/products/get-product-list";

const ETHOS_HERO_MOBILE = "/ethos-hero-mobile.png";
const ETHOS_HERO_TABLET = "/ethos-hero-tablet.png";
const ETHOS_HERO_DESKTOP = "/ethos-hero-desktop.png";

type EthosPageClientProps = {
  initialProducts: ProductListItem[];
  initialPage: number;
  initialTotalPages: number;
  initialCategoryId?: string;
};

export function EthosPageClient({
  initialProducts,
  initialPage,
  initialTotalPages,
  initialCategoryId,
}: EthosPageClientProps) {
  const { t } = useLanguage();
  const [products, setProducts] = useState(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [categoryId, setCategoryId] = useState<string | undefined>(initialCategoryId);
  const filters = useShopFilters();
  const skipNextFetch = useRef(true);
  const skipPageReset = useRef(true);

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
    const fetchEthosProducts = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          page: currentPage.toString(),
          limit: "10",
        });
        filters.appendToSearchParams(params);
        let resolvedCategoryId = categoryId;
        if (!resolvedCategoryId) {
          const categoriesData = { categories: await fetchShopCategories() };
          const ethosCategory = findCategoryByBrandSlug(
            categoriesData.categories ?? [],
            BRAND_LINE_SLUGS.ethos
          );
          if (ethosCategory) {
            resolvedCategoryId = ethosCategory.id;
            setCategoryId(ethosCategory.id);
            params.set("categoryId", ethosCategory.id);
          } else {
            params.set("search", "ethos");
          }
        } else {
          params.set("categoryId", resolvedCategoryId);
        }

        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const data = await res.json();
          if (data.pagination) {
            setProducts(data.products || []);
            setTotalPages(data.pagination.totalPages || 1);
          } else {
            setProducts(Array.isArray(data) ? data : data.products || []);
            setTotalPages(1);
          }
        }
      } catch (error) {
        console.error("Failed to fetch products:", error);
        setProducts([]);
      } finally {
        setIsLoading(false);
      }
    };
    fetchEthosProducts();
  }, [currentPage, filters.sortBy, filters.minPrice, filters.maxPrice, filters.showFeatured]);

  return (
    <>
      <section className="relative h-[36vh] w-full overflow-hidden md:h-[44vh]">
        <GeminiHeroBadge />
        <Image
          src={ETHOS_HERO_MOBILE}
          alt={t("nav.shopMenu.ethos")}
          fill
          priority
          unoptimized
          sizes="100vw"
          className="object-cover object-center md:hidden"
        />
        <Image
          src={ETHOS_HERO_TABLET}
          alt={t("nav.shopMenu.ethos")}
          fill
          priority
          unoptimized
          sizes="100vw"
          className="hidden object-cover object-center md:block lg:hidden"
        />
        <Image
          src={ETHOS_HERO_DESKTOP}
          alt={t("nav.shopMenu.ethos")}
          fill
          priority
          unoptimized
          sizes="100vw"
          className="hidden object-cover object-center lg:block"
        />
      </section>

      <section id="products" className="relative w-full min-h-screen bg-brand-white py-16">
        <div className="container mx-auto px-4 max-w-7xl">
          <ShopProductsHeader
            filters={filters}
            title={
              <>
                <ShopProductsTitle>{t("productPages.ethosProducts")}</ShopProductsTitle>
              </>
            }
          />

          {isLoading ? (
            <div className="text-center py-12">
              <p className="text-gray-600">{t("productPages.loadingProducts")}</p>
            </div>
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

      <ShopCategoryFaq faqKey="ethos" />

      <ProductReviews categoryId={categoryId} />
    </>
  );
}
