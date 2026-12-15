import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin, CRM_LEAD_STAGES } from "@/lib/crm";

/** Kanban columns for commercial lead stages (CrmPerson). */
export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const people = await db.crmPerson.findMany({
    where: {
      OR: [
        { commercialStatus: { in: ["POTENTIAL", "NURTURING"] } },
        { leadStage: { in: [...CRM_LEAD_STAGES] } },
      ],
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      city: true,
      district: true,
      clientType: true,
      commercialStatus: true,
      leadStage: true,
      companyName: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 500,
  });

  const columns: Record<string, typeof people> = {};
  for (const stage of CRM_LEAD_STAGES) {
    columns[stage] = [];
  }
  const unstaged: typeof people = [];

  for (const p of people) {
    if (p.leadStage && columns[p.leadStage]) {
      columns[p.leadStage].push(p);
    } else if (
      p.commercialStatus === "POTENTIAL" ||
      p.commercialStatus === "NURTURING"
    ) {
      columns.NEW_LEAD.push(p);
    } else {
      unstaged.push(p);
    }
  }

  return NextResponse.json({ columns, stages: CRM_LEAD_STAGES, unstaged });
}
