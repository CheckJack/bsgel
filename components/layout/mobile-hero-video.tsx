"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const MOBILE_MQ = "(max-width: 767px)";

/**
 * Autoplay hero video for viewports below md only. Skips mounting on desktop so
 * desktop heroes never download this source.
 */
export function MobileHeroVideo({
  src,
  ariaLabel,
  className,
}: {
  src: string;
  ariaLabel: string;
  className?: string;
}) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  if (!isMobile) return null;

  return (
    <video
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      aria-label={ariaLabel}
      className={cn("absolute inset-0 h-full w-full object-cover", className)}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}
