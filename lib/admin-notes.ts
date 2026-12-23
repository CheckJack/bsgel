import "server-only";

import { db } from "@/lib/db";
import { canAccessNote } from "@/lib/admin-notes-shared";

export * from "@/lib/admin-notes-shared";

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
