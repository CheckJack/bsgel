import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { requireCrmAdmin, writeCrmAudit } from "@/lib/crm";

const UPLOAD_DIR = join(process.cwd(), "public", "uploads", "crm");

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { error } = await requireCrmAdmin();
  if (error) return error;
  const { id: personId } = await ctx.params;
  const attachments = await db.crmPersonAttachment.findMany({
    where: { personId },
    orderBy: { createdAt: "desc" },
    include: {
      uploadedBy: { select: { id: true, name: true, email: true } },
    },
  });
  return NextResponse.json({ attachments });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;
  const { id: personId } = await ctx.params;

  const person = await db.crmPerson.findUnique({ where: { id: personId } });
  if (!person) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    await mkdir(UPLOAD_DIR, { recursive: true });
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "file required" }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Max 15MB" }, { status: 400 });
    }

    const ext = (file.name.split(".").pop() || "bin").toLowerCase().slice(0, 8);
    const filename = `${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
    await writeFile(join(UPLOAD_DIR, filename), Buffer.from(await file.arrayBuffer()));
    const url = `/uploads/crm/${filename}`;

    const attachment = await db.crmPersonAttachment.create({
      data: {
        personId,
        fileName: file.name.slice(0, 200),
        url,
        mimeType: file.type || null,
        sizeBytes: file.size,
        uploadedById: session?.user?.id || null,
      },
    });

    await writeCrmAudit({
      personId,
      actorId: session?.user?.id,
      action: "UPLOAD_ATTACHMENT",
      entityType: "CrmPersonAttachment",
      entityId: attachment.id,
      summary: `Anexo: ${attachment.fileName}`,
    });

    return NextResponse.json(attachment, { status: 201 });
  } catch (e) {
    console.error("crm attachment", e);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
