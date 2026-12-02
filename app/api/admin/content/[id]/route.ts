import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  contentPostInclude,
  normalizePlatformsInput,
  publishDueContentPosts,
  resolveStatusAfterApprove,
  serializeContentPost,
  validateAdminUserId,
  type ContentPostStatusValue,
} from "@/lib/admin-content";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  await publishDueContentPosts();

  const post = await db.contentPost.findUnique({
    where: { id: params.id },
    include: contentPostInclude,
  });
  if (!post) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const admins = await db.user.findMany({
    where: { role: "ADMIN", isActive: true },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    post: serializeContentPost(post),
    admins,
  });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const existing = await db.contentPost.findUnique({
      where: { id: params.id },
      include: { platforms: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();
    const data: Record<string, unknown> = {};

    if (typeof body.title === "string") {
      const title = body.title.trim();
      if (!title) {
        return NextResponse.json({ error: "Title is required" }, { status: 400 });
      }
      data.title = title;
    }
    if (typeof body.caption === "string" || body.caption === null) {
      data.caption = body.caption;
    }
    if (typeof body.internalNotes === "string" || body.internalNotes === null) {
      data.internalNotes = body.internalNotes;
    }
    if (body.plannedAt === null) {
      data.plannedAt = null;
    } else if (typeof body.plannedAt === "string") {
      const d = new Date(body.plannedAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid planned date" }, { status: 400 });
      }
      data.plannedAt = d;
    }
    if ("assigneeId" in body) {
      data.assigneeId = await validateAdminUserId(body.assigneeId);
    }
    if ("reviewerId" in body) {
      data.reviewerId = await validateAdminUserId(body.reviewerId);
    }

    // Status transitions via explicit action
    const action = typeof body.action === "string" ? body.action : null;
    const comment =
      typeof body.comment === "string" ? body.comment.trim() : null;

    let reviewCreate:
      | { action: "SUBMIT" | "APPROVE" | "REQUEST_CHANGES" | "REOPEN" | "SCHEDULE" | "PUBLISH"; comment: string | null; actorId: string }
      | undefined;

    if (action === "submit") {
      if (
        !["DRAFT", "CHANGES_REQUESTED"].includes(
          existing.status as ContentPostStatusValue
        )
      ) {
        return NextResponse.json(
          { error: "Only drafts or changes-requested can be submitted" },
          { status: 400 }
        );
      }
      data.status = "AWAITING_REVIEW";
      reviewCreate = {
        action: "SUBMIT",
        comment,
        actorId: session.user.id,
      };
    } else if (action === "approve") {
      if (existing.status !== "AWAITING_REVIEW") {
        return NextResponse.json(
          { error: "Only awaiting-review posts can be approved" },
          { status: 400 }
        );
      }
      const plannedAt =
        data.plannedAt instanceof Date
          ? data.plannedAt
          : existing.plannedAt;
      const next = resolveStatusAfterApprove(plannedAt);
      data.status = next;
      if (next === "PUBLISHED") {
        data.publishedAt = new Date();
      }
      reviewCreate = {
        action: next === "PUBLISHED" ? "PUBLISH" : next === "SCHEDULED" ? "SCHEDULE" : "APPROVE",
        comment,
        actorId: session.user.id,
      };
    } else if (action === "request_changes") {
      if (existing.status !== "AWAITING_REVIEW") {
        return NextResponse.json(
          { error: "Only awaiting-review posts can be sent back" },
          { status: 400 }
        );
      }
      if (!comment) {
        return NextResponse.json(
          { error: "A comment is required when requesting changes" },
          { status: 400 }
        );
      }
      data.status = "CHANGES_REQUESTED";
      reviewCreate = {
        action: "REQUEST_CHANGES",
        comment,
        actorId: session.user.id,
      };
    } else if (action === "reopen") {
      if (!["APPROVED", "SCHEDULED"].includes(existing.status)) {
        return NextResponse.json(
          { error: "Only approved/scheduled posts can be reopened" },
          { status: 400 }
        );
      }
      data.status = "DRAFT";
      data.publishedAt = null;
      reviewCreate = {
        action: "REOPEN",
        comment,
        actorId: session.user.id,
      };
    }

    // If plannedAt changes while APPROVED → maybe SCHEDULED
    if (
      !action &&
      data.plannedAt instanceof Date &&
      existing.status === "APPROVED"
    ) {
      data.status = resolveStatusAfterApprove(data.plannedAt);
      if (data.status === "PUBLISHED") data.publishedAt = new Date();
    }

    const platformsProvided = Array.isArray(body.platforms);
    const platforms = platformsProvided
      ? normalizePlatformsInput(body.platforms)
      : [];
    const post = await db.$transaction(async (tx) => {
      if (platformsProvided) {
        await tx.contentPostPlatform.deleteMany({ where: { postId: params.id } });
        if (platforms.length > 0) {
          await tx.contentPostPlatform.createMany({
            data: platforms.map((p) => ({
              postId: params.id,
              platform: p.platform,
              format: p.format ?? null,
              headline: p.headline ?? null,
              caption: p.caption ?? null,
              enabled: p.enabled ?? true,
            })),
          });
        }
      }

      return tx.contentPost.update({
        where: { id: params.id },
        data: {
          ...data,
          ...(reviewCreate
            ? {
                reviews: {
                  create: reviewCreate,
                },
              }
            : {}),
        },
        include: contentPostInclude,
      });
    });

    return NextResponse.json({ post: serializeContentPost(post) });
  } catch (e) {
    console.error("[admin/content PATCH]", e);
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  const existing = await db.contentPost.findUnique({
    where: { id: params.id },
    select: { id: true, status: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (existing.status === "PUBLISHED") {
    return NextResponse.json(
      { error: "Published posts cannot be deleted" },
      { status: 400 }
    );
  }

  await db.contentPost.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
