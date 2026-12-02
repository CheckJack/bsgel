import { db } from "@/lib/db";
import { getProductList } from "@/lib/products/get-product-list";
import { BRAND_LINE_SLUGS, findCategoryByBrandSlug } from "@/lib/brand-lines";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import { EthosPageClient } from "./ethos-page-client";

export const dynamic = "force-dynamic";

export default async function EthosPage() {
  const categories = await db.category.findMany({
    select: { id: true, name: true, slug: true },
  });
  const ethosCategory = findCategoryByBrandSlug(categories, BRAND_LINE_SLUGS.ethos);

  const list = await getProductList({
    categoryId: ethosCategory?.id ?? null,
    search: ethosCategory ? null : "ethos",
    page: 1,
    limit: 10,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/ethos")?.defaultTitle ||
          "Cuidados das Unhas | Bio Sculpture"
        }
        path="/ethos"
        items={list.products}
      />
      <EthosPageClient
        initialProducts={list.products}
        initialPage={list.pagination.page}
        initialTotalPages={list.pagination.totalPages}
        initialCategoryId={ethosCategory?.id}
      />
    </>
  );
}
