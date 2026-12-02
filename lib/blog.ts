import { BlogStatus } from "@prisma/client"

export const ADMIN_BLOG_STATUSES: BlogStatus[] = ["DRAFT", "PUBLISHED"]

const LEGACY_REVIEW_STATUSES: BlogStatus[] = [
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
]

export function normalizeBlogStatus(status: string | null | undefined): BlogStatus {
  if (status === "PUBLISHED") {
    return "PUBLISHED"
  }

  if (status && LEGACY_REVIEW_STATUSES.includes(status as BlogStatus)) {
    return "DRAFT"
  }

  return "DRAFT"
}

export function toAdminBlogStatus(status: string | null | undefined): "DRAFT" | "PUBLISHED" {
  return normalizeBlogStatus(status) === "PUBLISHED" ? "PUBLISHED" : "DRAFT"
}

export function isValidBlogStatus(status: string): status is BlogStatus {
  return ADMIN_BLOG_STATUSES.includes(status as BlogStatus)
}

export function normalizeSlug(slug: string): string {
  return slug
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/(^-|-$)/g, "")
}

export function slugFromTitle(title: string): string {
  return normalizeSlug(title)
}

export function applyPublishState(
  status: BlogStatus,
  existingPublishedAt: Date | null
): { status: BlogStatus; publishedAt: Date | null } {
  if (status === "PUBLISHED") {
    return {
      status: "PUBLISHED",
      publishedAt: existingPublishedAt ?? new Date(),
    }
  }

  return {
    status: "DRAFT",
    publishedAt: null,
  }
}

/**
 * Resolve status / publishedAt / scheduledFor from admin save.
 * Future scheduledFor keeps the post as DRAFT until cron publishes.
 */
export function applyPublishAndSchedule(opts: {
  requestedStatus: BlogStatus
  scheduledForRaw: string | null | undefined
  existingPublishedAt: Date | null
}): {
  status: BlogStatus
  publishedAt: Date | null
  scheduledFor: Date | null
  error?: string
} {
  const now = new Date()
  let scheduledFor: Date | null = null

  if (opts.scheduledForRaw != null && String(opts.scheduledForRaw).trim() !== "") {
    const d = new Date(String(opts.scheduledForRaw))
    if (Number.isNaN(d.getTime())) {
      return {
        status: "DRAFT",
        publishedAt: null,
        scheduledFor: null,
        error: "Invalid schedule date",
      }
    }
    scheduledFor = d
  }

  // Future schedule → hold as draft for cron
  if (scheduledFor && scheduledFor.getTime() > now.getTime()) {
    return {
      status: "DRAFT",
      publishedAt: null,
      scheduledFor,
    }
  }

  // Past/now schedule with publish intent → publish immediately
  if (opts.requestedStatus === "PUBLISHED" || (scheduledFor && scheduledFor.getTime() <= now.getTime())) {
    const published = applyPublishState("PUBLISHED", opts.existingPublishedAt)
    return {
      status: published.status,
      publishedAt: published.publishedAt,
      scheduledFor: null,
    }
  }

  return {
    status: "DRAFT",
    publishedAt: null,
    scheduledFor: null,
  }
}

export function toDatetimeLocalValue(iso: string | Date | null | undefined): string {
  if (!iso) return ""
  const d = typeof iso === "string" ? new Date(iso) : iso
  if (Number.isNaN(d.getTime())) return ""
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const PUBLIC_BLOG_LIST_SELECT = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  author: true,
  image: true,
  imageAlt: true,
  heroImage: true,
  heroImageAlt: true,
  seoTitle: true,
  seoDescription: true,
  status: true,
  publishedAt: true,
  scheduledFor: true,
  createdAt: true,
  updatedAt: true,
} as const
