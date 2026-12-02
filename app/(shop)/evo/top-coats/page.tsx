import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import EvoTopCoatsPageClient from "./top-coats-page-client";

export const dynamic = "force-dynamic";

export default async function EvoTopCoatsPage() {
  const list = await getProductList({
    search: "top coat",
    page: 1,
    limit: 12,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/evo/top-coats")?.defaultTitle ||
          "Top Coats Verniz Gel | Bio Sculpture"
        }
        path="/evo/top-coats"
        items={list.products}
      />
      <EvoTopCoatsPageClient />
    </>
  );
}
