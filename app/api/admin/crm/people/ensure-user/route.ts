import { NextRequest, NextResponse } from "next/server";
import { requireCrmAdmin, ensureCrmPersonForUser, crmPersonInclude } from "@/lib/crm";
import { db } from "@/lib/db";

/** Create or refresh CrmPerson from a shop User id (admin “Open in CRM”). */
export async function POST(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const userId = String(body.userId || "").trim();
    if (!userId) {
      return NextResponse.json({ error: "userId required" }, { status: 400 });
    }

    const person = await ensureCrmPersonForUser(userId);
    if (!person) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const full = await db.crmPerson.findUnique({
      where: { id: person.id },
      include: crmPersonInclude,
    });
    return NextResponse.json(full);
  } catch (e) {
    console.error("ensure-user", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
