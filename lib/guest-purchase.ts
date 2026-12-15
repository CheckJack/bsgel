import { db } from "@/lib/db"
import {
  getFinalClientCategoryIds,
  isRetailCategorySlug,
  normalizePurchaseAccess,
  type PurchaseAccessResult,
} from "@/lib/certifications"

/**
 * Guest / anonymous purchase check.
 * Additive only: mirrors the OPEN + retail/final-client paths from
 * canUserPurchaseProduct. Does NOT change logged-in certification logic.
 * Guests never get pro / REQUIRE_CERTIFICATION products.
 */
export async function canGuestPurchaseProduct(
  productId: string
): Promise<PurchaseAccessResult> {
  try {
    const product = await db.product.findUnique({
      where: { id: productId },
      include: { category: true },
    })

    if (!product) {
      return {
        canPurchase: false,
        code: "PRODUCT_NOT_FOUND",
        error: "Product not found",
      }
    }

    if (product.hidden) {
      return {
        canPurchase: false,
        code: "PRODUCT_HIDDEN",
        error: "This product is not available",
      }
    }

    const purchaseAccess = normalizePurchaseAccess(
      (product as { purchaseAccess?: unknown }).purchaseAccess
    )

    if (purchaseAccess === "OPEN") {
      return { canPurchase: true }
    }

    if (purchaseAccess === "REQUIRE_CERTIFICATION") {
      return {
        canPurchase: false,
        code: "CERTIFICATION_REQUIRED",
        categoryName: product.category?.name,
        error:
          "This product requires a professional certification. Please sign in with a certified account.",
      }
    }

    // FOLLOW_CATEGORY
    if (!product.category) {
      return { canPurchase: true }
    }

    const allowedIds = await getFinalClientCategoryIds()
    if (allowedIds.has(product.category.id)) {
      return { canPurchase: true }
    }
    if (isRetailCategorySlug(product.category.slug)) {
      return { canPurchase: true }
    }

    const restricted = await db.certificationCategory.findFirst({
      where: {
        categoryId: product.category.id,
        certification: { isSystem: false },
      },
      select: { id: true },
    })

    if (restricted) {
      return {
        canPurchase: false,
        code: "CERTIFICATION_REQUIRED",
        categoryName: product.category.name,
        error:
          "This product category requires a certification. Please sign in with a certified account.",
      }
    }

    return { canPurchase: true }
  } catch (error) {
    console.error("Error checking guest product access:", error)
    return {
      canPurchase: false,
      code: "ACCESS_CHECK_FAILED",
      error: "An error occurred while checking purchase access",
    }
  }
}

export async function assertGuestCartEligible(
  productIds: string[]
): Promise<PurchaseAccessResult & { productId?: string }> {
  for (const productId of productIds) {
    const check = await canGuestPurchaseProduct(productId)
    if (!check.canPurchase) {
      return { ...check, productId }
    }
  }
  return { canPurchase: true }
}
