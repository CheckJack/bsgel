"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { PreviewMediaMeta } from "@/lib/admin-content/formats";

export function PreviewMediaFill({
  media,
  className,
  muted = true,
  autoPlay = false,
  controls = false,
  emptyLabel = "—",
}: {
  media?: PreviewMediaMeta | null;
  className?: string;
  muted?: boolean;
  autoPlay?: boolean;
  controls?: boolean;
  emptyLabel?: string;
}) {
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setFailed(false);
  }, [media?.id, media?.url]);

  useEffect(() => {
    return () => {
      const el = videoRef.current;
      if (el) {
        try {
          el.pause();
        } catch {
          /* ignore */
        }
      }
    };
  }, []);

  if (!media?.url || failed) {
    return (
      <div
        className={cn(
          "flex h-full w-full items-center justify-center bg-[#1a1a1a] text-[11px] text-white/50",
          className
        )}
      >
        {failed ? "Failed to load" : emptyLabel}
      </div>
    );
  }

  if (media.kind === "VIDEO") {
    return (
      <video
        ref={videoRef}
        key={media.id}
        src={media.url}
        playsInline
        muted={muted}
        autoPlay={autoPlay}
        controls={controls}
        loop={autoPlay}
        className={cn("h-full w-full object-contain", className)}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={media.id}
      src={media.url}
      alt=""
      className={cn("h-full w-full object-contain", className)}
      onError={() => setFailed(true)}
    />
  );
}
