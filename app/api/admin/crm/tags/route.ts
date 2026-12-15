import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, isCrmTagGroup } from "@/lib/crm";

export async function GET(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const group = req.nextUrl.searchParams.get("group");
  const tags = await db.crmTag.findMany({
    where: group && isCrmTagGroup(group) ? { group } : undefined,
    include: {
      _count: { select: { people: true, contacts: true, companies: true } },
    },
    orderBy: [{ group: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ tags });
}

export async function POST(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "name required" }, { status: 400 });
    }

    const tag = await db.crmTag.create({
      data: {
        name,
        color: body.color ? String(body.color) : "#857D71",
        group: isCrmTagGroup(body.group) ? body.group : "COMMERCIAL",
      },
    });
    return NextResponse.json(tag, { status: 201 });
  } catch (e: any) {
    if (e?.code === "P2002") {
      return NextResponse.json({ error: "Tag already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
