"use client";

import { useEffect, useState } from "react";
import mobileEvoHero from "../../../egw98.png";
import { GeminiHeroBadge } from "@/components/layout/category-hero-badge";
import { ProductCard } from "@/components/product/product-card";
import { ProductReviews } from "@/components/product/product-reviews";
import { BlogFaq } from "@/components/blog/blog-faq";
import { ShopProductsHeader } from "@/components/shop/shop-products-header";
import { ShopSplitHero } from "@/components/shop/shop-split-hero";
import { ShopEmptyProducts } from "@/components/shop/shop-empty-products";
import { useLanguage } from "@/contexts/language-context";
import { useShopFilters } from "@/hooks/use-shop-filters";
import { fetchShopCategories } from "@/lib/shop-categories";
import { BRAND_LINE_SLUGS, findCategoryByBrandSlug } from "@/lib/brand-lines";
import { SHOP_COLOUR_GRID_CLASS } from "@/lib/shop-layout";
import type { FaqItem } from "@/lib/faq";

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
  category: {
    id: string;
    name: string;
  } | null;
}

export default function EvoPage() {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const filters = useShopFilters();

  useEffect(() => {
    fetchEvoProducts();
  }, [filters.sortBy, filters.minPrice, filters.maxPrice, filters.showFeatured]);

  const fetchEvoProducts = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: "1",
        limit: "12",
      });
      filters.appendToSearchParams(params);
      const categoriesData = { categories: await fetchShopCategories() };
      const evoCategory = findCategoryByBrandSlug(categoriesData.categories ?? [], BRAND_LINE_SLUGS.evo);

      if (evoCategory) {
        setCategoryId(evoCategory.id);
        params.set("categoryId", evoCategory.id);
      } else {
        // Never fall back to search=evo — it matches unrelated Portuguese text
        // ("revolucionária", etc.) and pulls ~150 products with huge payloads.
        // Prefer the showcasing section tag if the category rename isn't resolvable.
        params.set("showcasingSection", "evo");
      }

      const res = await fetch(`/api/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.pagination) {
          setProducts(data.products || []);
        } else {
          setProducts(Array.isArray(data) ? data : data.products || []);
        }
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  };



  return (
    <>
      <ShopSplitHero
        title={t("productPages.evoProducts")}
        description={t("productPages.evo.heroDescription")}
        videoSrc="/evo-hero.mp4"
        mobileImageSrc={mobileEvoHero.src}
        imageAlt={t("nav.shopMenu.evo")}
        badge={<GeminiHeroBadge />}
      />

      <ShopProductsHeader filters={filters} />

      <section id="products" className="relative w-full min-h-screen scroll-mt-28 bg-brand-white py-10 md:py-14">
        <div className="container mx-auto max-w-7xl px-4">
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
                  outOfStock={(product as any).outOfStock}
                  hemaFree={(product as any).hemaFree}
                  rating={product.rating}
                  reviewCount={product.reviewCount}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="w-full bg-brand-white pb-12 pt-4 md:pb-16">
        <div className="container mx-auto max-w-7xl px-4">
          <BlogFaq
            title={t("productPages.evoFaqTitle")}
            intro={t("productPages.evoFaqIntro")}
            keepOneOpen
            layout="split"
            items={
              [
                {
                  question: t("productPages.evoFaqQ1"),
                  answer: t("productPages.evoFaqA1"),
                },
                {
                  question: t("productPages.evoFaqQ2"),
                  answer: t("productPages.evoFaqA2"),
                },
                {
                  question: t("productPages.evoFaqQ3"),
                  answer: t("productPages.evoFaqA3"),
                },
              ] satisfies FaqItem[]
            }
          />
        </div>
      </section>

      {/* Product Reviews Section */}
      <ProductReviews
        categoryId={categoryId}
        productIds={products.map((product) => product.id)}
      />

    </>
  );
}

