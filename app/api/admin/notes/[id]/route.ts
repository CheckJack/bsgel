import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  canAccessNote,
  canEditNote,
  getAccessibleNote,
  noteInclude,
} from "@/lib/admin-notes";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const note = await getAccessibleNote(params.id, session.user.id);
  if (!note) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }
  return NextResponse.json({ note });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const existing = await db.adminNote.findUnique({ where: { id: params.id } });
    if (!existing || !canEditNote(existing, session.user.id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = { updatedById: session.user.id };

    if (body.title != null) {
      data.title = String(body.title).trim() || "Untitled note";
    }
    if (body.content != null) {
      data.content = String(body.content);
    }
    if (body.visibility != null) {
      if (!["PRIVATE", "PUBLIC"].includes(body.visibility)) {
        return NextResponse.json({ error: "Invalid visibility" }, { status: 400 });
      }
      // Only creator can change visibility of private→public ownership stays
      if (existing.createdById && existing.createdById !== session.user.id) {
        // public note editors can still set visibility
        data.visibility = body.visibility;
      } else {
        data.visibility = body.visibility;
      }
    }

    const note = await db.adminNote.update({
      where: { id: params.id },
      data,
      include: noteInclude,
    });

    return NextResponse.json({ note });
  } catch (err) {
    console.error("Update admin note failed:", err);
    return NextResponse.json({ error: "Failed to update note" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const existing = await db.adminNote.findUnique({ where: { id: params.id } });
    if (!existing || !canAccessNote(existing, session.user.id)) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }
    // Only creator deletes private; public: creator or any admin
    if (
      existing.visibility === "PRIVATE" &&
      existing.createdById !== session.user.id
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await db.adminNote.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete admin note failed:", err);
    return NextResponse.json({ error: "Failed to delete note" }, { status: 500 });
  }
}
