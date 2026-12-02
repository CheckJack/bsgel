import type { ContentPostFormat } from "@prisma/client";
import type { ContentPlatformValue } from "./constants";

export const CONTENT_POST_FORMATS = [
  "FEED",
  "REEL",
  "STORY",
  "CAROUSEL",
  "POST",
  "VIDEO",
  "PHOTO_CAROUSEL",
  "SHORT",
  "TEXT",
  "IMAGE",
  "GALLERY",
  "QA",
] as const;

export type ContentPostFormatValue = (typeof CONTENT_POST_FORMATS)[number];

export type MediaFit = "contain";

export type FramingRule =
  | {
      kind: "fixed";
      /** CSS aspect-ratio string, e.g. "9 / 16" */
      aspectCss: string;
      /** Human label for the frame */
      aspectLabel: string;
      /** Numeric w/h for letterbox checks */
      aspect: number;
      maxWidthPx: number;
    }
  | {
      kind: "prefer";
      aspectCss: string;
      aspectLabel: string;
      aspect: number;
      maxWidthPx: number;
      /** When media dims known, adapt within [minAspect, maxAspect] */
      minAspect: number;
      maxAspect: number;
    }
  | {
      kind: "adaptive";
      /** Clamp media aspect into this range; fallback when dims unknown */
      minAspect: number;
      maxAspect: number;
      fallbackAspect: number;
      fallbackLabel: string;
      maxWidthPx: number;
    }
  | { kind: "none" };

export type FormatMediaPolicy = {
  /** How many assets this format expects in preview */
  mode: "none" | "single" | "carousel";
  minCount?: number;
  maxCount?: number;
  preferKind?: "IMAGE" | "VIDEO";
};

export type PlatformFormatSpec = {
  format: ContentPostFormatValue;
  framing: FramingRule;
  media: FormatMediaPolicy;
};

/**
 * Planning/preview matrix only — not a publishing API.
 * Sources: Meta IG Graph (FEED/REELS/STORY/CAROUSEL), common 2025–26
 * creative specs for YT Shorts/long-form, TikTok, X, LinkedIn.
 */
export const PLATFORM_FORMATS: Record<
  ContentPlatformValue,
  PlatformFormatSpec[]
> = {
  INSTAGRAM: [
    {
      format: "FEED",
      framing: {
        kind: "adaptive",
        minAspect: 4 / 5,
        maxAspect: 1.91,
        fallbackAspect: 4 / 5,
        fallbackLabel: "4:5",
        maxWidthPx: 320,
      },
      media: { mode: "single", maxCount: 1 },
    },
    {
      format: "REEL",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "single", maxCount: 1, preferKind: "VIDEO" },
    },
    {
      format: "STORY",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "single", maxCount: 1 },
    },
    {
      format: "CAROUSEL",
      framing: {
        kind: "adaptive",
        minAspect: 4 / 5,
        maxAspect: 1.91,
        fallbackAspect: 4 / 5,
        fallbackLabel: "4:5",
        maxWidthPx: 320,
      },
      media: { mode: "carousel", minCount: 2, maxCount: 10 },
    },
  ],
  FACEBOOK: [
    {
      format: "POST",
      framing: {
        kind: "adaptive",
        minAspect: 4 / 5,
        maxAspect: 1.91,
        fallbackAspect: 1.91,
        fallbackLabel: "1.91:1",
        maxWidthPx: 360,
      },
      media: { mode: "single", maxCount: 1 },
    },
    {
      format: "STORY",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "single", maxCount: 1 },
    },
    {
      format: "REEL",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "single", maxCount: 1, preferKind: "VIDEO" },
    },
  ],
  THREADS: [
    {
      format: "POST",
      framing: {
        kind: "adaptive",
        minAspect: 4 / 5,
        maxAspect: 1.91,
        fallbackAspect: 4 / 5,
        fallbackLabel: "4:5",
        maxWidthPx: 320,
      },
      media: { mode: "single", maxCount: 1 },
    },
  ],
  TIKTOK: [
    {
      format: "VIDEO",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "single", maxCount: 1, preferKind: "VIDEO" },
    },
    {
      format: "PHOTO_CAROUSEL",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "carousel", minCount: 2, maxCount: 35, preferKind: "IMAGE" },
    },
  ],
  TWITTER: [
    {
      format: "POST",
      framing: {
        kind: "adaptive",
        minAspect: 1,
        maxAspect: 2,
        fallbackAspect: 16 / 9,
        fallbackLabel: "16:9",
        maxWidthPx: 360,
      },
      media: { mode: "single", maxCount: 4 },
    },
  ],
  YOUTUBE: [
    {
      format: "VIDEO",
      framing: {
        kind: "prefer",
        aspectCss: "16 / 9",
        aspectLabel: "16:9",
        aspect: 16 / 9,
        maxWidthPx: 420,
        minAspect: 16 / 9,
        maxAspect: 16 / 9,
      },
      media: { mode: "single", maxCount: 1, preferKind: "VIDEO" },
    },
    {
      format: "SHORT",
      framing: {
        kind: "fixed",
        aspectCss: "9 / 16",
        aspectLabel: "9:16",
        aspect: 9 / 16,
        maxWidthPx: 260,
      },
      media: { mode: "single", maxCount: 1, preferKind: "VIDEO" },
    },
  ],
  LINKEDIN: [
    {
      format: "POST",
      framing: {
        kind: "adaptive",
        minAspect: 1,
        maxAspect: 1.91,
        fallbackAspect: 1.91,
        fallbackLabel: "1.91:1",
        maxWidthPx: 360,
      },
      media: { mode: "single", maxCount: 1 },
    },
  ],
  REDDIT: [
    {
      format: "TEXT",
      framing: { kind: "none" },
      media: { mode: "none" },
    },
    {
      format: "IMAGE",
      framing: {
        kind: "adaptive",
        minAspect: 0.5,
        maxAspect: 2,
        fallbackAspect: 1,
        fallbackLabel: "1:1",
        maxWidthPx: 360,
      },
      media: { mode: "single", maxCount: 1, preferKind: "IMAGE" },
    },
    {
      format: "GALLERY",
      framing: {
        kind: "adaptive",
        minAspect: 0.5,
        maxAspect: 2,
        fallbackAspect: 1,
        fallbackLabel: "1:1",
        maxWidthPx: 360,
      },
      media: { mode: "carousel", minCount: 2, maxCount: 20 },
    },
  ],
  QUORA_DIGEST: [
    {
      format: "QA",
      framing: { kind: "none" },
      media: { mode: "none" },
    },
  ],
};

