"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

type ShopSplitHeroProps = {
  title: string;
  description?: string;
  imageSrc?: string | null;
  imageAlt?: string;
  /** Optional video on the media side (desktop/tablet). */
  videoSrc?: string | null;
  /** Optional mobile-only still when video is desktop-only. */
  mobileImageSrc?: string | null;
  badge?: ReactNode;
  className?: string;
};

/**
 * Shop hero: copy left, media right flush to the viewport edge.
 * Mobile is text-only (no photo). Media from md up — wider than the text column.
 */
export function ShopSplitHero({
  title,
  description,
  imageSrc,
  imageAlt = "",
  videoSrc,
  mobileImageSrc,
  badge,
  className,
}: ShopSplitHeroProps) {
  const desktopStill = imageSrc || mobileImageSrc;
  const hasMedia = Boolean(videoSrc || desktopStill);

  return (
    <section className={cn("bg-brand-white", className)}>
      <div
        className={cn(
          "grid grid-cols-1",
          hasMedia && "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
        )}
      >
        <div className="flex flex-col justify-center gap-3 px-4 py-8 sm:px-6 sm:py-10 md:py-10 md:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))] md:pr-8 lg:py-12 lg:pr-10">
          <h1 className="font-display text-2xl font-normal tracking-tight text-brand-black sm:text-3xl md:text-4xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-md text-sm font-light leading-relaxed text-brand-black/70 md:text-[15px]">
              {description}
            </p>
          ) : null}
        </div>

        {hasMedia ? (
          <div className="relative hidden min-h-[280px] overflow-hidden bg-black/[0.03] md:block md:min-h-[280px] lg:min-h-[340px]">
            {badge}

            {videoSrc ? (
              <video
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                aria-label={imageAlt || title}
                className="absolute inset-0 h-full w-full object-cover"
              >
                <source src={videoSrc} type="video/mp4" />
              </video>
            ) : desktopStill ? (
              <Image
                src={desktopStill}
                alt={imageAlt || title}
                fill
                className="object-cover"
                priority
                sizes="60vw"
                unoptimized
              />
            ) : (
              <div className="absolute inset-0 bg-black/[0.04]" aria-hidden />
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
