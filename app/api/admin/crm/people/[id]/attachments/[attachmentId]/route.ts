import { NextRequest, NextResponse } from "next/server";
import { unlink } from "fs/promises";
import { join } from "path";
import { db } from "@/lib/db";
import { requireCrmAdmin, writeCrmAudit } from "@/lib/crm";

type Ctx = { params: Promise<{ id: string; attachmentId: string }> };

export async function DELETE(_req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;
  const { id: personId, attachmentId } = await ctx.params;

  const attachment = await db.crmPersonAttachment.findFirst({
    where: { id: attachmentId, personId },
  });
  if (!attachment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (attachment.url.startsWith("/uploads/crm/")) {
    const filename = attachment.url.replace("/uploads/crm/", "");
    try {
      await unlink(join(process.cwd(), "public", "uploads", "crm", filename));
    } catch {
      // ignore missing file
    }
  }

  await db.crmPersonAttachment.delete({ where: { id: attachmentId } });
  await writeCrmAudit({
    personId,
    actorId: session?.user?.id,
    action: "DELETE_ATTACHMENT",
    entityType: "CrmPersonAttachment",
    entityId: attachmentId,
    summary: `Anexo removido: ${attachment.fileName}`,
  });

  return NextResponse.json({ ok: true });
}
