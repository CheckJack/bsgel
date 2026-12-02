import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  ADMIN_RESOURCE_MAX_BYTES,
  ADMIN_RESOURCE_MAX_MB,
  isMediaMime,
  type AdminResourceType,
} from "@/lib/admin-resources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "resources");

async function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }
}

function parseCategoryIds(raw: FormDataEntryValue | null): string[] | null {
  if (raw == null) return null;
  try {
    const parsed = JSON.parse(String(raw));
    if (Array.isArray(parsed)) {
      return parsed.map(String).filter(Boolean);
    }
  } catch {
    return String(raw)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

async function removeLocalUpload(url: string | null | undefined) {
  if (!url || !url.startsWith("/uploads/resources/")) return;
  const filename = url.replace("/uploads/resources/", "");
  if (!filename || filename.includes("..") || filename.includes("/")) return;
  const filepath = join(UPLOAD_DIR, filename);
  if (existsSync(filepath)) {
    try {
      await unlink(filepath);
    } catch {
      // ignore
    }
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const existing = await db.adminResource.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Resource not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const nameRaw = formData.get("name");
    const descriptionRaw = formData.get("description");
    const typeRaw = formData.get("type");
    const linkUrlRaw = formData.get("url");
    const categoryIds = parseCategoryIds(formData.get("categoryIds"));
    const file = formData.get("file") as File | null;

    const data: {
      name?: string;
      description?: string | null;
      type?: AdminResourceType;
      url?: string | null;
      mimeType?: string | null;
      size?: number | null;
    } = {};

    if (nameRaw != null) {
      const name = String(nameRaw).trim();
      if (!name) {
        return NextResponse.json({ error: "Name is required" }, { status: 400 });
      }
      data.name = name;
    }
    if (descriptionRaw !== null && descriptionRaw !== undefined) {
      data.description = String(descriptionRaw).trim() || null;
    }

    const nextType = (
      typeRaw != null ? String(typeRaw).toUpperCase() : existing.type
    ) as AdminResourceType;
    if (!["LINK", "FILE", "MEDIA"].includes(nextType)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }
    if (typeRaw != null) data.type = nextType;

    if (categoryIds) {
      const found = await db.adminResourceCategory.count({
        where: { id: { in: categoryIds } },
      });
      if (found !== categoryIds.length) {
        return NextResponse.json({ error: "Invalid category" }, { status: 400 });
      }
    }

    if (nextType === "LINK") {
      const linkUrl =
        linkUrlRaw != null ? String(linkUrlRaw).trim() : existing.url || "";
      if (!linkUrl) {
        return NextResponse.json({ error: "URL is required for links" }, { status: 400 });
      }
      try {
        const parsed = new URL(linkUrl);
        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error("bad protocol");
        }
      } catch {
        return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
      }
      if (existing.type !== "LINK" && existing.url) {
        await removeLocalUpload(existing.url);
      }
      data.url = linkUrl;
      data.mimeType = null;
      data.size = null;
    } else if (file && file instanceof File && file.size > 0) {
      if (file.size > ADMIN_RESOURCE_MAX_BYTES) {
        return NextResponse.json(
          { error: `File is too large (max ${ADMIN_RESOURCE_MAX_MB}MB)` },
          { status: 400 }
        );
      }
      const mimeType = file.type || "application/octet-stream";
      if (nextType === "MEDIA" && !isMediaMime(mimeType)) {
        return NextResponse.json(
          { error: "Media must be an image, video, or audio file" },
          { status: 400 }
        );
      }
      if (nextType === "FILE" && isMediaMime(mimeType)) {
        return NextResponse.json(
          { error: "Use Media type for images, video, or audio" },
          { status: 400 }
        );
      }
      await ensureUploadDir();
      const timestamp = Date.now();
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const filename = `${timestamp}_${sanitizedName}`;
      const filepath = join(UPLOAD_DIR, filename);
      await writeFile(filepath, Buffer.from(await file.arrayBuffer()));
      if (existing.url) await removeLocalUpload(existing.url);
      data.url = `/uploads/resources/${filename}`;
      data.mimeType = mimeType;
      data.size = file.size;
    } else if (existing.type === "LINK" && (nextType === "FILE" || nextType === "MEDIA")) {
      return NextResponse.json(
        { error: "Upload a file when changing type from link" },
        { status: 400 }
      );
    }

    const resource = await db.$transaction(async (tx) => {
      if (categoryIds) {
        await tx.adminResourceCategoryAssignment.deleteMany({
          where: { resourceId: params.id },
        });
        if (categoryIds.length) {
          await tx.adminResourceCategoryAssignment.createMany({
            data: categoryIds.map((categoryId) => ({
              resourceId: params.id,
              categoryId,
            })),
          });
        }
      }
      return tx.adminResource.update({
        where: { id: params.id },
        data,
        include: {
          categories: { include: { category: true } },
          createdBy: { select: { id: true, name: true, email: true } },
        },
      });
    });

    return NextResponse.json({ resource });
  } catch (err) {
    console.error("Update admin resource failed:", err);
    return NextResponse.json({ error: "Failed to update resource" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const existing = await db.adminResource.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Resource not found" }, { status: 404 });
    }
    await db.adminResource.delete({ where: { id: params.id } });
    await removeLocalUpload(existing.url);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete admin resource failed:", err);
    return NextResponse.json({ error: "Failed to delete resource" }, { status: 500 });
  }
}
