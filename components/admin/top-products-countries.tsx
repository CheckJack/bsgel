"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronRight } from "lucide-react";

interface TopProduct {
  name: string;
  items: string;
  coupon: string;
  discount: string;
  price: string;
  flag: string;
  image?: string;
  productId: string;
}

interface TopProductsCountriesProps {
  topProducts?: TopProduct[];
  topCountries?: unknown[];
  totalSales?: number;
}

export function TopProductsCountries({
  topProducts: initialTopProducts,
}: TopProductsCountriesProps) {
  const router = useRouter();
  const [topProducts, setTopProducts] = useState<TopProduct[]>(initialTopProducts || []);
  const [isLoading, setIsLoading] = useState(!initialTopProducts);

  useEffect(() => {
    if (initialTopProducts) {
      setTopProducts(initialTopProducts);
      setIsLoading(false);
    }
  }, [initialTopProducts]);

  useEffect(() => {
    const fetchData = async () => {
      if (initialTopProducts) return;
      try {
        setIsLoading(true);
        const res = await fetch("/api/admin/dashboard/stats");
        if (res.ok) {
          const data = await res.json();
          setTopProducts(data.topProducts || []);
        }
      } catch (error) {
        console.error("Failed to fetch data:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [initialTopProducts]);

  return (
    <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne dark:text-white/45">
              Catalogue
            </p>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">
              Top Products
            </CardTitle>
          </div>
          <button
            type="button"
            onClick={() => router.push("/admin/products")}
            className="inline-flex items-center gap-1 text-sm font-medium text-pink-900 transition-colors hover:text-brand-black dark:text-brand-sweet-bianca dark:hover:text-white"
          >
            View all
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-brand-black" />
          </div>
        ) : topProducts.length === 0 ? (
          <div className="py-8 text-center text-brand-champagne dark:text-white/45">
            No products found
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {topProducts.map((product, index) => (
              <button
                key={product.productId || index}
                type="button"
                onClick={() =>
                  product.productId
                    ? router.push(`/admin/products/${product.productId}`)
                    : router.push("/admin/products")
                }
                className="flex items-center gap-3 rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/60 p-3 text-left transition-colors dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-md bg-brand-sweet-bianca/60 dark:bg-white/10">
                  {product.image ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] uppercase tracking-wide text-brand-champagne">
                      N/A
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-[#211f1c] dark:text-white">
                    {product.name}
                  </div>
                  <div className="mt-0.5 text-xs text-brand-champagne dark:text-white/45">
                    {product.items}
                  </div>
                </div>
                <div className="text-sm font-semibold text-pink-900 dark:text-brand-sweet-bianca">
                  {product.price}
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
