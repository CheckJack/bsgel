import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import RedsPageClient from "./reds-page-client";

export const dynamic = "force-dynamic";

export default async function RedsPage() {
  const list = await getProductList({
    showcasingSection: "reds",
    page: 1,
    limit: 12,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/gemini/reds")?.defaultTitle ||
          "Cores Vermelhas Verniz Clássico | Bio Sculpture"
        }
        path="/gemini/reds"
        items={list.products}
      />
      <RedsPageClient />
    </>
  );
}
