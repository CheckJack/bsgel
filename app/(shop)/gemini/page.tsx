import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import { GeminiPageClient } from "./gemini-page-client";

export const dynamic = "force-dynamic";

export default async function GeminiPage() {
  const list = await getProductList({
    showcasingSection: "gemini",
    page: 1,
    limit: 10,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/gemini")?.defaultTitle ||
          "Verniz Clássico | Bio Sculpture"
        }
        path="/gemini"
        items={list.products}
      />
      <GeminiPageClient
        initialProducts={list.products}
        initialPage={list.pagination.page}
        initialTotalPages={list.pagination.totalPages}
      />
    </>
  );
}
