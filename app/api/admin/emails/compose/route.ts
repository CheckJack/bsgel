import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAdminAction, extractRequestInfo } from "@/lib/admin-logger";
import {
  buildAdminComposedEmail,
  sanitizeAdminEmailHtml,
  sendAdminComposedEmail,
} from "@/lib/email/admin-compose";

const BATCH_DELAY_MS = 120;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    action?: "preview" | "send";
    subject?: string;
    bodyHtml?: string;
    mode?: "all" | "selected";
    userIds?: string[];
    previewName?: string | null;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const action = body.action === "send" ? "send" : "preview";
  const subject = (body.subject || "").trim();
  const bodyHtml = body.bodyHtml || "";
  const sanitized = sanitizeAdminEmailHtml(bodyHtml);

  if (!subject) {
    return NextResponse.json({ error: "Subject is required" }, { status: 400 });
  }
  if (!sanitized) {
    return NextResponse.json({ error: "Message body is required" }, { status: 400 });
  }

  if (action === "preview") {
    const built = buildAdminComposedEmail({
      subject,
      bodyHtml: sanitized,
      recipientName: body.previewName || "Maria Silva",
    });
    return NextResponse.json({
      subject: built.subject,
      html: built.html,
      text: built.text,
    });
  }

  const mode = body.mode === "all" ? "all" : "selected";
  let recipients: { id: string; email: string; name: string | null }[] = [];

  if (mode === "all") {
    recipients = await db.user.findMany({
      where: { isActive: true },
      select: { id: true, email: true, name: true },
      orderBy: { createdAt: "asc" },
    });
  } else {
    const ids = Array.isArray(body.userIds)
      ? Array.from(new Set(body.userIds.map(String).filter(Boolean)))
      : [];
    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Select at least one recipient" },
        { status: 400 }
      );
    }
    recipients = await db.user.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true, email: true, name: true },
    });
  }

  // Dedupe by email
  const seen = new Set<string>();
  const unique = recipients.filter((r) => {
    const key = r.email.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (unique.length === 0) {
    return NextResponse.json({ error: "No recipients found" }, { status: 400 });
  }

  let sent = 0;
  let failed = 0;
  const failures: string[] = [];

  for (let i = 0; i < unique.length; i++) {
    const r = unique[i];
    try {
      const ok = await sendAdminComposedEmail({
        to: r.email.trim(),
        subject,
        bodyHtml: sanitized,
        recipientName: r.name,
      });
      if (ok) sent++;
      else {
        failed++;
        failures.push(r.email);
      }
    } catch {
      failed++;
      failures.push(r.email);
    }
    if (i < unique.length - 1) await sleep(BATCH_DELAY_MS);
  }

  const { ipAddress, userAgent } = extractRequestInfo(req);
  await logAdminAction({
    userId: session.user.id,
    actionType: "BULK_OPERATION",
    resourceType: "Email",
    description: `Sent admin email "${subject}" to ${sent}/${unique.length} recipients (${mode})`,
    details: {
      subject,
      mode,
      total: unique.length,
      sent,
      failed,
      userIds: mode === "selected" ? unique.map((u) => u.id) : undefined,
    },
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    total: unique.length,
    sent,
    failed,
    failures: failures.slice(0, 25),
  });
}
