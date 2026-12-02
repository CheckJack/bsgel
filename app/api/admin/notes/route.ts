import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { noteInclude } from "@/lib/admin-notes";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const visibility = searchParams.get("visibility") || "all";

  const where: any = {
    OR: [
      { visibility: "PUBLIC" },
      { visibility: "PRIVATE", createdById: session.user.id },
    ],
  };

  if (visibility === "PRIVATE") {
    where.OR = [{ visibility: "PRIVATE", createdById: session.user.id }];
  } else if (visibility === "PUBLIC") {
    where.OR = [{ visibility: "PUBLIC" }];
  }

  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { content: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  const notes = await db.adminNote.findMany({
    where,
    include: {
      ...noteInclude,
      _count: { select: { attachments: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
  });

  return NextResponse.json({ notes });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json().catch(() => ({}));
    const title = String(body.title || "").trim() || "Untitled note";
    const visibility =
      body.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE";
    const content = body.content != null ? String(body.content) : "";

    const note = await db.adminNote.create({
      data: {
        title,
        content,
        visibility,
        createdById: session.user.id,
        updatedById: session.user.id,
      },
      include: noteInclude,
    });

    return NextResponse.json({ note }, { status: 201 });
  } catch (err) {
    console.error("Create admin note failed:", err);
    return NextResponse.json({ error: "Failed to create note" }, { status: 500 });
  }
}
