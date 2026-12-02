import { db } from "@/lib/db";
import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import { SpaPageClient } from "./spa-page-client";

export const dynamic = "force-dynamic";

export default async function SpaPage() {
  const categories = await db.category.findMany({
    select: { id: true, name: true, slug: true },
  });
  const spaCategory = categories.find(
    (cat) => cat.name.toLowerCase() === "spa" || cat.slug?.toLowerCase() === "spa"
  );

  const list = await getProductList({
    categoryId: spaCategory?.id ?? null,
    search: spaCategory ? null : "spa",
    page: 1,
    limit: 12,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/spa")?.defaultTitle || "Cuidados Spa | Bio Sculpture"
        }
        path="/spa"
        items={list.products}
      />
      <SpaPageClient
        initialProducts={list.products}
        initialPage={list.pagination.page}
        initialTotalPages={list.pagination.totalPages}
        initialCategoryId={spaCategory?.id}
      />
    </>
  );
}
