import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";
import {
  buildPersonWhereFromRules,
  extractMinOrders,
  parseSegmentRules,
} from "@/lib/crm/segment-query";
import { sendAdminComposedEmail } from "@/lib/email/admin-compose";

const BATCH_DELAY_MS = 120;
function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const campaigns = await db.crmCampaign.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      segment: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true, email: true } },
    },
  });
  return NextResponse.json({ campaigns });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const subject = String(body.subject || "").trim();
    const bodyHtml = String(body.bodyHtml || "");
    if (!name || !subject || !bodyHtml.trim()) {
      return NextResponse.json(
        { error: "name, subject and bodyHtml required" },
        { status: 400 }
      );
    }

    const action = body.action === "send" ? "send" : "draft";

    const campaign = await db.crmCampaign.create({
      data: {
        name,
        subject,
        bodyHtml,
        segmentId: body.segmentId || null,
        status: action === "send" ? "SENDING" : "DRAFT",
        createdById: session?.user?.id || null,
      },
    });

    if (action !== "send") {
      return NextResponse.json(campaign, { status: 201 });
    }

    // Resolve recipients from segment rules (marketing consent required)
    let rules = parseSegmentRules(body.rules);
    if (body.segmentId) {
      const seg = await db.crmSegment.findUnique({
        where: { id: body.segmentId },
      });
      if (seg) rules = parseSegmentRules(seg.rules);
    }
    const where = buildPersonWhereFromRules(rules);
    const minOrders = extractMinOrders(rules);

    let people = await db.crmPerson.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        user: { select: { marketingConsent: true, email: true, name: true } },
      },
      take: 2000,
    });

    if (minOrders && minOrders > 1) {
      // leave as-is for send; exact min already narrowed by some orders
    }

    const recipients = people.filter(
      (p) =>
        (p.email || p.user?.email) &&
        p.user?.marketingConsent === true
    );

    let sentCount = 0;
    let failedCount = 0;
    const skippedCount = people.length - recipients.length;

    for (const person of recipients) {
      const to = (person.email || person.user?.email || "").trim();
      if (!to) {
        failedCount += 1;
        continue;
      }
      try {
        const ok = await sendAdminComposedEmail({
          to,
          subject,
          bodyHtml,
          recipientName: person.fullName || person.user?.name,
        });
        if (ok) sentCount += 1;
        else failedCount += 1;
      } catch {
        failedCount += 1;
      }
      await sleep(BATCH_DELAY_MS);
    }

    const updated = await db.crmCampaign.update({
      where: { id: campaign.id },
      data: {
        status: failedCount > 0 && sentCount === 0 ? "FAILED" : "SENT",
        sentAt: new Date(),
        sentCount,
        skippedCount,
        failedCount,
      },
      include: {
        segment: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(updated, { status: 201 });
  } catch (e) {
    console.error("crm campaigns POST", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