export function isContentPostFormat(v: unknown): v is ContentPostFormatValue {
  return (
    typeof v === "string" &&
    (CONTENT_POST_FORMATS as readonly string[]).includes(v)
  );
}

export function formatsForPlatform(
  platform: ContentPlatformValue
): PlatformFormatSpec[] {
  return PLATFORM_FORMATS[platform] ?? [];
}

export function getFormatSpec(
  platform: ContentPlatformValue,
  format: ContentPostFormatValue | null | undefined
): PlatformFormatSpec | null {
  if (!format) return null;
  return (
    formatsForPlatform(platform).find((s) => s.format === format) ?? null
  );
}

export function isFormatAllowedForPlatform(
  platform: ContentPlatformValue,
  format: ContentPostFormatValue
): boolean {
  return formatsForPlatform(platform).some((s) => s.format === format);
}

export function parseFormatInput(
  platform: ContentPlatformValue,
  raw: unknown
): ContentPostFormat | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  if (!isContentPostFormat(raw)) return undefined;
  if (!isFormatAllowedForPlatform(platform, raw)) return undefined;
  return raw as ContentPostFormat;
}

export type PreviewMediaMeta = {
  id: string;
  url: string;
  kind: "IMAGE" | "VIDEO";
  fileName?: string | null;
  width?: number | null;
  height?: number | null;
  durationMs?: number | null;
};

export type PreviewWarningCode =
  | "no_format"
  | "no_media"
  | "text_only"
  | "media_ignored"
  | "need_more_media"
  | "too_many_media"
  | "extra_media_hidden"
  | "prefer_video"
  | "prefer_image"
  | "letterboxed"
  | "missing_dims";

export type ResolvedPreviewFrame = {
  aspectCss: string;
  aspectLabel: string;
  maxWidthPx: number;
  letterboxed: boolean;
};

