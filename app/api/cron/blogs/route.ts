import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { db } from "@/lib/db";
import { CRON_SECRET } from "@/lib/email/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorizeCron(req: Request): boolean {
  if (!CRON_SECRET) return false;

  const expected = CRON_SECRET;
  const auth = req.headers.get("authorization") || "";
  const bearer =
    auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const headerSecret = (req.headers.get("x-cron-secret") || "").trim();
  const provided = bearer || headerSecret;
  if (!provided || provided.length !== expected.length) return false;

  try {
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/**
 * Publish Bio News posts whose scheduledFor has passed.
 * Safe / additive — only touches DRAFT rows with a due schedule.
 */
export async function POST(req: Request) {
  if (!authorizeCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  let published = 0;

  try {
    const due = await db.blog.findMany({
      where: {
        status: "DRAFT",
        scheduledFor: { lte: now },
      },
      select: { id: true, scheduledFor: true },
      take: 50,
    });

    for (const blog of due) {
      try {
        await db.blog.update({
          where: { id: blog.id },
          data: {
            status: "PUBLISHED",
            publishedAt: blog.scheduledFor || now,
            scheduledFor: null,
          },
        });
        published += 1;
      } catch (err) {
        console.error("[cron/blogs] publish failed:", blog.id, err);
      }
    }

    return NextResponse.json({
      ok: true,
      checked: due.length,
      published,
      at: now.toISOString(),
    });
  } catch (error) {
    console.error("[cron/blogs] failed:", error);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return POST(req);
}
