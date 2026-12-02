import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  contentPostInclude,
  isContentStatus,
  normalizePlatformsInput,
  publishDueContentPosts,
  serializeContentPost,
  validateAdminUserId,
} from "@/lib/admin-content";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  await publishDueContentPosts();

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") || "ALL";
  const q = searchParams.get("q")?.trim() || "";
  const limit = Math.min(Number(searchParams.get("limit") || 100) || 100, 500);
  const plannedFrom = searchParams.get("plannedFrom");
  const plannedTo = searchParams.get("plannedTo");

  const where: Record<string, unknown> = {};

  if (status === "REVIEW") {
    where.status = { in: ["AWAITING_REVIEW", "CHANGES_REQUESTED"] };
  } else if (status === "SCHEDULED") {
    where.status = { in: ["APPROVED", "SCHEDULED"] };
  } else if (status === "MINE") {
    where.OR = [
      { createdById: session.user.id },
      { assigneeId: session.user.id },
      { reviewerId: session.user.id },
    ];
  } else if (status !== "ALL" && isContentStatus(status)) {
    where.status = status;
  }

  if (plannedFrom || plannedTo) {
    const range: Record<string, Date> = {};
    if (plannedFrom) {
      const d = new Date(plannedFrom);
      if (!Number.isNaN(d.getTime())) range.gte = d;
    }
    if (plannedTo) {
      const d = new Date(plannedTo);
      if (!Number.isNaN(d.getTime())) range.lte = d;
    }
    if (Object.keys(range).length) {
      where.plannedAt = range;
    }
  }

  if (q) {
    where.AND = [
      {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { caption: { contains: q, mode: "insensitive" } },
          { internalNotes: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  const [posts, admins, counts] = await Promise.all([
    db.contentPost.findMany({
      where,
      include: contentPostInclude,
      orderBy: [{ plannedAt: "asc" }, { updatedAt: "desc" }],
      take: limit,
    }),
    db.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    Promise.all([
      db.contentPost.count({ where: { status: "DRAFT" } }),
      db.contentPost.count({
        where: { status: { in: ["AWAITING_REVIEW", "CHANGES_REQUESTED"] } },
      }),
      db.contentPost.count({
        where: { status: { in: ["APPROVED", "SCHEDULED"] } },
      }),
      db.contentPost.count({ where: { status: "PUBLISHED" } }),
      db.contentPost.count({
        where: {
          status: "AWAITING_REVIEW",
          reviewerId: session.user.id,
        },
      }),
    ]),
  ]);

  return NextResponse.json({
    posts: posts.map(serializeContentPost),
    admins,
    counts: {
      draft: counts[0],
      review: counts[1],
      scheduled: counts[2],
      published: counts[3],
      awaitingMe: counts[4],
    },
  });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json();
    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const assigneeId = await validateAdminUserId(body.assigneeId);
    const reviewerId = await validateAdminUserId(body.reviewerId);
    const platforms = normalizePlatformsInput(body.platforms);
    const plannedAt = body.plannedAt ? new Date(body.plannedAt) : null;
    if (plannedAt && Number.isNaN(plannedAt.getTime())) {
      return NextResponse.json({ error: "Invalid planned date" }, { status: 400 });
    }

    const post = await db.contentPost.create({
      data: {
        title,
        caption: typeof body.caption === "string" ? body.caption : null,
        internalNotes:
          typeof body.internalNotes === "string" ? body.internalNotes : null,
        status: "DRAFT",
        plannedAt,
        createdById: session.user.id,
        assigneeId,
        reviewerId,
        platforms:
          platforms.length > 0
            ? {
                create: platforms.map((p) => ({
                  platform: p.platform,
                  format: p.format ?? null,
                  headline: p.headline ?? null,
                  caption: p.caption ?? null,
                  enabled: p.enabled ?? true,
                })),
              }
            : undefined,
      },
      include: contentPostInclude,
    });

    return NextResponse.json(
      { post: serializeContentPost(post) },
      { status: 201 }
    );
  } catch (e) {
    console.error("[admin/content POST]", e);
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 });
  }
}
