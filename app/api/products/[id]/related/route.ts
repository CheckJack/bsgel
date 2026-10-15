import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { sanitizeProductList } from "@/lib/products/list-images"
import { findProductIdByParam } from "@/lib/products/resolve"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: rawParam } = await params
    const id = (await findProductIdByParam(rawParam)) || rawParam
    const product = await db.product.findUnique({
      where: { id },
      include: {
        category: true,
      },
    })

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const relatedProducts: any[] = []
    const productIds = new Set<string>([id]) // Track products we've already included

    // Strategy 1: Find products frequently bought together
    // Get orders that contain this product
    const ordersWithThisProduct = await db.orderItem.findMany({
      where: {
        productId: id,
      },
      select: {
        orderId: true,
      },
    })

    if (ordersWithThisProduct.length > 0) {
      const orderIds = ordersWithThisProduct.map((item) => item.orderId)

      // Find other products in those same orders
      const frequentlyBoughtTogether = await db.orderItem.groupBy({
        by: ["productId"],
        where: {
          orderId: { in: orderIds },
          productId: { not: id }, // Exclude current product
        },
        _count: {
          productId: true,
        },
        orderBy: {
          _count: {
            productId: "desc",
          },
        },
        take: 4, // Get top 4 most frequently bought together
      })

      // Fetch the actual products
      const frequentlyBoughtProductIds = frequentlyBoughtTogether.map(
        (item) => item.productId
      )

      if (frequentlyBoughtProductIds.length > 0) {
        const frequentlyBoughtProducts = await db.product.findMany({
          where: {
            id: { in: frequentlyBoughtProductIds },
            hidden: false,
          },
          include: {
            category: true,
          },
        })

        // Add review stats to frequently bought products
        if (frequentlyBoughtProducts.length > 0) {
          const productIds = frequentlyBoughtProducts.map(p => p.id);
          const reviewStats = await db.productReview.groupBy({
            by: ['productId'],
            where: {
              productId: { in: productIds },
              status: 'APPROVED',
            },
            _count: {
              id: true,
            },
            _avg: {
              rating: true,
            },
          });

          const statsMap = new Map(
            reviewStats.map(stat => [
              stat.productId,
              {
                reviewCount: stat._count.id,
                rating: stat._avg.rating || 0,
              }
            ])
          );

          frequentlyBoughtProducts.forEach((p: any) => {
            const stats = statsMap.get(p.id);
            p.reviewCount = stats?.reviewCount || 0;
            p.rating = stats?.rating || 0;
          });
        }

        // Add to related products, maintaining order by frequency
        for (const productId of frequentlyBoughtProductIds) {
          const product = frequentlyBoughtProducts.find((p) => p.id === productId)
          if (product) {
            relatedProducts.push(product)
            productIds.add(product.id)
          }
        }
      }
    }

    // Strategy 2: If we don't have enough products, add products from the same category
    if (relatedProducts.length < 4 && product.categoryId) {
      const categoryProducts = await db.product.findMany({
        where: {
          categoryId: product.categoryId,
          id: { notIn: Array.from(productIds) }, // Exclude already included products
          hidden: false,
        },
        include: {
          category: true,
        },
        take: 4 - relatedProducts.length,
        orderBy: {
          createdAt: "desc", // Show newest first
        },
      })

      // Add review stats to category products
      if (categoryProducts.length > 0) {
        const productIdsForStats = categoryProducts.map(p => p.id);
        const reviewStats = await db.productReview.groupBy({
          by: ['productId'],
          where: {
            productId: { in: productIdsForStats },
            status: 'APPROVED',
          },
          _count: {
            id: true,
          },
          _avg: {
            rating: true,
          },
        });

        const statsMap = new Map(
          reviewStats.map(stat => [
            stat.productId,
            {
              reviewCount: stat._count.id,
              rating: stat._avg.rating || 0,
            }
          ])
        );

        categoryProducts.forEach((p: any) => {
          const stats = statsMap.get(p.id);
          p.reviewCount = stats?.reviewCount || 0;
          p.rating = stats?.rating || 0;
        });
      }

      relatedProducts.push(...categoryProducts)
      categoryProducts.forEach((p) => productIds.add(p.id))
    }

    // Strategy 3: If still not enough, add featured products from other categories
    if (relatedProducts.length < 4) {
      const featuredProducts = await db.product.findMany({
        where: {
          featured: true,
          id: { notIn: Array.from(productIds) },
          hidden: false,
        },
        include: {
          category: true,
        },
        take: 4 - relatedProducts.length,
        orderBy: {
          createdAt: "desc",
        },
      })

      relatedProducts.push(...featuredProducts)
    }

    // Limit to 4 products max and serialize Decimal fields
    const finalRelatedProducts = relatedProducts.slice(0, 4).map((product: any) => {
      let priceString = '0';
      if (product.price !== null && product.price !== undefined) {
        if (typeof product.price === 'object' && 'toString' in product.price) {
          priceString = product.price.toString();
        } else {
          priceString = String(product.price);
        }
      }
      
      // salePrice doesn't exist in database
      return {
        ...product,
        price: priceString,
        salePrice: null, // Field doesn't exist in database
        discountPercentage: null, // Field doesn't exist in database
      };
    })

    return NextResponse.json({ products: sanitizeProductList(finalRelatedProducts) })
  } catch (error: any) {
    console.error("Failed to fetch related products:", error)
    console.error("Error details:", {
      message: error?.message,
      code: error?.code,
      stack: error?.stack,
      params: (await params).id,
    })
    return NextResponse.json(
      { 
        error: "Failed to fetch related products",
        details: error?.message || "Unknown error"
      },
      { status: 500 }
    )
  }
}

