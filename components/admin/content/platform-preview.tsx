"use client";

import { cn } from "@/lib/utils";
import {
  platformLabel,
  type ContentPlatformValue,
} from "@/lib/admin-content/constants";
import {
  resolvePreview,
  type ContentPostFormatValue,
  type PreviewMediaMeta,
  type PreviewWarningCode,
} from "@/lib/admin-content/formats";
import { PhoneShell } from "./phone-shell";
import { renderPlatformFormatScreen } from "./preview-layouts";

export type PreviewMedia = PreviewMediaMeta;

function warningMessage(
  code: PreviewWarningCode,
  t: (key: string, vars?: Record<string, string>) => string
): string | null {
  const map: Partial<Record<PreviewWarningCode, string>> = {
    no_format: "admin.content.preview.warnings.noFormat",
    no_media: "admin.content.preview.warnings.noMedia",
    text_only: "admin.content.preview.warnings.textOnly",
    media_ignored: "admin.content.preview.warnings.mediaIgnored",
    need_more_media: "admin.content.preview.warnings.needMoreMedia",
    too_many_media: "admin.content.preview.warnings.tooManyMedia",
    extra_media_hidden: "admin.content.preview.warnings.extraMediaHidden",
    prefer_video: "admin.content.preview.warnings.preferVideo",
    prefer_image: "admin.content.preview.warnings.preferImage",
    letterboxed: "admin.content.preview.warnings.letterboxed",
    missing_dims: "admin.content.preview.warnings.missingDims",
  };
  const key = map[code];
  if (!key) return null;
  return t(key as any);
}

export function ContentPlatformPreview({
  platform,
  format,
  headline,
  caption,
  media,
  disclaimer,
  t,
  className,
}: {
  platform: ContentPlatformValue;
  format: ContentPostFormatValue | null;
  headline: string;
  caption: string;
  media: PreviewMedia[];
  disclaimer: string;
  t: (key: string, vars?: Record<string, string>) => string;
  className?: string;
}) {
  const resolved = resolvePreview(platform, format, media);
  const formatLabel = format
    ? t(`admin.content.formats.${format}` as any)
    : t("admin.content.formats.select");

  const warnings = resolved.warnings
    .map((c) => warningMessage(c, t))
    .filter((x): x is string => !!x);
  const uniqueWarnings = Array.from(new Set(warnings)).filter((w) => {
    if (
      resolved.warnings.includes("media_ignored") &&
      w === t("admin.content.preview.warnings.textOnly" as any)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <p className="mb-2 shrink-0 text-[10px] leading-snug text-brand-champagne/90">
        {disclaimer}
      </p>

      <div className="mb-2 shrink-0 text-[10px] text-brand-champagne">
        <span className="font-medium text-[#211f1c] dark:text-white">
          {platformLabel(platform)}
        </span>
        <span className="mx-1 opacity-50">·</span>
        <span>{formatLabel}</span>
      </div>

      <div className="flex min-h-0 justify-center">
        {!format ? (
          <div className="flex min-h-[12rem] w-full max-w-[280px] items-center justify-center rounded-md border border-dashed border-brand-champagne/30 bg-white/60 px-4 text-center text-sm text-brand-champagne dark:bg-black/20">
            {t("admin.content.preview.warnings.noFormat")}
          </div>
        ) : (
          <PhoneShell>
            {renderPlatformFormatScreen({
              platform,
              format,
              headline,
              caption,
              resolved,
              emptyLabel: t("admin.content.preview.noAsset"),
            })}
          </PhoneShell>
        )}
      </div>

      {uniqueWarnings.length > 0 ? (
        <ul className="mt-2 shrink-0 space-y-1">
          {uniqueWarnings.map((w) => (
            <li
              key={w}
              className="rounded border border-amber-700/25 bg-amber-50/80 px-2 py-1 text-[11px] text-amber-900 dark:border-amber-400/20 dark:bg-amber-950/40 dark:text-amber-100"
            >
              {w}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
