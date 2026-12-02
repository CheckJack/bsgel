"use client";

import { useEffect, useRef, useState } from "react";
import { GeminiHeroBadge } from "@/components/layout/category-hero-badge";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { BlogFaq } from "@/components/blog/blog-faq";
import { ShopProductsHeader } from "@/components/shop/shop-products-header";
import { ShopProductsTitle } from "@/components/shop/shop-products-title";
import { ShopEmptyProducts } from "@/components/shop/shop-empty-products";
import { useLanguage } from "@/contexts/language-context";
import { useShopFilters } from "@/hooks/use-shop-filters";
import { Pagination } from "@/components/ui/pagination";
import type { ProductListItem } from "@/lib/products/get-product-list";
import type { FaqItem } from "@/lib/faq";

type GeminiPageClientProps = {
  initialProducts: ProductListItem[];
  initialPage: number;
  initialTotalPages: number;
};

export function GeminiPageClient({
  initialProducts,
  initialPage,
  initialTotalPages,
}: GeminiPageClientProps) {
  const { t } = useLanguage();
  const [products, setProducts] = useState(initialProducts);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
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
    const fetchGeminiProducts = async () => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams({
          showcasingSection: "gemini",
          page: currentPage.toString(),
          limit: "10",
        });
        filters.appendToSearchParams(params);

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
    fetchGeminiProducts();
  }, [currentPage, filters.sortBy, filters.minPrice, filters.maxPrice, filters.showFeatured]);

  return (
    <>
      <section className="relative h-[36vh] w-full overflow-hidden md:h-[44vh]">
        <GeminiHeroBadge />
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-label={t("nav.shopMenu.gemini")}
          className="absolute inset-0 h-full w-full object-cover"
        >
          <source src="/gemini-hero.mp4" type="video/mp4" />
        </video>
      </section>

      <section id="products" className="relative w-full min-h-screen bg-brand-white py-16">
        <div className="container mx-auto px-4 max-w-7xl">
          <ShopProductsHeader
            filters={filters}
            title={
              <>
                <ShopProductsTitle>{t("productPages.geminiProducts")}</ShopProductsTitle>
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

      <section className="w-full bg-brand-white pb-12 pt-4 md:pb-16">
        <div className="container mx-auto max-w-7xl px-4">
          <BlogFaq
            title={t("productPages.geminiFaqTitle")}
            intro={t("productPages.geminiFaqIntro")}
            keepOneOpen
            layout="split"
            items={
              [
                {
                  question: t("productPages.geminiFaqQ1"),
                  answer: t("productPages.geminiFaqA1"),
                },
                {
                  question: t("productPages.geminiFaqQ2"),
                  answer: t("productPages.geminiFaqA2"),
                },
                {
                  question: t("productPages.geminiFaqQ3"),
                  answer: t("productPages.geminiFaqA3"),
                },
                {
                  question: t("productPages.geminiFaqQ4"),
                  answer: t("productPages.geminiFaqA4"),
                },
              ] satisfies FaqItem[]
            }
          />
        </div>
      </section>

      <ProductReviews
        showcasingSection="gemini"
        productIds={products.map((product) => product.id)}
      />
    </>
  );
}
