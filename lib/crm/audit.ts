import { db } from "@/lib/db";

export async function writeCrmAudit(opts: {
  personId?: string | null;
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  before?: unknown;
  after?: unknown;
}) {
  try {
    await db.crmAuditLog.create({
      data: {
        personId: opts.personId || null,
        actorId: opts.actorId || null,
        action: opts.action,
        entityType: opts.entityType,
        entityId: opts.entityId || null,
        summary: opts.summary.slice(0, 500),
        before: opts.before === undefined ? undefined : (opts.before as any),
        after: opts.after === undefined ? undefined : (opts.after as any),
      },
    });
  } catch (err) {
    console.error("[crm] audit log failed:", err);
  }
}
