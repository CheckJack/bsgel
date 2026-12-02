import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { canEditNote } from "@/lib/admin-notes";

export const dynamic = "force-dynamic";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "admin-notes");

async function removeLocal(url: string) {
  if (!url.startsWith("/uploads/admin-notes/")) return;
  const filename = url.replace("/uploads/admin-notes/", "");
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

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string; attachmentId: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const note = await db.adminNote.findUnique({ where: { id: params.id } });
    if (!note || !canEditNote(note, session.user.id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const attachment = await db.adminNoteAttachment.findFirst({
      where: { id: params.attachmentId, noteId: params.id },
    });
    if (!attachment) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }

    await db.adminNoteAttachment.delete({ where: { id: attachment.id } });
    await removeLocal(attachment.url);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete note attachment failed:", err);
    return NextResponse.json({ error: "Failed to delete attachment" }, { status: 500 });
  }
}

/** Push attachment into Admin Resources library */
export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; attachmentId: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "");
    if (action !== "to-resource") {
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }

    const note = await db.adminNote.findUnique({ where: { id: params.id } });
    if (!note || !canEditNote(note, session.user.id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const attachment = await db.adminNoteAttachment.findFirst({
      where: { id: params.attachmentId, noteId: params.id },
    });
    if (!attachment) {
      return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
    }

    const resource = await db.adminResource.create({
      data: {
        name: attachment.name,
        description: `From note: ${note.title}`,
        type: attachment.type,
        url: attachment.url,
        mimeType: attachment.mimeType,
        size: attachment.size,
        createdById: session.user.id,
      },
    });

    return NextResponse.json({ resource }, { status: 201 });
  } catch (err) {
    console.error("Push attachment to resources failed:", err);
    return NextResponse.json({ error: "Failed to create resource" }, { status: 500 });
  }
}
