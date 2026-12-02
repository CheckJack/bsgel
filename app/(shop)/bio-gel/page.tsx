import { db } from "@/lib/db";
import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import { BioGelPageClient } from "./bio-gel-page-client";

export const dynamic = "force-dynamic";

export default async function BioGelPage() {
  const categories = await db.category.findMany({
    select: { id: true, name: true, slug: true },
  });
  const bioGelCategory = categories.find((cat) => {
    const name = cat.name.toLowerCase();
    const slug = (cat.slug || "").toLowerCase();
    return name === "bio gel" || name === "biogel" || slug === "bio-gel" || slug === "biogel";
  });

  const list = await getProductList({
    categoryId: bioGelCategory?.id ?? null,
    search: bioGelCategory ? null : "bio gel",
    page: 1,
    limit: 10,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/bio-gel")?.defaultTitle || "Bio Gel | Bio Sculpture"
        }
        path="/bio-gel"
        items={list.products}
      />
      <BioGelPageClient
        initialProducts={list.products}
        initialPage={list.pagination.page}
        initialTotalPages={list.pagination.totalPages}
        initialCategoryId={bioGelCategory?.id}
      />
    </>
  );
}
