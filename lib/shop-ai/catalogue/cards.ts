import type { Catalogue, CatalogueProduct } from "@/lib/shop-ai/catalogue";
import { canPurchase, productTier, type ShopperAccess } from "@/lib/shop-ai/catalogue/access";
import type { ShopAiProductCard } from "@/lib/shop-ai/types";

export function toProductCard(
  product: CatalogueProduct,
  catalogue: Catalogue,
  access: ShopperAccess
): ShopAiProductCard {
  const tone = catalogue.tones.find((t) => product.tags.includes(t.id));
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    href: `/products/${encodeURIComponent(product.slug)}`,
    image: product.image,
    categoryName: product.categoryName,
    price: product.price,
    compareAtPrice: product.onSale ? product.regularPrice : null,
    sizeLabel: product.sizes[0]?.label ?? null,
    inStock: product.inStock,
    hemaFree: product.hemaFree,
    tier: productTier(product, catalogue),
    canPurchase: canPurchase(product, access),
    toneSwatch: tone?.swatch ?? null,
  };
}

/** Compact view of a product for the model: enough to reason, cheap on tokens. */
export function toModelSummary(
  product: CatalogueProduct,
  catalogue: Catalogue,
  access: ShopperAccess
) {
  const tones = catalogue.tones.filter((t) => product.tags.includes(t.id)).map((t) => t.labelEn);
  return {
    slug: product.slug,
    name: product.name,
    href: `/products/${encodeURIComponent(product.slug)}`,
    category: product.categoryName,
    tags: product.tags.filter((t) => !catalogue.tones.some((tone) => tone.id === t)),
    tones,
    priceEur: product.price,
    regularPriceEur: product.onSale ? product.regularPrice : undefined,
    sizes: product.sizes.map((s) => s.label),
    inStock: product.inStock,
    hemaFree: product.hemaFree || undefined,
    tier: productTier(product, catalogue),
    userCanBuy: canPurchase(product, access),
    summary: product.description.slice(0, 180) || undefined,
  };
}
