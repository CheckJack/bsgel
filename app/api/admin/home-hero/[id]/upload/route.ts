import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { extractMediaMetadata } from "@/lib/admin-content/media-meta";
import {
  HOME_HERO_IMAGE_SPECS,
  serializeHomeHeroCampaign,
  type HomeHeroImageSlot,
} from "@/lib/home-hero";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "home-hero");
const MAX_BYTES = 12 * 1024 * 1024;

type Ctx = { params: { id: string } };

const SLOTS = new Set<HomeHeroImageSlot | "badge">(["mobile", "tablet", "desktop", "badge"]);

async function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const existing = await db.homeHeroCampaign.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const slotRaw = String(formData.get("slot") || "");
    if (!SLOTS.has(slotRaw as HomeHeroImageSlot | "badge")) {
      return NextResponse.json(
        { error: "slot must be mobile, tablet, desktop, or badge" },
        { status: 400 }
      );
    }
    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "File too large (max 12MB)" }, { status: 400 });
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "Only images are allowed" }, { status: 400 });
    }

    await ensureUploadDir();
    const timestamp = Date.now();
    const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const filename = `${params.id}_${slotRaw}_${timestamp}_${sanitized}`;
    const absPath = join(UPLOAD_DIR, filename);
    await writeFile(absPath, Buffer.from(await file.arrayBuffer()));
    const url = `/uploads/home-hero/${filename}`;

    const meta = await extractMediaMetadata(absPath, "IMAGE");
    let dimensionWarning: string | null = null;
    if (slotRaw !== "badge") {
      const spec = HOME_HERO_IMAGE_SPECS[slotRaw as HomeHeroImageSlot];
      if (
        meta.width &&
        meta.height &&
        (meta.width !== spec.width || meta.height !== spec.height)
      ) {
        dimensionWarning = `Recommended ${spec.width}×${spec.height}px; uploaded ${meta.width}×${meta.height}px.`;
      }
    }

    const data =
      slotRaw === "mobile"
        ? { imageMobileUrl: url }
        : slotRaw === "tablet"
          ? { imageTabletUrl: url }
          : slotRaw === "desktop"
            ? { imageDesktopUrl: url }
            : { badgeImageUrl: url };

    const row = await db.homeHeroCampaign.update({
      where: { id: params.id },
      data,
    });

    return NextResponse.json({
      campaign: serializeHomeHeroCampaign(row),
      url,
      width: meta.width,
      height: meta.height,
      dimensionWarning,
    });
  } catch (err) {
    console.error("[admin/home-hero/:id/upload] failed:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
