import {
  buildItemListJsonLd,
  type ItemListEntry,
} from "@/lib/seo/item-list-seo";

export function ItemListJsonLd({
  name,
  path,
  items,
}: {
  name: string;
  path: string;
  items: ItemListEntry[];
}) {
  if (!items.length) return null;
  const jsonLd = buildItemListJsonLd({ name, path, items });
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
