"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { cn } from "@/lib/utils";

const isVideo = (url: string) =>
  /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url) || url.startsWith("data:video/");

function shouldUnoptimize(src: string) {
  return (
    src.startsWith("data:") ||
    src.startsWith("blob:") ||
    src.startsWith("/api/") ||
    (!src.startsWith("http") && !src.startsWith("/uploads/"))
  );
}

type Props = {
  media: string[];
  name: string;
  href: string;
  priority?: boolean;
  badges?: React.ReactNode;
};

/** Mobile-only swipe gallery with dots overlaid on the image. */
export function ProductCardMobileGallery({
  media,
  name,
  href,
  priority = false,
  badges,
}: Props) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: "start",
    dragFree: false,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi) return;
    setSelectedIndex(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  useEffect(() => {
    emblaApi?.reInit();
  }, [emblaApi, media]);

  if (media.length === 0) {
    return (
      <div className="relative mb-3 aspect-square w-full overflow-hidden bg-[#F5F3F0]" />
    );
  }

  return (
    <div className="relative mb-3 aspect-square w-full overflow-hidden bg-[#F5F3F0]">
      <div ref={emblaRef} className="h-full overflow-hidden">
        <div className="flex h-full touch-pan-y">
          {media.map((src, index) => (
            <div
              key={`${src}-${index}`}
              className="relative min-w-0 shrink-0 grow-0 basis-full"
            >
              <Link
                href={href}
                aria-label={index === 0 ? name : `${name} - ${index + 1}`}
                className="relative block h-full w-full"
                draggable={false}
              >
                {isVideo(src) ? (
                  <video
                    src={src}
                    className="h-full w-full object-cover"
                    muted
                    playsInline
                    loop
                    autoPlay={index === 0}
                    preload={index === 0 ? "metadata" : "none"}
                  />
                ) : (
                  <Image
                    src={src}
                    alt={`${name} - ${index + 1}`}
                    fill
                    sizes="50vw"
                    className="object-cover"
                    priority={priority && index === 0}
                    loading={priority && index === 0 ? "eager" : "lazy"}
                    unoptimized={shouldUnoptimize(src)}
                    draggable={false}
                  />
                )}
              </Link>
            </div>
          ))}
        </div>
      </div>

      {badges}

      {media.length > 1 ? (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-2 z-10 flex justify-center gap-1.5"
          role="tablist"
          aria-label="Product images"
        >
          {media.map((_, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={index === selectedIndex}
              aria-label={`Image ${index + 1}`}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                emblaApi?.scrollTo(index);
              }}
              className={cn(
                "carousel-dot pointer-events-auto h-1 w-1 shrink-0 rounded-full p-0 transition-colors",
                index === selectedIndex
                  ? "bg-brand-black"
                  : "bg-white/80 ring-1 ring-black/10"
              )}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
