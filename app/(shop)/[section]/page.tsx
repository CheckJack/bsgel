import { notFound } from "next/navigation";
import { getProductList } from "@/lib/products/get-product-list";
import { ItemListJsonLd } from "@/components/seo/item-list-json-ld";
import { findRouteDefinition } from "@/lib/seo/site-routes";
import { SHOP_SECTIONS } from "./section-config";
import { ShopSectionPageClient } from "./section-page-client";

export const dynamic = "force-dynamic";

export default async function ShopSectionPage({
  params,
}: {
  params: { section: string };
}) {
  const config = SHOP_SECTIONS[params.section];
  if (!config) {
    notFound();
  }

  const list = await getProductList({
    showcasingSection: config.showcasingSection,
    page: 1,
    limit: 12,
    sortBy: "newest",
  });

  const routeTitle =
    findRouteDefinition(`/${params.section}`)?.defaultTitle ||
    `${config.title || config.showcasingSection || params.section} | Bio Sculpture`;

  return (
    <>
      <ItemListJsonLd
        name={routeTitle}
        path={`/${params.section}`}
        items={list.products}
      />
      <ShopSectionPageClient
        section={params.section}
        config={config}
        initialProducts={list.products}
        initialPage={list.pagination.page}
        initialTotalPages={list.pagination.totalPages}
      />
    </>
  );
}
