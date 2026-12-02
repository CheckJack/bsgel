import { db } from "@/lib/db";
import type {
  ContentPlatform,
  ContentPostFormat,
  ContentPostStatus,
  Prisma,
} from "@prisma/client";
import {
  CONTENT_APPROVED_STATUSES,
  CONTENT_CALENDAR_OVERLAY_STATUSES,
  CONTENT_REVIEW_STATUSES,
  isContentPlatform,
  type ContentPlatformValue,
  type ContentPostStatusValue,
} from "./constants";
import {
  isContentPostFormat,
  isFormatAllowedForPlatform,
  type ContentPostFormatValue,
} from "./formats";

export * from "./constants";
export * from "./formats";
// media-meta + download use Node APIs — import those modules only from server routes.

const userSelect = { id: true, name: true, email: true } as const;

export const contentPostInclude = {
  createdBy: { select: userSelect },
  assignee: { select: userSelect },
  reviewer: { select: userSelect },
  platforms: { orderBy: { platform: "asc" as const } },
  media: { orderBy: { sortOrder: "asc" as const } },
  reviews: {
    orderBy: { createdAt: "desc" as const },
    take: 50,
    include: { actor: { select: userSelect } },
  },
} satisfies Prisma.ContentPostInclude;

export type ContentPostWithRelations = Prisma.ContentPostGetPayload<{
  include: typeof contentPostInclude;
}>;

export function serializeContentPost(post: ContentPostWithRelations) {
  return {
    id: post.id,
    title: post.title,
    caption: post.caption,
    internalNotes: post.internalNotes,
    status: post.status as ContentPostStatusValue,
    plannedAt: post.plannedAt?.toISOString() ?? null,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    calendarEventId: post.calendarEventId,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
    createdBy: post.createdBy,
    assignee: post.assignee,
    reviewer: post.reviewer,
    platforms: post.platforms.map((p) => ({
      id: p.id,
      platform: p.platform as ContentPlatformValue,
      format: (p.format as ContentPostFormatValue | null) ?? null,
      headline: p.headline,
      caption: p.caption,
      enabled: p.enabled,
    })),
    media: post.media.map((m) => ({
      id: m.id,
      url: m.url,
      fileName: m.fileName,
      mimeType: m.mimeType,
      kind: m.kind,
      size: m.size,
      width: m.width,
      height: m.height,
      durationMs: m.durationMs,
      sortOrder: m.sortOrder,
      createdAt: m.createdAt.toISOString(),
    })),
    reviews: post.reviews.map((r) => ({
      id: r.id,
      action: r.action,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      actor: r.actor,
    })),
  };
}

export async function validateAdminUserId(id: string | null | undefined) {
  if (!id) return null;
  const user = await db.user.findFirst({
    where: { id, role: "ADMIN", isActive: true },
    select: { id: true },
  });
  return user?.id ?? null;
}

function optionalText(v: unknown): string | null | undefined {
  if (typeof v === "string") return v;
  if (v === null) return null;
  return undefined;
}

export function normalizePlatformsInput(
  raw: unknown
): Array<{
  platform: ContentPlatform;
  format?: ContentPostFormat | null;
  headline?: string | null;
  caption?: string | null;
  enabled?: boolean;
}> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{
    platform: ContentPlatform;
    format?: ContentPostFormat | null;
    headline?: string | null;
    caption?: string | null;
    enabled?: boolean;
  }> = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const platform = (item as { platform?: unknown }).platform;
    if (!isContentPlatform(platform) || seen.has(platform)) continue;
    seen.add(platform);
    const caption = optionalText((item as { caption?: unknown }).caption);
    const headline = optionalText((item as { headline?: unknown }).headline);
    const enabled = (item as { enabled?: unknown }).enabled;
    const formatRaw = (item as { format?: unknown }).format;
    let format: ContentPostFormat | null | undefined = undefined;
    if (formatRaw === null || formatRaw === "") {
      format = null;
    } else if (isContentPostFormat(formatRaw)) {
      if (isFormatAllowedForPlatform(platform, formatRaw)) {
        format = formatRaw as ContentPostFormat;
      } else {
        format = null;
      }
    } else if (formatRaw === undefined) {
      format = null;
    } else {
      format = null;
    }
    out.push({
      platform: platform as ContentPlatform,
      format,
      headline,
      caption,
      enabled: typeof enabled === "boolean" ? enabled : true,
    });
  }
  return out;
}

/** Flip SCHEDULED posts whose plannedAt has passed → PUBLISHED. */
export async function publishDueContentPosts() {
  const now = new Date();
  const due = await db.contentPost.findMany({
    where: {
      status: "SCHEDULED",
      plannedAt: { lte: now },
    },
    select: { id: true },
    take: 100,
  });
  if (due.length === 0) return { published: 0 };

  await db.$transaction(
    due.map((p) =>
      db.contentPost.update({
        where: { id: p.id },
        data: {
          status: "PUBLISHED",
          publishedAt: now,
          reviews: {
            create: {
              action: "PUBLISH",
              comment: "Auto-published at planned time",
            },
          },
        },
      })
    )
  );

  return { published: due.length };
}

export function resolveStatusAfterApprove(
  plannedAt: Date | null
): ContentPostStatus {
  if (!plannedAt) return "APPROVED";
  if (plannedAt.getTime() <= Date.now()) return "PUBLISHED";
  return "SCHEDULED";
}

export {
  CONTENT_REVIEW_STATUSES,
  CONTENT_APPROVED_STATUSES,
  CONTENT_CALENDAR_OVERLAY_STATUSES,
};
