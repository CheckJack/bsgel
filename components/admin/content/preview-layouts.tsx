"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContentPlatformValue } from "@/lib/admin-content/constants";
import type {
  ContentPostFormatValue,
  PreviewMediaMeta,
  ResolvedPreview,
} from "@/lib/admin-content/formats";
import { PreviewMediaFill } from "./preview-media";

export type LayoutProps = {
  platform: ContentPlatformValue;
  format: ContentPostFormatValue;
  headline: string;
  caption: string;
  resolved: ResolvedPreview;
  accountName?: string;
  emptyLabel: string;
};

/** Admin content phone preview only — not used for site-wide branding. */
const ACCOUNT = "biosculpture.pt";
const HANDLE = "@biosculpture.pt";
const PREVIEW_AVATAR_SRC = "/admin-content-preview-avatar.png";

function Avatar({ className }: { className?: string; dark?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={PREVIEW_AVATAR_SRC}
      alt=""
      className={cn(
        "h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-black/10",
        className
      )}
    />
  );
}

function SimBtn({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center justify-center", className)}
      aria-hidden
    >
      {children}
    </span>
  );
}

function InlineCarousel({
  slides,
  emptyLabel,
  dark = false,
}: {
  slides: PreviewMediaMeta[];
  emptyLabel: string;
  dark?: boolean;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false, align: "start" });
  const [index, setIndex] = useState(0);

  const sync = useCallback(() => {
    if (!emblaApi) return;
    setIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    sync();
    emblaApi.on("select", sync);
    emblaApi.on("reInit", sync);
    return () => {
      emblaApi.off("select", sync);
      emblaApi.off("reInit", sync);
    };
  }, [emblaApi, sync]);

  useEffect(() => {
    emblaApi?.reInit();
    const id = slides[index]?.id;
    const next = id ? slides.findIndex((s) => s.id === id) : 0;
    emblaApi?.scrollTo(next === -1 ? Math.min(index, slides.length - 1) : next, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.map((s) => s.id).join(","), emblaApi]);

  if (slides.length === 0) {
    return (
      <div className="flex aspect-[4/5] w-full items-center justify-center bg-black/10 text-xs text-black/40">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex">
          {slides.map((s) => (
            <div
              key={s.id}
              className="relative aspect-[4/5] min-w-0 shrink-0 grow-0 basis-full bg-black"
            >
              <PreviewMediaFill
                media={s}
                emptyLabel={emptyLabel}
                controls={s.kind === "VIDEO"}
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </div>
      {slides.length > 1 ? (
        <>
          <button
            type="button"
            disabled={index === 0}
            aria-label="Previous slide"
            onClick={() => emblaApi?.scrollPrev()}
            className={cn(
              "absolute left-1 top-1/2 z-10 -translate-y-1/2 rounded-full p-1 disabled:opacity-30",
              dark ? "bg-white/20 text-white" : "bg-black/50 text-white"
            )}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={index >= slides.length - 1}
            aria-label="Next slide"
            onClick={() => emblaApi?.scrollNext()}
            className={cn(
              "absolute right-1 top-1/2 z-10 -translate-y-1/2 rounded-full p-1 disabled:opacity-30",
              dark ? "bg-white/20 text-white" : "bg-black/50 text-white"
            )}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${i + 1}`}
                onClick={() => emblaApi?.scrollTo(i)}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  i === index ? "bg-white" : "bg-white/40"
                )}
              />
            ))}
          </div>
          <span className="absolute right-2 top-2 rounded-full bg-black/55 px-1.5 py-0.5 text-[9px] text-white">
            {index + 1}/{slides.length}
          </span>
        </>
      ) : null}
    </div>
  );
}

/** Instagram Feed / Carousel — same chrome; carousel only adds swipe + dots. */
function IgFeed({ caption, resolved, emptyLabel, carousel }: LayoutProps & { carousel?: boolean }) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white pt-7 text-[#211f1c]">
      <div className="flex shrink-0 items-center gap-2 px-2.5 py-2">
        <Avatar />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold">{ACCOUNT}</p>
        </div>
        <SimBtn>
          <MoreHorizontal className="h-4 w-4 text-black/50" />
        </SimBtn>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {carousel ? (
          <InlineCarousel slides={resolved.slides} emptyLabel={emptyLabel} />
        ) : (
          <div className="relative aspect-[4/5] w-full bg-black">
            <PreviewMediaFill
              media={resolved.slides[0]}
              emptyLabel={emptyLabel}
              controls={resolved.slides[0]?.kind === "VIDEO"}
              className="object-cover"
            />
          </div>
        )}
        <div className="flex items-center gap-3 px-2.5 py-2">
          <SimBtn>
            <Heart className="h-5 w-5" />
          </SimBtn>
          <SimBtn>
            <MessageCircle className="h-5 w-5" />
          </SimBtn>
          <SimBtn>
            <Send className="h-5 w-5" />
          </SimBtn>
          <SimBtn className="ml-auto">
            <Bookmark className="h-5 w-5" />
          </SimBtn>
        </div>
        <div className="px-2.5 pb-3">
          <p className="whitespace-pre-wrap text-[11px] leading-snug">
            <span className="font-semibold">{ACCOUNT}</span>{" "}
            {caption.trim() || (
              <span className="italic text-black/40">Caption…</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Instagram / Facebook Story */
function StoryViewer({
  resolved,
  emptyLabel,
  brand = "instagram",
}: LayoutProps & { brand?: "instagram" | "facebook" }) {
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black text-white">
      <div className="absolute inset-0 z-0">
        <PreviewMediaFill
          media={resolved.slides[0]}
          emptyLabel={emptyLabel}
          controls={resolved.slides[0]?.kind === "VIDEO"}
          className="object-cover"
        />
      </div>
      <div className="relative z-10 flex shrink-0 flex-col gap-2 px-2.5 pt-3">
        <div className="flex gap-1">
          <div className="h-0.5 flex-1 rounded-full bg-white" />
          <div className="h-0.5 flex-1 rounded-full bg-white/30" />
          <div className="h-0.5 flex-1 rounded-full bg-white/30" />
        </div>
        <div className="flex items-center gap-2">
          <Avatar className="ring-white/40" />
          <span className="text-[11px] font-semibold">{ACCOUNT}</span>
          <span className="text-[9px] text-white/60">
            {brand === "facebook" ? "Fb Story" : "Story"}
          </span>
        </div>
      </div>
      <div className="relative z-10 mt-auto flex items-center gap-2 px-2.5 pb-5">
        <div className="flex-1 rounded-full border border-white/40 px-3 py-1.5 text-[10px] text-white/70">
          Send message…
        </div>
        <SimBtn>
          <Heart className="h-5 w-5" />
        </SimBtn>
        <SimBtn>
          <Send className="h-5 w-5" />
        </SimBtn>
      </div>
    </div>
  );
}

/** Instagram / Facebook Reel */
function ReelViewer({
  caption,
  resolved,
  emptyLabel,
  brand = "instagram",
}: LayoutProps & { brand?: "instagram" | "facebook" }) {
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black text-white">
      <div className="absolute inset-0 z-0">
        <PreviewMediaFill
          media={resolved.slides[0]}
          emptyLabel={emptyLabel}
          muted
          controls
          className="object-cover"
        />
      </div>
      <div className="relative z-10 flex shrink-0 items-center justify-between px-3 pt-3">
        <span className="text-[12px] font-semibold">
          {brand === "facebook" ? "Reels" : "Reels"}
        </span>
        <SimBtn>
          <MoreHorizontal className="h-4 w-4" />
        </SimBtn>
      </div>
      <div className="relative z-10 mt-auto flex items-end gap-3 px-2.5 pb-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <Avatar className="ring-white/40" />
            <span className="text-[11px] font-semibold">{ACCOUNT}</span>
          </div>
          <p className="line-clamp-3 whitespace-pre-wrap text-[11px] leading-snug text-white/90">
            {caption.trim() || "…"}
          </p>
        </div>
        <div className="flex flex-col items-center gap-3 pb-2">
          <SimBtn>
            <Heart className="h-6 w-6" />
          </SimBtn>
          <SimBtn>
            <MessageCircle className="h-6 w-6" />
          </SimBtn>
          <SimBtn>
            <Share2 className="h-6 w-6" />
          </SimBtn>
        </div>
      </div>
    </div>
  );
}

function FacebookFeed({ caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f0f2f5] text-[#050505]">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="bg-white">
          <div className="flex items-center gap-2 px-2.5 py-2">
            <Avatar />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold">{ACCOUNT}</p>
              <p className="text-[9px] text-black/50">Just now · 🌐</p>
            </div>
            <SimBtn>
              <MoreHorizontal className="h-4 w-4 text-black/40" />
            </SimBtn>
          </div>
          {caption.trim() ? (
            <p className="whitespace-pre-wrap px-2.5 pb-2 text-[12px] leading-snug">
              {caption}
            </p>
          ) : null}
          <div className="relative aspect-[4/5] w-full bg-black/5">
            <PreviewMediaFill
              media={resolved.slides[0]}
              emptyLabel={emptyLabel}
              controls={resolved.slides[0]?.kind === "VIDEO"}
            />
          </div>
          <div className="flex justify-around border-t border-black/10 px-1 py-1.5 text-[10px] text-black/55">
            <SimBtn className="gap-1">
              <ThumbsUp className="h-3.5 w-3.5" /> Like
            </SimBtn>
            <SimBtn className="gap-1">
              <MessageCircle className="h-3.5 w-3.5" /> Comment
            </SimBtn>
            <SimBtn className="gap-1">
              <Share2 className="h-3.5 w-3.5" /> Share
            </SimBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

function ThreadsPost({ caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-black">
      <div className="shrink-0 border-b border-black/10 px-3 py-2 text-center text-[12px] font-semibold">
        Thread
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2">
        <div className="flex gap-2">
          <Avatar />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[11px] font-semibold">{HANDLE}</p>
            <p className="whitespace-pre-wrap text-[12px] leading-snug">
              {caption.trim() || (
                <span className="italic text-black/40">Write a thread…</span>
              )}
            </p>
            {resolved.showMedia && resolved.slides[0] ? (
              <div className="overflow-hidden rounded-xl border border-black/10">
                <div className="relative aspect-square bg-black/5">
                  <PreviewMediaFill
                    media={resolved.slides[0]}
                    emptyLabel={emptyLabel}
                    controls={resolved.slides[0]?.kind === "VIDEO"}
                  />
                </div>
              </div>
            ) : null}
            <div className="flex gap-4 text-black/50">
              <SimBtn>
                <Heart className="h-4 w-4" />
              </SimBtn>
              <SimBtn>
                <MessageCircle className="h-4 w-4" />
              </SimBtn>
              <SimBtn>
                <Repeat2 className="h-4 w-4" />
              </SimBtn>
              <SimBtn>
                <Send className="h-4 w-4" />
              </SimBtn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TikTokVideo({ caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black text-white">
      <div className="absolute inset-0 z-0">
        <PreviewMediaFill
          media={resolved.slides[0]}
          emptyLabel={emptyLabel}
          muted
          controls
          className="object-cover"
        />
      </div>
      <div className="relative z-10 flex shrink-0 justify-center gap-4 pt-3 text-[11px]">
        <span className="text-white/50">Following</span>
        <span className="font-semibold">For You</span>
      </div>
      <div className="relative z-10 mt-auto flex items-end gap-2 px-2.5 pb-6">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[12px] font-semibold">{ACCOUNT}</p>
          <p className="line-clamp-3 text-[11px] text-white/90">
            {caption.trim() || "…"}
          </p>
        </div>
        <div className="flex flex-col items-center gap-3">
          <Avatar className="ring-2 ring-white/50" />
          <SimBtn>
            <Heart className="h-6 w-6" />
          </SimBtn>
          <SimBtn>
            <MessageCircle className="h-6 w-6" />
          </SimBtn>
          <SimBtn>
            <Share2 className="h-6 w-6" />
          </SimBtn>
        </div>
      </div>
    </div>
  );
}

function TikTokPhotos({ caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black text-white">
      <div className="absolute inset-0 z-0 flex items-center">
        <InlineCarousel
          slides={resolved.slides}
          emptyLabel={emptyLabel}
          dark
        />
      </div>
      <div className="relative z-10 mt-auto space-y-1 bg-gradient-to-t from-black/80 to-transparent px-2.5 pb-6 pt-8">
        <p className="text-[12px] font-semibold">{ACCOUNT}</p>
        <p className="line-clamp-2 text-[11px]">{caption.trim() || "…"}</p>
      </div>
    </div>
  );
}

function TwitterPost({ caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-black">
      <div className="shrink-0 border-b border-black/10 px-3 py-2 text-[12px] font-bold">
        Post
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2">
        <div className="flex gap-2">
          <Avatar />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[11px]">
              <span className="font-bold">{ACCOUNT}</span>{" "}
              <span className="text-black/45">{HANDLE}</span>
            </p>
            <p className="whitespace-pre-wrap text-[13px] leading-snug">
              {caption.trim() || (
                <span className="italic text-black/40">What’s happening?</span>
              )}
            </p>
            {resolved.showMedia && resolved.slides.length > 0 ? (
              <div
                className={cn(
                  "overflow-hidden rounded-2xl border border-black/10",
                  resolved.slides.length > 1 ? "grid grid-cols-2 gap-0.5" : ""
                )}
              >
                {(resolved.carousel
                  ? resolved.slides
                  : resolved.slides.slice(0, 4)
                ).map((s) => (
                  <div
                    key={s.id}
                    className={cn(
                      "relative bg-black/5",
                      resolved.slides.length === 1 ? "aspect-[16/9]" : "aspect-square"
                    )}
                  >
                    <PreviewMediaFill media={s} emptyLabel={emptyLabel} />
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex justify-between pr-4 text-black/45">
              <SimBtn>
                <MessageCircle className="h-4 w-4" />
              </SimBtn>
              <SimBtn>
                <Repeat2 className="h-4 w-4" />
              </SimBtn>
              <SimBtn>
                <Heart className="h-4 w-4" />
              </SimBtn>
              <SimBtn>
                <Share2 className="h-4 w-4" />
              </SimBtn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function YouTubeWatch({ headline, caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-black">
      <div className="relative aspect-video w-full shrink-0 bg-black">
        <PreviewMediaFill
          media={resolved.slides[0]}
          emptyLabel={emptyLabel}
          controls
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2">
        <p className="text-[13px] font-semibold leading-snug">
          {headline.trim() || "Video title"}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <Avatar />
          <div>
            <p className="text-[11px] font-semibold">{ACCOUNT}</p>
            <p className="text-[9px] text-black/45">Channel</p>
          </div>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-[11px] leading-snug text-black/70">
          {caption.trim() || "Description…"}
        </p>
      </div>
    </div>
  );
}

function YouTubeShort({ caption, headline, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="relative flex h-full min-h-0 flex-col bg-black text-white">
      <div className="absolute inset-0 z-0">
        <PreviewMediaFill
          media={resolved.slides[0]}
          emptyLabel={emptyLabel}
          muted
          controls
          className="object-cover"
        />
      </div>
      <div className="relative z-10 px-2.5 pt-3 text-[11px] font-semibold">
        Shorts
      </div>
      <div className="relative z-10 mt-auto flex items-end gap-2 px-2.5 pb-6">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-[12px] font-semibold">{ACCOUNT}</p>
          <p className="line-clamp-2 text-[11px]">
            {headline.trim() || caption.trim() || "…"}
          </p>
        </div>
        <div className="flex flex-col items-center gap-3">
          <SimBtn>
            <ThumbsUp className="h-6 w-6" />
          </SimBtn>
          <SimBtn>
            <MessageCircle className="h-6 w-6" />
          </SimBtn>
          <SimBtn>
            <Share2 className="h-6 w-6" />
          </SimBtn>
        </div>
      </div>
    </div>
  );
}

function LinkedInFeed({ caption, resolved, emptyLabel }: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f3f2ef] text-[#000000e6]">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="bg-white">
          <div className="flex items-start gap-2 px-2.5 py-2">
            <Avatar />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold">{ACCOUNT}</p>
              <p className="text-[9px] text-black/50">Company · Just now</p>
            </div>
          </div>
          <p className="whitespace-pre-wrap px-2.5 pb-2 text-[12px] leading-snug">
            {caption.trim() || (
              <span className="italic text-black/40">Share an update…</span>
            )}
          </p>
          {resolved.showMedia && resolved.slides[0] ? (
            <div className="relative aspect-[1.91/1] w-full bg-black/5">
              <PreviewMediaFill
                media={resolved.slides[0]}
                emptyLabel={emptyLabel}
                controls={resolved.slides[0]?.kind === "VIDEO"}
              />
            </div>
          ) : null}
          <div className="flex justify-around border-t border-black/10 py-1.5 text-[10px] text-black/55">
            <SimBtn>Like</SimBtn>
            <SimBtn>Comment</SimBtn>
            <SimBtn>Repost</SimBtn>
            <SimBtn>Send</SimBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

function RedditPost({
  headline,
  caption,
  resolved,
  emptyLabel,
  mode,
}: LayoutProps & { mode: "TEXT" | "IMAGE" | "GALLERY" }) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-[#1a1a1b]">
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2">
        <p className="text-[9px] text-black/50">r/community · {HANDLE}</p>
        <p className="mt-1 text-[13px] font-semibold leading-snug">
          {headline.trim() || "Post title"}
        </p>
        {mode === "TEXT" ? (
          <p className="mt-2 whitespace-pre-wrap text-[12px] leading-snug text-black/80">
            {caption.trim() || "Body…"}
          </p>
        ) : null}
        {mode === "IMAGE" && resolved.slides[0] ? (
          <div className="relative mt-2 aspect-square overflow-hidden rounded-md bg-black/5">
            <PreviewMediaFill media={resolved.slides[0]} emptyLabel={emptyLabel} />
          </div>
        ) : null}
        {mode === "GALLERY" ? (
          <div className="mt-2">
            <InlineCarousel slides={resolved.slides} emptyLabel={emptyLabel} />
          </div>
        ) : null}
        {mode !== "TEXT" && caption.trim() ? (
          <p className="mt-2 whitespace-pre-wrap text-[11px] text-black/70">
            {caption}
          </p>
        ) : null}
        <div className="mt-3 flex gap-3 text-[10px] text-black/50">
          <SimBtn>▲ Vote</SimBtn>
          <SimBtn>Comment</SimBtn>
          <SimBtn>Share</SimBtn>
        </div>
      </div>
    </div>
  );
}

/** Quora Digest — planning Q&A (not a Quora app/email client; not Pinterest). */
function QuoraDigest({ headline, caption }: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f1f2f2] text-[#282829]">
      <div className="shrink-0 border-b border-black/10 bg-white px-2.5 py-2">
        <p className="text-[9px] font-medium uppercase tracking-wide text-[#b92b27]">
          Quora Digest
        </p>
        <p className="text-[10px] text-black/45">Planning preview · Q&A handoff</p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-3">
        <div className="rounded-lg bg-white p-3 shadow-sm">
          <p className="text-[10px] font-medium text-black/45">Question</p>
          <p className="mt-1 text-[13px] font-semibold leading-snug">
            {headline.trim() || "Question…"}
          </p>
          <div className="my-3 h-px bg-black/10" />
          <p className="text-[10px] font-medium text-black/45">Answer</p>
          <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed">
            {caption.trim() || "Answer…"}
          </p>
        </div>
      </div>
    </div>
  );
}

function GenericFallback({
  platform,
  format,
  headline,
  caption,
  resolved,
  emptyLabel,
}: LayoutProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-white text-[#211f1c]">
      <div className="shrink-0 border-b border-black/10 px-2.5 py-2">
        <p className="text-[10px] font-medium text-black/50">
          Generic mobile preview
        </p>
        <p className="text-[11px] font-semibold">
          {platform} · {format}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {headline.trim() ? (
          <p className="mb-2 text-[12px] font-semibold">{headline}</p>
        ) : null}
        {resolved.showMedia && resolved.slides[0] ? (
          <div className="relative mb-2 aspect-[4/5] bg-black/5">
            <PreviewMediaFill
              media={resolved.slides[0]}
              emptyLabel={emptyLabel}
              controls={resolved.slides[0]?.kind === "VIDEO"}
            />
          </div>
        ) : null}
        <p className="whitespace-pre-wrap text-[12px]">
          {caption.trim() || "…"}
        </p>
      </div>
    </div>
  );
}

export function renderPlatformFormatScreen(props: LayoutProps): React.ReactNode {
  const { platform, format } = props;
  const key = `${platform}:${format}`;

  switch (key) {
    case "INSTAGRAM:FEED":
      return <IgFeed {...props} />;
    case "INSTAGRAM:CAROUSEL":
      return <IgFeed {...props} carousel />;
    case "INSTAGRAM:STORY":
      return <StoryViewer {...props} brand="instagram" />;
    case "INSTAGRAM:REEL":
      return <ReelViewer {...props} brand="instagram" />;
    case "FACEBOOK:POST":
      return <FacebookFeed {...props} />;
    case "FACEBOOK:STORY":
      return <StoryViewer {...props} brand="facebook" />;
    case "FACEBOOK:REEL":
      return <ReelViewer {...props} brand="facebook" />;
    case "THREADS:POST":
      return <ThreadsPost {...props} />;
    case "TIKTOK:VIDEO":
      return <TikTokVideo {...props} />;
    case "TIKTOK:PHOTO_CAROUSEL":
      return <TikTokPhotos {...props} />;
    case "TWITTER:POST":
      return <TwitterPost {...props} />;
    case "YOUTUBE:VIDEO":
      return <YouTubeWatch {...props} />;
    case "YOUTUBE:SHORT":
      return <YouTubeShort {...props} />;
    case "LINKEDIN:POST":
      return <LinkedInFeed {...props} />;
    case "REDDIT:TEXT":
      return <RedditPost {...props} mode="TEXT" />;
    case "REDDIT:IMAGE":
      return <RedditPost {...props} mode="IMAGE" />;
    case "REDDIT:GALLERY":
      return <RedditPost {...props} mode="GALLERY" />;
    case "QUORA_DIGEST:QA":
      return <QuoraDigest {...props} />;
    default:
      return <GenericFallback {...props} />;
  }
}

/** Combinations with a dedicated (non-generic) renderer. */
export const DEDICATED_PREVIEW_KEYS = [
  "INSTAGRAM:FEED",
  "INSTAGRAM:CAROUSEL",
  "INSTAGRAM:STORY",
  "INSTAGRAM:REEL",
  "FACEBOOK:POST",
  "FACEBOOK:STORY",
  "FACEBOOK:REEL",
  "THREADS:POST",
  "TIKTOK:VIDEO",
  "TIKTOK:PHOTO_CAROUSEL",
  "TWITTER:POST",
  "YOUTUBE:VIDEO",
  "YOUTUBE:SHORT",
  "LINKEDIN:POST",
  "REDDIT:TEXT",
  "REDDIT:IMAGE",
  "REDDIT:GALLERY",
  "QUORA_DIGEST:QA",
] as const;
