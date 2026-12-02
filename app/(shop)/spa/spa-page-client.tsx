"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import mobileSpaHero from "../../../egw97.png";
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
import { DesktopHeroVideo } from "@/components/layout/desktop-hero-video";
import type { ProductListItem } from "@/lib/products/get-product-list";

type SpaPageClientProps = {
  initialProducts: ProductListItem[];
  initialPage: number;
  initialTotalPages: number;
  initialCategoryId?: string;
};

export function SpaPageClient({
  initialProducts,
  initialPage,
  initialTotalPages,
  initialCategoryId,
}: SpaPageClientProps) {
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
    const fetchSpaProducts = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          page: currentPage.toString(),
          limit: "12",
        });
        filters.appendToSearchParams(params);
        let resolvedCategoryId = categoryId;
        if (!resolvedCategoryId) {
          const categoriesData = { categories: await fetchShopCategories() };
          const spaCategory = categoriesData.categories?.find(
            (cat: { name: string }) => cat.name.toLowerCase() === "spa"
          );
          if (spaCategory) {
            resolvedCategoryId = spaCategory.id;
            setCategoryId(spaCategory.id);
            params.set("categoryId", spaCategory.id);
          } else {
            params.set("search", "spa");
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
    fetchSpaProducts();
  }, [currentPage, filters.sortBy, filters.minPrice, filters.maxPrice, filters.showFeatured]);

  return (
    <>
      <section className="relative h-[36vh] w-full overflow-hidden md:h-[44vh]">
        <div className="pointer-events-none absolute right-4 top-4 z-10 sm:right-6 sm:top-6 md:right-8 md:top-8">
          <Image
            src="/spa-hero-badge.png"
            alt={t("productPages.spa.heroBadgeAlt")}
            width={739}
            height={739}
            className="h-auto w-20 sm:w-24 md:w-28 lg:w-36 xl:w-40"
            unoptimized
          />
        </div>
        <Image src={mobileSpaHero} alt="SPA" fill className="object-cover md:hidden" priority unoptimized />
        <DesktopHeroVideo src="/spa-hero.mp4" ariaLabel="SPA" className="hidden md:block" />
      </section>

      <section id="products" className="relative w-full min-h-screen bg-brand-white py-16">
        <div className="container mx-auto px-4 max-w-7xl">
          <ShopProductsHeader
            filters={filters}
            title={
              <>
                <ShopProductsTitle>SPA BIO Sculpture</ShopProductsTitle>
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

      <ShopCategoryFaq faqKey="spa" />

      <ProductReviews categoryId={categoryId} />
    </>
  );
}
