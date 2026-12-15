import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";

/** Follow-ups in a date range for calendar view. */
export async function GET(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  if (!from || !to) {
    return NextResponse.json({ error: "from and to required" }, { status: 400 });
  }

  const followUps = await db.crmFollowUp.findMany({
    where: {
      scheduledAt: {
        gte: new Date(from),
        lte: new Date(to),
      },
    },
    include: {
      person: {
        select: { id: true, fullName: true, email: true, city: true },
      },
      assignee: { select: { id: true, name: true } },
    },
    orderBy: { scheduledAt: "asc" },
    take: 500,
  });

  return NextResponse.json({ followUps });
}
