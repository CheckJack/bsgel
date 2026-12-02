import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir, unlink } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  CONTENT_MEDIA_MAX_BYTES,
  CONTENT_MEDIA_MAX_MB,
  contentPostInclude,
  serializeContentPost,
} from "@/lib/admin-content";
import { extractMediaMetadata } from "@/lib/admin-content/media-meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "content");

async function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }
}

function kindFromMime(mime: string): "IMAGE" | "VIDEO" | null {
  if (mime.startsWith("image/")) return "IMAGE";
  if (mime.startsWith("video/")) return "VIDEO";
  return null;
}

type Ctx = { params: { id: string } };

export async function POST(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const post = await db.contentPost.findUnique({ where: { id: params.id } });
    if (!post) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (post.status === "PUBLISHED") {
      return NextResponse.json(
        { error: "Cannot add media to a published post" },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file || !(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }
    if (file.size > CONTENT_MEDIA_MAX_BYTES) {
      return NextResponse.json(
        { error: `File too large (max ${CONTENT_MEDIA_MAX_MB}MB)` },
        { status: 400 }
      );
    }

    const mimeType = file.type || "application/octet-stream";
    const kind = kindFromMime(mimeType);
    if (!kind) {
      return NextResponse.json(
        { error: "Only images and videos are allowed" },
        { status: 400 }
      );
    }

    await ensureUploadDir();
    const timestamp = Date.now();
    const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const filename = `${params.id}_${timestamp}_${sanitized}`;
    const absPath = join(UPLOAD_DIR, filename);
    await writeFile(absPath, Buffer.from(await file.arrayBuffer()));
    const url = `/uploads/content/${filename}`;

    const meta = await extractMediaMetadata(absPath, kind);

    const maxSort = await db.contentPostMedia.aggregate({
      where: { postId: params.id },
      _max: { sortOrder: true },
    });

    await db.contentPostMedia.create({
      data: {
        postId: params.id,
        url,
        fileName: file.name,
        mimeType,
        kind,
        size: file.size,
        width: meta.width,
        height: meta.height,
        durationMs: meta.durationMs,
        sortOrder: (maxSort._max.sortOrder ?? -1) + 1,
      },
    });

    const updated = await db.contentPost.findUnique({
      where: { id: params.id },
      include: contentPostInclude,
    });

    return NextResponse.json(
      { post: updated ? serializeContentPost(updated) : null },
      { status: 201 }
    );
  } catch (e) {
    console.error("[admin/content media POST]", e);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const mediaId = new URL(req.url).searchParams.get("mediaId");
  if (!mediaId) {
    return NextResponse.json({ error: "mediaId required" }, { status: 400 });
  }

  const media = await db.contentPostMedia.findFirst({
    where: { id: mediaId, postId: params.id },
  });
  if (!media) {
    return NextResponse.json({ error: "Media not found" }, { status: 404 });
  }

  if (media.url.startsWith("/uploads/content/")) {
    const filename = media.url.replace("/uploads/content/", "");
    await unlink(join(UPLOAD_DIR, filename)).catch(() => undefined);
  }

  await db.contentPostMedia.delete({ where: { id: media.id } });

  const updated = await db.contentPost.findUnique({
    where: { id: params.id },
    include: contentPostInclude,
  });

  return NextResponse.json({
    post: updated ? serializeContentPost(updated) : null,
  });
}