export type ResolvedPreview = {
  spec: PlatformFormatSpec | null;
  showMedia: boolean;
  carousel: boolean;
  slides: PreviewMediaMeta[];
  frame: ResolvedPreviewFrame | null;
  warnings: PreviewWarningCode[];
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function mediaAspect(m: PreviewMediaMeta | undefined): number | null {
  if (!m?.width || !m?.height || m.width <= 0 || m.height <= 0) return null;
  return m.width / m.height;
}

function resolveFrame(
  framing: FramingRule,
  primary: PreviewMediaMeta | undefined
): { frame: ResolvedPreviewFrame | null; letterboxed: boolean; missingDims: boolean } {
  if (framing.kind === "none") {
    return { frame: null, letterboxed: false, missingDims: false };
  }

  const ma = mediaAspect(primary);
  const missingDims = !!primary && ma === null;

  if (framing.kind === "fixed") {
    const letterboxed =
      ma !== null && Math.abs(ma - framing.aspect) / framing.aspect > 0.04;
    return {
      frame: {
        aspectCss: framing.aspectCss,
        aspectLabel: framing.aspectLabel,
        maxWidthPx: framing.maxWidthPx,
        letterboxed,
      },
      letterboxed,
      missingDims,
    };
  }

  if (framing.kind === "prefer") {
    const aspect = ma !== null ? clamp(ma, framing.minAspect, framing.maxAspect) : framing.aspect;
    const letterboxed =
      ma !== null && Math.abs(ma - framing.aspect) / framing.aspect > 0.04;
    return {
      frame: {
        aspectCss: `${aspect}`,
        aspectLabel: framing.aspectLabel,
        maxWidthPx: framing.maxWidthPx,
        letterboxed,
      },
      letterboxed,
      missingDims,
    };
  }

  // adaptive
  const aspect =
    ma !== null
      ? clamp(ma, framing.minAspect, framing.maxAspect)
      : framing.fallbackAspect;
  const letterboxed =
    ma !== null &&
    (ma < framing.minAspect - 0.01 || ma > framing.maxAspect + 0.01);
  const label =
    ma !== null
      ? `${Math.round(aspect * 100) / 100}:1`
      : framing.fallbackLabel;
  return {
    frame: {
      aspectCss: `${aspect}`,
      aspectLabel: label,
      maxWidthPx: framing.maxWidthPx,
      letterboxed,
    },
    letterboxed,
    missingDims,
  };
}

/** Resolve preview presentation for platform + format + shared media. */
export function resolvePreview(
  platform: ContentPlatformValue,
  format: ContentPostFormatValue | null | undefined,
  media: PreviewMediaMeta[]
): ResolvedPreview {
  const warnings: PreviewWarningCode[] = [];
  if (!format) {
    return {
      spec: null,
      showMedia: false,
      carousel: false,
      slides: [],
      frame: null,
      warnings: ["no_format"],
    };
  }

  const spec = getFormatSpec(platform, format);
  if (!spec) {
    return {
      spec: null,
      showMedia: false,
      carousel: false,
      slides: [],
      frame: null,
      warnings: ["no_format"],
    };
  }

  const policy = spec.media;
  if (policy.mode === "none") {
    if (media.length > 0) warnings.push("media_ignored");
    warnings.push("text_only");
    return {
      spec,
      showMedia: false,
      carousel: false,
      slides: [],
      frame: null,
      warnings,
    };
  }

  if (media.length === 0) {
    warnings.push("no_media");
    const { frame } = resolveFrame(spec.framing, undefined);
    return {
      spec,
      showMedia: true,
      carousel: false,
      slides: [],
      frame,
      warnings,
    };
  }

  let slides = media;
  let carousel = false;

  if (policy.mode === "carousel") {
    const min = policy.minCount ?? 2;
    const max = policy.maxCount ?? 10;
    if (media.length < min) {
      warnings.push("need_more_media");
      slides = media;
      carousel = false;
    } else if (media.length > max) {
      warnings.push("too_many_media");
      slides = media.slice(0, max);
      carousel = true;
    } else {
      slides = media;
      carousel = media.length >= 2;
    }
  } else {
    // single (or capped multi without carousel UI)
    const max = policy.maxCount ?? 1;
    if (media.length > max) {
      warnings.push("extra_media_hidden");
      slides = media.slice(0, max);
    } else {
      slides = media.slice(0, max);
    }
    carousel = false;
  }

  const primary = slides[0];
  if (policy.preferKind === "VIDEO" && primary?.kind !== "VIDEO") {
    warnings.push("prefer_video");
  }
  if (policy.preferKind === "IMAGE" && primary?.kind !== "IMAGE") {
    warnings.push("prefer_image");
  }

  const { frame, letterboxed, missingDims } = resolveFrame(
    spec.framing,
    primary
  );
  if (letterboxed) warnings.push("letterboxed");
  if (missingDims) warnings.push("missing_dims");

  return {
    spec,
    showMedia: true,
    carousel,
    slides,
    frame,
    warnings,
  };
}
