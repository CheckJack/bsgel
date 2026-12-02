import { getSiteOrigin } from "@/lib/seo/product-seo";

export type ItemListEntry = {
  id: string;
  slug?: string | null;
  name: string;
};

/**
 * Collection / category listing JSON-LD for Ahrefs + Google.
 * Lists the products visible on the current page (not the full catalog).
 */
export function buildItemListJsonLd(opts: {
  name: string;
  path: string;
  items: ItemListEntry[];
}) {
  const origin = getSiteOrigin() || "https://biosculpture.pt";
  const pagePath = opts.path.startsWith("/") ? opts.path : `/${opts.path}`;
  const pageUrl = `${origin}${pagePath}`;

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: opts.name,
    url: pageUrl,
    numberOfItems: opts.items.length,
    itemListElement: opts.items.map((item, index) => {
      const slug = (item.slug || item.id || "").trim();
      const itemUrl = `${origin}/products/${encodeURIComponent(slug)}`;
      // Summary-page Carousel pattern: ListItem may have url OR item, not both.
      return {
        "@type": "ListItem",
        position: index + 1,
        url: itemUrl,
        name: item.name,
      };
    }),
  };
}

export function itemListScriptId(path: string) {
  return `itemlist-jsonld-${path.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}`;
}
