"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PreviewMediaMeta } from "@/lib/admin-content/formats";

export function PreviewCarousel({
  slides,
  aspectCss,
  maxWidthPx,
  labels,
  className,
}: {
  slides: PreviewMediaMeta[];
  aspectCss: string;
  maxWidthPx: number;
  labels: {
    prev: string;
    next: string;
    slide: string;
  };
  className?: string;
}) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: "start",
    containScroll: "trimSnaps",
  });
  const [index, setIndex] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const rootRef = useRef<HTMLDivElement>(null);

  const sync = useCallback(() => {
    if (!emblaApi) return;
    const i = emblaApi.selectedScrollSnap();
    setIndex(i);
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
    const activeId = slides[i]?.id;
    videoRefs.current.forEach((el, id) => {
      if (id !== activeId) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
      }
    });
  }, [emblaApi, slides]);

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
  }, [emblaApi, slides]);

  // Keep selection on stable id when slides change
  useEffect(() => {
    if (!emblaApi || slides.length === 0) return;
    const currentId = slides[index]?.id;
    if (!currentId) {
      emblaApi.scrollTo(0, true);
      return;
    }
    const nextIdx = slides.findIndex((s) => s.id === currentId);
    if (nextIdx === -1) {
      const safe = Math.min(index, slides.length - 1);
      emblaApi.scrollTo(Math.max(0, safe), true);
    } else if (nextIdx !== emblaApi.selectedScrollSnap()) {
      emblaApi.scrollTo(nextIdx, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when slide ids change
  }, [slides.map((s) => s.id).join(","), emblaApi]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!emblaApi) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      emblaApi.scrollPrev();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      emblaApi.scrollNext();
    }
  };

  if (slides.length === 0) {
    return (
      <div
        className={cn(
          "relative mx-auto w-full bg-[#f0ebe4] dark:bg-black/30",
          className
        )}
        style={{ aspectRatio: aspectCss, maxWidth: maxWidthPx }}
      >
        <div className="absolute inset-0 flex items-center justify-center text-xs text-brand-champagne">
          —
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cn(
        "relative mx-auto w-full outline-none focus-visible:ring-2 focus-visible:ring-pink-900/40",
        className
      )}
      style={{ maxWidth: maxWidthPx }}
      aria-label={labels.slide}
    >
      <div
        className="relative overflow-hidden bg-[#f0ebe4] dark:bg-black/30"
        style={{ aspectRatio: aspectCss }}
        ref={emblaRef}
      >
        <div className="flex h-full">
          {slides.map((slide) => (
            <div
              key={slide.id}
              className="relative min-w-0 shrink-0 grow-0 basis-full"
            >
              {slide.kind === "VIDEO" ? (
                <video
                  ref={(el) => {
                    if (el) videoRefs.current.set(slide.id, el);
                    else videoRefs.current.delete(slide.id);
                  }}
                  src={slide.url}
                  controls
                  playsInline
                  className="absolute inset-0 h-full w-full object-contain"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slide.url}
                  alt=""
                  className="absolute inset-0 h-full w-full object-contain"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 justify-between px-1">
        <button
          type="button"
          disabled={!canPrev}
          aria-label={labels.prev}
          onClick={() => emblaApi?.scrollPrev()}
          className={cn(
            "pointer-events-auto rounded-full bg-black/55 p-1.5 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
            !canPrev && "opacity-30"
          )}
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          disabled={!canNext}
          aria-label={labels.next}
          onClick={() => emblaApi?.scrollNext()}
          className={cn(
            "pointer-events-auto rounded-full bg-black/55 p-1.5 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
            !canNext && "opacity-30"
          )}
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 flex flex-col items-center gap-1.5">
        <span className="text-[10px] font-medium text-brand-champagne">
          {index + 1} / {slides.length}
        </span>
        <div className="flex max-w-full flex-wrap justify-center gap-1">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`${labels.slide} ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => emblaApi?.scrollTo(i)}
              className={cn(
                "h-1.5 w-1.5 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-900",
                i === index
                  ? "bg-[#211f1c] dark:bg-white"
                  : "bg-brand-champagne/50"
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
