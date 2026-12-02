import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { canEditNote, noteInclude } from "@/lib/admin-notes";
import {
  ADMIN_RESOURCE_MAX_BYTES,
  ADMIN_RESOURCE_MAX_MB,
  isMediaMime,
  type AdminResourceType,
} from "@/lib/admin-resources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "admin-notes");

async function ensureUploadDir() {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const note = await db.adminNote.findUnique({ where: { id: params.id } });
    if (!note || !canEditNote(note, session.user.id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const type = String(formData.get("type") || "").toUpperCase() as AdminResourceType;
    const name = String(formData.get("name") || "").trim();
    const linkUrl = String(formData.get("url") || "").trim();
    const file = formData.get("file") as File | null;

    if (!["LINK", "FILE", "MEDIA"].includes(type)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    let url = "";
    let mimeType: string | null = null;
    let size: number | null = null;
    let finalName = name;

    if (type === "LINK") {
      if (!linkUrl) {
        return NextResponse.json({ error: "URL is required" }, { status: 400 });
      }
      try {
        const parsed = new URL(linkUrl);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("bad");
      } catch {
        return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
      }
      url = linkUrl;
      finalName = finalName || linkUrl;
    } else {
      if (!file || !(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: "File is required" }, { status: 400 });
      }
      if (file.size > ADMIN_RESOURCE_MAX_BYTES) {
        return NextResponse.json(
          { error: `File too large (max ${ADMIN_RESOURCE_MAX_MB}MB)` },
          { status: 400 }
        );
      }
      mimeType = file.type || "application/octet-stream";
      if (type === "MEDIA" && !isMediaMime(mimeType)) {
        return NextResponse.json(
          { error: "Media must be image, video, or audio" },
          { status: 400 }
        );
      }
      if (type === "FILE" && isMediaMime(mimeType)) {
        return NextResponse.json(
          { error: "Use Media type for images/video/audio" },
          { status: 400 }
        );
      }
      await ensureUploadDir();
      const timestamp = Date.now();
      const sanitized = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
      const filename = `${timestamp}_${sanitized}`;
      await writeFile(join(UPLOAD_DIR, filename), Buffer.from(await file.arrayBuffer()));
      url = `/uploads/admin-notes/${filename}`;
      size = file.size;
      finalName = finalName || file.name;
    }

    const attachment = await db.adminNoteAttachment.create({
      data: {
        noteId: params.id,
        name: finalName,
        type,
        url,
        mimeType,
        size,
      },
    });

    await db.adminNote.update({
      where: { id: params.id },
      data: { updatedById: session.user.id },
    });

    const updated = await db.adminNote.findUnique({
      where: { id: params.id },
      include: noteInclude,
    });

    return NextResponse.json({ attachment, note: updated }, { status: 201 });
  } catch (err) {
    console.error("Add note attachment failed:", err);
    return NextResponse.json({ error: "Failed to add attachment" }, { status: 500 });
  }
}
