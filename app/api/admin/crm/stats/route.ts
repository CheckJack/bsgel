import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CRM_DEAL_STAGES, CRM_LEAD_STATUSES, requireCrmAdmin } from "@/lib/crm";

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const [
    companies,
    contacts,
    leads,
    deals,
    activities,
    segments,
    openPipeline,
    wonValue,
  ] = await Promise.all([
    db.crmCompany.count(),
    db.crmContact.count(),
    db.crmLead.count(),
    db.crmDeal.count(),
    db.crmActivity.count(),
    db.crmSegment.count(),
    db.crmDeal.aggregate({
      where: { stage: { notIn: ["WON", "LOST"] } },
      _sum: { value: true },
      _count: true,
    }),
    db.crmDeal.aggregate({
      where: { stage: "WON" },
      _sum: { value: true },
      _count: true,
    }),
  ]);

  const [leadsByStatus, dealsByStage] = await Promise.all([
    Promise.all(
      CRM_LEAD_STATUSES.map(async (status) => ({
        status,
        count: await db.crmLead.count({ where: { status } }),
      }))
    ),
    Promise.all(
      CRM_DEAL_STAGES.map(async (stage) => ({
        stage,
        count: await db.crmDeal.count({ where: { stage } }),
        value: (
          await db.crmDeal.aggregate({
            where: { stage },
            _sum: { value: true },
          })
        )._sum.value,
      }))
    ),
  ]);

  const recentActivities = await db.crmActivity.findMany({
    orderBy: { createdAt: "desc" },
    take: 12,
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      company: { select: { id: true, name: true } },
      contact: { select: { id: true, firstName: true, lastName: true } },
      deal: { select: { id: true, title: true } },
      lead: { select: { id: true, title: true } },
    },
  });

  return NextResponse.json({
    counts: {
      companies,
      contacts,
      leads,
      deals,
      activities,
      segments,
    },
    pipeline: {
      openCount: openPipeline._count,
      openValue: openPipeline._sum.value || 0,
      wonCount: wonValue._count,
      wonValue: wonValue._sum.value || 0,
    },
    leadsByStatus,
    dealsByStage,
    recentActivities,
  });
}
