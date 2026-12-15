import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  requireCrmAdmin,
  runCrmRecoverySweep,
  runCrmAutomationsForPerson,
} from "@/lib/crm";

export async function GET() {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const settings =
    (await db.crmAutomationSettings.findUnique({ where: { id: "default" } })) ||
    (await db.crmAutomationSettings.create({ data: { id: "default" } }));

  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (body.vipMinOrders !== undefined)
    data.vipMinOrders = Math.max(1, Number(body.vipMinOrders) || 5);
  if (body.vipMinTotalSpent !== undefined)
    data.vipMinTotalSpent = Math.max(0, Number(body.vipMinTotalSpent) || 0);
  if (body.inactiveAfterDays !== undefined)
    data.inactiveAfterDays = Math.max(30, Number(body.inactiveAfterDays) || 180);
  if (body.recoveryFollowUpDays !== undefined)
    data.recoveryFollowUpDays = Math.max(
      1,
      Number(body.recoveryFollowUpDays) || 7
    );
  if (body.categoryTagRules !== undefined)
    data.categoryTagRules = body.categoryTagRules || {};

  const settings = await db.crmAutomationSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...data },
    update: data,
  });

  return NextResponse.json({ settings });
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireCrmAdmin();
  if (error) return error;

  const body = await req.json().catch(() => ({}));
  const action = body.action || "recoverySweep";

  if (action === "recoverySweep") {
    const result = await runCrmRecoverySweep();
    return NextResponse.json({ ok: true, result });
  }

  if (action === "runPerson" && body.personId) {
    await runCrmAutomationsForPerson(body.personId, {
      actorId: session?.user?.id,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
