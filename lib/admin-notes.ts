import { db } from "@/lib/db";

export type AdminNoteVisibility = "PRIVATE" | "PUBLIC";

export const ADMIN_NOTE_FLOAT_KEY = "admin-note-float-v2";

export type AdminNoteFloatState = {
  /** list = notes index; note = full suspended editor */
  mode: "list" | "note";
  /** Present when mode is "note" */
  noteId?: string;
  x: number;
  y: number;
  size: "sm" | "md" | "lg";
  /** Collapsed to a bottom dock chip; click restores the panel. */
  minimized?: boolean;
  /** Cached title for the dock chip while minimized / loading. */
  title?: string;
};

export function canAccessNote(
  note: { visibility: string; createdById: string | null },
  userId: string
) {
  if (note.visibility === "PUBLIC") return true;
  return note.createdById === userId;
}

export function canEditNote(
  note: { visibility: string; createdById: string | null },
  userId: string
) {
  if (note.visibility === "PUBLIC") return true;
  return note.createdById === userId;
}

export async function getAccessibleNote(noteId: string, userId: string) {
  const note = await db.adminNote.findUnique({
    where: { id: noteId },
    include: {
      attachments: { orderBy: { createdAt: "desc" } },
      createdBy: { select: { id: true, name: true, email: true } },
      updatedBy: { select: { id: true, name: true, email: true } },
    },
  });
  if (!note || !canAccessNote(note, userId)) return null;
  return note;
}

export const noteInclude = {
  attachments: { orderBy: { createdAt: "desc" as const } },
  createdBy: { select: { id: true, name: true, email: true } },
  updatedBy: { select: { id: true, name: true, email: true } },
};
