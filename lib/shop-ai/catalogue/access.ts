import type { Catalogue, CatalogueProduct } from "@/lib/shop-ai/catalogue";

export type ShopperAccess =
  | { kind: "all" }
  | { kind: "limited"; allowedCategoryIds: Set<string> };

/**
 * Mirrors canUserPurchaseFromCategory in lib/certifications.ts: open categories
 * for everyone, plus the categories of an approved certification.
 */
export function accessFor(catalogue: Catalogue, approvedCategoryIds?: Set<string> | null): ShopperAccess {
  const allowed = new Set(catalogue.openCategoryIds);
  approvedCategoryIds?.forEach((id) => allowed.add(id));
  return { kind: "limited", allowedCategoryIds: allowed };
}

export function productTier(product: CatalogueProduct, catalogue: Catalogue): "retail" | "professional" {
  if (!product.categoryId) return "retail";
  return catalogue.openCategoryIds.has(product.categoryId) ? "retail" : "professional";
}

export function canPurchase(product: CatalogueProduct, access: ShopperAccess): boolean {
  if (access.kind === "all" || !product.categoryId) return true;
  return access.allowedCategoryIds.has(product.categoryId);
}

export function canPurchaseCategory(categoryId: string, access: ShopperAccess): boolean {
  return access.kind === "all" || access.allowedCategoryIds.has(categoryId);
}
