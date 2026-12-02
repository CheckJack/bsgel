import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  CONTENT_CALENDAR_OVERLAY_STATUSES,
  CONTENT_REVIEW_STATUSES,
  publishDueContentPosts,
} from "@/lib/admin-content";

function stripHtml(html: string) {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(text: string, max = 600) {
  if (text.length <= max) return text;
  return `${text.slice(0, max).trim()}…`;
}

/** Read-only overlays from trainings, blogs, todos, and content planner. */
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  if (!from || !to) {
    return NextResponse.json(
      { error: "from and to are required" },
      { status: 400 }
    );
  }

  const fromDate = new Date(from);
  const toDate = new Date(to);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  await publishDueContentPosts();

  const [sessions, blogs, todos, contentPosts] = await Promise.all([
    db.trainingSession.findMany({
      where: {
        startDate: { lte: toDate },
        endDate: { gte: fromDate },
        isActive: true,
        // Open-booking workshops are marketing storefront products, not team presence.
        program: { openBooking: false },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        location: true,
        format: true,
        program: {
          select: {
            id: true,
            title: true,
            description: true,
            content: true,
            image: true,
          },
        },
      },
      orderBy: { startDate: "asc" },
      take: 200,
    }),
    db.blog.findMany({
      where: {
        OR: [
          { scheduledFor: { gte: fromDate, lte: toDate } },
          {
            publishedAt: { gte: fromDate, lte: toDate },
            status: "PUBLISHED",
          },
        ],
      },
      select: {
        id: true,
        title: true,
        slug: true,
        excerpt: true,
        content: true,
        seoDescription: true,
        scheduledFor: true,
        publishedAt: true,
        status: true,
        author: true,
        image: true,
        heroImage: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 200,
    }),
    db.adminTodo.findMany({
      where: {
        dueAt: { gte: fromDate, lte: toDate },
        status: { not: "ARCHIVED" },
      },
      select: {
        id: true,
        title: true,
        notes: true,
        dueAt: true,
        status: true,
        priority: true,
        assignee: { select: { id: true, name: true, email: true } },
        assignees: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { dueAt: "asc" },
      take: 200,
    }),
    db.contentPost.findMany({
      where: {
        plannedAt: { gte: fromDate, lte: toDate },
        status: {
          in: [...CONTENT_CALENDAR_OVERLAY_STATUSES],
        },
      },
      select: {
        id: true,
        title: true,
        caption: true,
        status: true,
        plannedAt: true,
        assignee: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        createdBy: { select: { id: true, name: true, email: true } },
        platforms: {
          where: { enabled: true },
          select: { platform: true },
        },
        media: {
          orderBy: { sortOrder: "asc" },
          take: 1,
          select: { url: true, kind: true },
        },
      },
      orderBy: { plannedAt: "asc" },
      take: 500,
    }),
  ]);

  const overlays = [
    ...sessions.map((s) => {
      const desc =
        s.program?.description ||
        (s.program?.content ? truncate(stripHtml(s.program.content)) : null);
      return {
        id: `training-${s.id}`,
        source: "training" as const,
        title: s.program?.title || "Training",
        startsAt: s.startDate,
        endsAt: s.endDate,
        href: `/admin/trainings/sessions/${s.id}`,
        meta: [s.location, s.format].filter(Boolean).join(" · ") || null,
        description: desc,
        image: s.program?.image || null,
      };
    }),
    ...blogs.map((b) => {
      const at = b.scheduledFor || b.publishedAt;
      const description =
        b.excerpt ||
        b.seoDescription ||
        (b.content ? truncate(stripHtml(b.content)) : null);
      return {
        id: `blog-${b.id}`,
        source: "blog" as const,
        title: b.title,
        startsAt: at,
        endsAt: at,
        href: `/admin/blogs/${b.id}`,
        meta: [b.status, b.author].filter(Boolean).join(" · ") || null,
        description,
        image: b.image || b.heroImage || null,
      };
    }),
    ...todos.map((t) => ({
      id: `todo-${t.id}`,
      source: "todo" as const,
      title: t.title,
      startsAt: t.dueAt!,
      endsAt: t.dueAt!,
      href: `/admin/todos`,
      meta: [t.status, t.priority].filter(Boolean).join(" · ") || null,
      description: t.notes || null,
      image: null as string | null,
      people: [
        ...(t.assignee ? [t.assignee] : []),
        ...(t.assignees || []).map((a) => a.user),
      ],
    })),
    ...contentPosts.map((p) => {
      const needsReview = (
        CONTENT_REVIEW_STATUSES as readonly string[]
      ).includes(p.status);
      const firstMedia = p.media[0];
      const people = [p.assignee, p.reviewer, p.createdBy].filter(
        (u): u is NonNullable<typeof u> => !!u
      );
      const uniquePeople = Array.from(
        new Map(people.map((u) => [u.id, u])).values()
      );
      return {
        id: `content-${p.id}`,
        source: (needsReview ? "content_review" : "content_approved") as
          | "content_review"
          | "content_approved",
        title: p.title,
        startsAt: p.plannedAt!,
        endsAt: p.plannedAt!,
        href: `/admin/content/${p.id}`,
        meta:
          [p.status, ...p.platforms.map((x) => x.platform)].join(" · ") || null,
        // Full caption for hover / day panel (no truncation)
        description: p.caption || null,
        image:
          firstMedia?.kind === "IMAGE" ? firstMedia.url : (null as string | null),
        people: uniquePeople,
        contentPostId: p.id,
        contentStatus: p.status,
      };
    }),
  ];

  return NextResponse.json({ overlays });
}
