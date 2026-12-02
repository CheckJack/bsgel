import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { slugifyResourceCategory } from "@/lib/admin-resources";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const categories = await db.adminResourceCategory.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { resources: true } },
    },
  });

  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const description =
      body.description != null ? String(body.description).trim() || null : null;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    let slug = slugifyResourceCategory(name) || `category-${Date.now()}`;
    const existingSlug = await db.adminResourceCategory.findUnique({ where: { slug } });
    if (existingSlug) {
      slug = `${slug}-${Date.now().toString(36)}`;
    }

    const category = await db.adminResourceCategory.create({
      data: { name, slug, description },
      include: { _count: { select: { resources: true } } },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "A category with this name already exists" },
        { status: 400 }
      );
    }
    console.error("Create resource category failed:", err);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
