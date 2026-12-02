import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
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

function parseCategoryIds(raw: FormDataEntryValue | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(String(raw));
    if (Array.isArray(parsed)) {
      return parsed.map(String).filter(Boolean);
    }
  } catch {
    // comma-separated fallback
    return String(raw)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim() || "";
  const type = searchParams.get("type") as AdminResourceType | "all" | null;
  const categoryId = searchParams.get("categoryId") || "";

  const where: any = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
      { url: { contains: search, mode: "insensitive" } },
    ];
  }
  if (type && type !== "all") {
    where.type = type;
  }
  if (categoryId) {
    where.categories = { some: { categoryId } };
  }

  const resources = await db.adminResource.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      categories: {
        include: { category: true },
      },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({ resources });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const formData = await req.formData();
    const name = String(formData.get("name") || "").trim();
    const descriptionRaw = formData.get("description");
    const description =
      descriptionRaw != null ? String(descriptionRaw).trim() || null : null;
    const type = String(formData.get("type") || "").toUpperCase() as AdminResourceType;
    const categoryIds = parseCategoryIds(formData.get("categoryIds"));
    const linkUrl = String(formData.get("url") || "").trim();
    const file = formData.get("file") as File | null;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!["LINK", "FILE", "MEDIA"].includes(type)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    if (categoryIds.length) {
      const found = await db.adminResourceCategory.count({
        where: { id: { in: categoryIds } },
      });
      if (found !== categoryIds.length) {
        return NextResponse.json({ error: "Invalid category" }, { status: 400 });
      }
    }

    let url: string | null = null;
    let mimeType: string | null = null;
    let size: number | null = null;

    if (type === "LINK") {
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
      url = linkUrl;
    } else {
      if (!file || !(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: "File is required" }, { status: 400 });
      }
      if (file.size > ADMIN_RESOURCE_MAX_BYTES) {
        return NextResponse.json(
          { error: `File is too large (max ${ADMIN_RESOURCE_MAX_MB}MB)` },
          { status: 400 }
        );
      }
      mimeType = file.type || "application/octet-stream";
      if (type === "MEDIA" && !isMediaMime(mimeType)) {
        return NextResponse.json(
          { error: "Media must be an image, video, or audio file" },
          { status: 400 }
        );
      }
      if (type === "FILE" && isMediaMime(mimeType)) {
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
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(filepath, buffer);
      url = `/uploads/resources/${filename}`;
      size = file.size;
    }

    const resource = await db.adminResource.create({
      data: {
        name,
        description,
        type,
        url,
        mimeType,
        size,
        createdById: session.user.id,
        categories: categoryIds.length
          ? {
              create: categoryIds.map((categoryId) => ({ categoryId })),
            }
          : undefined,
      },
      include: {
        categories: { include: { category: true } },
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ resource }, { status: 201 });
  } catch (err) {
    console.error("Create admin resource failed:", err);
    return NextResponse.json({ error: "Failed to create resource" }, { status: 500 });
  }
}
