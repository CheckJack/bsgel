import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isCrmSegmentEntity, requireCrmAdmin } from "@/lib/crm";

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const segments = await db.crmSegment.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });

  return NextResponse.json({ segments });
}

export async function POST(req: Request) {
  const { session, error } = await requireCrmAdmin();
  if (error || !session) return error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    if (!isCrmSegmentEntity(body.entityType)) {
      return NextResponse.json({ error: "Invalid entity type" }, { status: 400 });
    }

    const segment = await db.crmSegment.create({
      data: {
        name,
        description: body.description?.trim() || null,
        entityType: body.entityType,
        rules: body.rules ?? [],
        createdById: session.user.id,
      },
    });

    return NextResponse.json(segment, { status: 201 });
  } catch (err) {
    console.error("CRM create segment:", err);
    return NextResponse.json({ error: "Failed to create segment" }, { status: 500 });
  }
}
