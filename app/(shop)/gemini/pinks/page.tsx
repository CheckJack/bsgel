import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import PinksPageClient from "./pinks-page-client";

export const dynamic = "force-dynamic";

export default async function PinksPage() {
  const list = await getProductList({
    showcasingSection: "pinks",
    page: 1,
    limit: 12,
    sortBy: "newest",
  });

  return (
    <>
      <ItemListJsonLd
        name={
          findRouteDefinition("/gemini/pinks")?.defaultTitle ||
          "Cores Rosa Verniz Clássico | Bio Sculpture"
        }
        path="/gemini/pinks"
        items={list.products}
      />
      <PinksPageClient />
    </>
  );
}
