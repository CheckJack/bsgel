import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { ensureUniqueProductSlug } from "@/lib/products/resolve";
import { revalidateProductCache } from "@/lib/products/revalidate-cache";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions);

    if (!session?.user?.id || session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Unauthorized - Admin access required" },
        { status: 401 }
      );
    }

    // Fetch the original product
    const originalProduct = await db.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        image: true,
        images: true,
        featured: true,
        categoryId: true,
        attributes: true,
        howToUse: true,
        ingredients: true,
        specifications: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    if (!originalProduct) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404 }
      );
    }

    // Create a duplicate with "Copy of" prefix
    const copyName = `Copy of ${originalProduct.name}`;
    const duplicatedProduct = await db.product.create({
      data: {
        name: copyName,
        slug: await ensureUniqueProductSlug(copyName),
        description: originalProduct.description,
        price: originalProduct.price,
        // salePrice and discountPercentage don't exist in database
        image: originalProduct.image,
        images: originalProduct.images,
        featured: false, // Don't duplicate featured status
        categoryId: originalProduct.categoryId,
        attributes: originalProduct.attributes as any,
        howToUse: originalProduct.howToUse,
        ingredients: originalProduct.ingredients,
        specifications: originalProduct.specifications,
      },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        image: true,
        images: true,
        featured: true,
        categoryId: true,
        attributes: true,
        createdAt: true,
        updatedAt: true,
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    });

    revalidateProductCache({
      id: duplicatedProduct.id,
      slug: (duplicatedProduct as { slug?: string | null }).slug,
    });

    return NextResponse.json(duplicatedProduct, { status: 201 });
  } catch (error: any) {
    console.error("Failed to duplicate product:", error);
    return NextResponse.json(
      {
        error: "Failed to duplicate product",
        details: error?.message || "Unknown error",
      },
      { status: 500 }
    );
  }
}

