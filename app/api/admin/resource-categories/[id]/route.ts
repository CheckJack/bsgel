import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { slugifyResourceCategory } from "@/lib/admin-resources";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const data: { name?: string; slug?: string; description?: string | null } = {};

    if (body.name != null) {
      const name = String(body.name).trim();
      if (!name) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
      }
      data.name = name;
      data.slug = slugifyResourceCategory(name) || `category-${Date.now()}`;
    }
    if (body.description !== undefined) {
      data.description =
        body.description != null ? String(body.description).trim() || null : null;
    }

    const category = await db.adminResourceCategory.update({
      where: { id: params.id },
      data,
      include: { _count: { select: { resources: true } } },
    });

    return NextResponse.json({ category });
  } catch (err: any) {
    if (err?.code === "P2025") {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "A category with this name already exists" },
        { status: 400 }
      );
    }
    console.error("Update resource category failed:", err);
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    await db.adminResourceCategory.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    if (err?.code === "P2025") {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    console.error("Delete resource category failed:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
