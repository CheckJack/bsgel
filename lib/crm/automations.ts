import { db } from "@/lib/db";
import { getPersonCommerceStats } from "@/lib/crm/person";
import { writeCrmAudit } from "@/lib/crm/audit";

async function getSettings() {
  return (
    (await db.crmAutomationSettings.findUnique({ where: { id: "default" } })) ||
    (await db.crmAutomationSettings.create({
      data: { id: "default" },
    }))
  );
}

/**
 * Apply VIP / inactive rules and optional category→tag mapping after an order.
 * Soft-fail friendly — callers should catch.
 */
export async function runCrmAutomationsForPerson(
  personId: string,
  opts?: { orderId?: string; actorId?: string | null }
) {
  const person = await db.crmPerson.findUnique({
    where: { id: personId },
    include: { tags: true },
  });
  if (!person) return null;

  const settings = await getSettings();
  const stats = await getPersonCommerceStats(person.userId);

  // VIP promotion
  if (
    person.commercialStatus !== "LOST" &&
    person.commercialStatus !== "VIP" &&
    (stats.orderCount >= settings.vipMinOrders ||
      stats.totalSpent >= Number(settings.vipMinTotalSpent))
  ) {
    const before = person.commercialStatus;
    await db.crmPerson.update({
      where: { id: personId },
      data: { commercialStatus: "VIP" },
    });
    await db.crmPersonEvent.create({
      data: {
        personId,
        type: "STATUS_CHANGED",
        title: "VIP automático",
        body: `Promovida a VIP (${stats.orderCount} encomendas, ${stats.totalSpent.toFixed(0)} €).`,
      },
    });
    await writeCrmAudit({
      personId,
      actorId: opts?.actorId,
      action: "AUTO_VIP",
      entityType: "CrmPerson",
      entityId: personId,
      summary: `Status ${before} → VIP`,
      before: { commercialStatus: before },
      after: { commercialStatus: "VIP" },
    });

    // Ensure VIP tag exists and is linked
    const vipTag = await db.crmTag.upsert({
      where: { name: "Cliente VIP" },
      create: { name: "Cliente VIP", group: "COMMERCIAL", color: "#8B5A6B" },
      update: {},
    });
    await db.crmTagOnPerson.upsert({
      where: { personId_tagId: { personId, tagId: vipTag.id } },
      create: { personId, tagId: vipTag.id },
      update: {},
    });
  }

  // Category → tag rules from latest order
  if (opts?.orderId && person.userId) {
    const rules =
      settings.categoryTagRules &&
      typeof settings.categoryTagRules === "object" &&
      !Array.isArray(settings.categoryTagRules)
        ? (settings.categoryTagRules as Record<string, string>)
        : {};

    if (Object.keys(rules).length > 0) {
      const order = await db.order.findUnique({
        where: { id: opts.orderId },
        select: {
          items: {
            select: {
              product: {
                select: { category: { select: { slug: true } } },
              },
            },
          },
        },
      });
      const slugs = new Set(
        (order?.items || [])
          .map((i) => i.product.category?.slug)
          .filter(Boolean) as string[]
      );
      for (const slug of Array.from(slugs)) {
        const tagName = rules[slug];
        if (!tagName) continue;
        const tag = await db.crmTag.upsert({
          where: { name: tagName },
          create: { name: tagName, group: "INTEREST", color: "#6B7B5A" },
          update: {},
        });
        await db.crmTagOnPerson.upsert({
          where: { personId_tagId: { personId, tagId: tag.id } },
          create: { personId, tagId: tag.id },
          update: {},
        });
      }
    }
  }

  return true;
}

/** Create recovery follow-ups for inactive people lacking an open recovery task. */
export async function runCrmRecoverySweep() {
  const settings = await getSettings();
  const inactive = await db.crmPerson.findMany({
    where: { commercialStatus: "INACTIVE" },
    select: { id: true, fullName: true },
    take: 100,
  });

  let created = 0;
  const due = new Date();
  due.setDate(due.getDate() + settings.recoveryFollowUpDays);

  for (const p of inactive) {
    const existing = await db.crmFollowUp.findFirst({
      where: {
        personId: p.id,
        type: "RECOVER_CLIENT",
        status: { in: ["TODO", "IN_PROGRESS", "POSTPONED", "AWAITING_REPLY"] },
      },
    });
    if (existing) continue;

    await db.crmFollowUp.create({
      data: {
        personId: p.id,
        type: "RECOVER_CLIENT",
        scheduledAt: due,
        description: `Recuperar cliente inativa: ${p.fullName}`,
        priority: "NORMAL",
        status: "TODO",
      },
    });
    created += 1;
  }

  return { scanned: inactive.length, created };
}
