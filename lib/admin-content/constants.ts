export const CONTENT_PLATFORMS = [
  "QUORA_DIGEST",
  "REDDIT",
  "THREADS",
  "INSTAGRAM",
  "FACEBOOK",
  "TIKTOK",
  "TWITTER",
  "YOUTUBE",
  "LINKEDIN",
] as const;

export type ContentPlatformValue = (typeof CONTENT_PLATFORMS)[number];

export const CONTENT_STATUSES = [
  "DRAFT",
  "AWAITING_REVIEW",
  "CHANGES_REQUESTED",
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
] as const;

export type ContentPostStatusValue = (typeof CONTENT_STATUSES)[number];

/** Soft ceiling for ~1 min 1080p social clips (+ headroom). */
export const CONTENT_MEDIA_MAX_MB = 300;
export const CONTENT_MEDIA_MAX_BYTES = CONTENT_MEDIA_MAX_MB * 1024 * 1024;

/** Calendar overlay tones (distinct from existing event-type palette). */
export const CONTENT_CALENDAR_COLORS = {
  review: "#C45C26",
  approved: "#2F6F5E",
} as const;

export const CONTENT_REVIEW_STATUSES: ContentPostStatusValue[] = [
  "AWAITING_REVIEW",
  "CHANGES_REQUESTED",
];

export const CONTENT_APPROVED_STATUSES: ContentPostStatusValue[] = [
  "APPROVED",
  "SCHEDULED",
  "PUBLISHED",
];

/** Statuses that appear on team / content calendars (includes drafts with a plan date). */
export const CONTENT_CALENDAR_OVERLAY_STATUSES: ContentPostStatusValue[] = [
  "DRAFT",
  ...CONTENT_REVIEW_STATUSES,
  ...CONTENT_APPROVED_STATUSES,
];

export type PlatformFieldMode = "caption" | "title_body";

export type PlatformFieldSpec = {
  mode: PlatformFieldMode;
  /** i18n key suffix under admin.content.platformFields.* */
  headlineKey: "title" | "question" | null;
  bodyKey: "caption" | "body" | "description" | "answer";
  headlineMax?: number;
  bodyMax?: number;
};

/** Editor/preview field layout per network. */
export const PLATFORM_FIELD_SPECS: Record<
  ContentPlatformValue,
  PlatformFieldSpec
> = {
  INSTAGRAM: { mode: "caption", headlineKey: null, bodyKey: "caption", bodyMax: 2200 },
  FACEBOOK: { mode: "caption", headlineKey: null, bodyKey: "caption", bodyMax: 63206 },
  THREADS: { mode: "caption", headlineKey: null, bodyKey: "caption", bodyMax: 500 },
  TWITTER: { mode: "caption", headlineKey: null, bodyKey: "caption", bodyMax: 280 },
  TIKTOK: { mode: "caption", headlineKey: null, bodyKey: "caption", bodyMax: 2200 },
  LINKEDIN: { mode: "caption", headlineKey: null, bodyKey: "caption", bodyMax: 3000 },
  YOUTUBE: {
    mode: "title_body",
    headlineKey: "title",
    bodyKey: "description",
    headlineMax: 100,
    bodyMax: 5000,
  },
  REDDIT: {
    mode: "title_body",
    headlineKey: "title",
    bodyKey: "body",
    headlineMax: 300,
    bodyMax: 40000,
  },
  QUORA_DIGEST: {
    mode: "title_body",
    headlineKey: "question",
    bodyKey: "answer",
    headlineMax: 250,
    bodyMax: 10000,
  },
};

export function isContentPlatform(v: unknown): v is ContentPlatformValue {
  return (
    typeof v === "string" &&
    (CONTENT_PLATFORMS as readonly string[]).includes(v)
  );
}

export function isContentStatus(v: unknown): v is ContentPostStatusValue {
  return (
    typeof v === "string" &&
    (CONTENT_STATUSES as readonly string[]).includes(v)
  );
}

export function contentCalendarTone(
  status: ContentPostStatusValue
): "review" | "approved" | null {
  if (CONTENT_REVIEW_STATUSES.includes(status)) return "review";
  if (CONTENT_APPROVED_STATUSES.includes(status)) return "approved";
  return null;
}

export function platformLabel(platform: ContentPlatformValue): string {
  const labels: Record<ContentPlatformValue, string> = {
    QUORA_DIGEST: "Quora Digest",
    REDDIT: "Reddit",
    THREADS: "Threads",
    INSTAGRAM: "Instagram",
    FACEBOOK: "Facebook",
    TIKTOK: "TikTok",
    TWITTER: "Twitter / X",
    YOUTUBE: "YouTube",
    LINKEDIN: "LinkedIn",
  };
  return labels[platform];
}

