"use client";

import { cn } from "@/lib/utils";
import type { ContentPlatformValue } from "@/lib/admin-content/constants";

/** Compact monochrome brand marks for platform toggles / preview tabs. */
export function PlatformIcon({
  platform,
  className,
}: {
  platform: ContentPlatformValue;
  className?: string;
}) {
  const cls = cn("h-4 w-4", className);
  switch (platform) {
    case "INSTAGRAM":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5.5A4.5 4.5 0 1 0 16.5 12 4.5 4.5 0 0 0 12 7.5zm0 7.25A2.75 2.75 0 1 1 14.75 12 2.75 2.75 0 0 1 12 14.75zM17.75 6.5a1.1 1.1 0 1 0 1.1 1.1 1.1 1.1 0 0 0-1.1-1.1z" />
        </svg>
      );
    case "FACEBOOK":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M14 9h3V6h-3c-2.2 0-4 1.8-4 4v2H8v3h2v7h3v-7h2.6l.4-3H13v-1.5c0-.6.4-1 1-1z" />
        </svg>
      );
    case "TWITTER":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M18.244 2H21.5l-7.5 8.57L22.5 22h-6.57l-5.14-6.71L5.2 22H1.94l8.03-9.17L1.5 2h6.73l4.64 6.14L18.244 2zm-1.15 18h1.8L7.02 3.9H5.1L17.094 20z" />
        </svg>
      );
    case "TIKTOK":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M14.5 3h2.2c.3 1.7 1.5 3.2 3.1 4v2.3c-1.2-.1-2.3-.5-3.3-1.2v6.4a5.9 5.9 0 1 1-5.9-5.9c.3 0 .6 0 .9.1v2.5a3.4 3.4 0 1 0 2.5 3.3V3z" />
        </svg>
      );
    case "YOUTUBE":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M23 12.2s0-3.4-.4-5c-.2-1.1-1.1-2-2.2-2.2C18.2 4.5 12 4.5 12 4.5s-6.2 0-8.4.5C2.5 5.2 1.6 6.1 1.4 7.2.9 8.8.9 12.2.9 12.2s0 3.4.5 5c.2 1.1 1.1 2 2.2 2.2 2.2.5 8.4.5 8.4.5s6.2 0 8.4-.5c1.1-.2 2-1.1 2.2-2.2.4-1.6.4-5 .4-5zM9.8 15.5v-6.6l6.3 3.3-6.3 3.3z" />
        </svg>
      );
    case "LINKEDIN":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M6.5 9.5H3.7V20h2.8V9.5zM5.1 4a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 0 0 5.1 4zM20.3 20h-2.8v-5.3c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V20H10.8V9.5h2.7v1.4h.1c.4-.7 1.3-1.5 2.8-1.5 3 0 3.5 2 3.5 4.5V20z" />
        </svg>
      );
    case "THREADS":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M16.2 11.3c-.1-2.1-1.3-3.5-3.6-3.6-1.5-.1-2.8.5-3.4 1.6l1.5.8c.3-.6 1-.9 1.9-.9 1.2 0 1.9.6 2 1.7-1.1-.1-2.3 0-3.4.4-1.6.5-2.6 1.6-2.5 3.2.1 1.5 1.2 2.6 2.9 2.6 1.3 0 2.3-.5 2.9-1.5.4.5.9.9 1.5 1.1l.8-1.5c-.5-.2-.9-.5-1.2-.9.2-.6.3-1.3.3-2 .1-.3.1-.6.1-1zm-3.1 3.6c-.8 0-1.3-.5-1.3-1.2 0-1 .8-1.6 2.4-1.8.3 1.8-.4 3-1.1 3zM12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18.2A8.2 8.2 0 1 1 20.2 12 8.2 8.2 0 0 1 12 20.2z" />
        </svg>
      );
    case "REDDIT":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M14.2 3.2 15.5 9c1.1.1 2.1.5 2.9 1.2a2.2 2.2 0 1 1 1.5 3.8c0 .2 0 .4-.1.5A6.9 6.9 0 0 1 12 20.5a6.9 6.9 0 0 1-7.8-5.9 2.2 2.2 0 1 1 1.4-3.9A5.8 5.8 0 0 1 8.5 9l1.3-5.8 3.5.7-1 4.5c.5-.1 1.1-.1 1.6 0l.3-5.2zM9.7 13.5a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zm4.6 0a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zm-5 3.1c.7.8 1.7 1.2 2.7 1.2s2-.4 2.7-1.2l.9.9c-1 1-2.2 1.5-3.6 1.5s-2.6-.5-3.6-1.5l.9-.9z" />
        </svg>
      );
    case "QUORA_DIGEST":
      return (
        <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
          <path d="M12.2 3.2c-4.6 0-7.8 3-7.8 7.3 0 3.7 2.3 6.5 5.7 7.3l-.3 1.4c-.2.8-.1 1.5.3 2.1.5.7 1.3 1.1 2.3 1.1 1.9 0 3.4-1.2 4.7-3.5 2.4-1.3 3.9-3.8 3.9-6.8 0-4.4-3.1-7.9-8.8-7.9zm2.6 13.5c-.8 1.5-1.7 2.3-2.6 2.3-.4 0-.6-.2-.5-.6l.5-2.4c1.5-.4 2.5-1.7 2.5-3.4 0-2-1.4-3.3-3.5-3.3-2.3 0-3.8 1.5-3.8 4 0 2.4 1.4 4 3.6 4 .5 0 1-.1 1.4-.2l.5 2.2c-.6.2-1.3.3-2 .3-3.4 0-5.7-2.3-5.7-5.8 0-3.7 2.5-6.2 6.1-6.2 3.4 0 5.6 2.2 5.6 5.3 0 1.8-.7 3.4-2.1 4.5z" />
        </svg>
      );
    default:
      return <span className={cls}>•</span>;
  }
}
