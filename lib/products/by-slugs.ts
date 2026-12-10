import { db } from "@/lib/db";
import {
  PRODUCT_LIST_SELECT,
  attachReviewStats,
} from "@/lib/products/list-select";
import {
  sanitizeProductList,
  sanitizeProductListFull,
} from "@/lib/products/list-images";

export type ProductCardPayload = {
  id: string;
  slug: string;
  name: string;
  price: string;
  salePrice: string | null;
  image: string | null;
  images: string[];
  featured: boolean;
  outOfStock: boolean;
  hemaFree: boolean;
  rating: number;
  reviewCount: number;
};

function serializePrice(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "object" && value !== null && "toString" in value) {
    return (value as { toString: () => string }).toString();
  }
  return String(value);
}

type GetProductsBySlugsOptions = {
  /** Keep full product gallery (natal mobile swipe). Default: trim to 2. */
  fullGallery?: boolean;
};

/** Fetch products by slug, preserving request order. Skips missing/hidden. */
export async function getProductsBySlugs(
  slugs: readonly string[],
  options: GetProductsBySlugsOptions = {}
): Promise<ProductCardPayload[]> {
  const unique = Array.from(new Set(slugs.filter(Boolean)));
  if (unique.length === 0) return [];

  const products = await db.product.findMany({
    where: { slug: { in: unique }, hidden: false },
    select: PRODUCT_LIST_SELECT,
  });

  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const ordered = unique
    .map((slug) => bySlug.get(slug))
    .filter((p): p is (typeof products)[number] => Boolean(p));

  const withReviews = await attachReviewStats(db, ordered);
  const sanitized = options.fullGallery
    ? sanitizeProductListFull(withReviews)
    : sanitizeProductList(withReviews);

  return sanitized.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: serializePrice(p.price) ?? "0",
    salePrice: serializePrice(p.salePrice),
    image: p.image,
    images: p.images ?? [],
    featured: p.featured,
    outOfStock: p.outOfStock,
    hemaFree: p.hemaFree,
    rating: p.rating ?? 0,
    reviewCount: p.reviewCount ?? 0,
  }));
}
