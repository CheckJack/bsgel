"use client";

import { cn } from "@/lib/utils";

/**
 * Admin content preview phone — 9:16 (1080×1920 proportions), scaled to fit
 * the panel so Story/Reel don't force a full-viewport scroll.
 */
export function PhoneShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex w-full justify-center", className)}>
      <div
        className="relative w-auto overflow-hidden rounded-[1.75rem] border-[3px] border-[#2a2825] bg-black shadow-[0_12px_40px_rgba(0,0,0,0.18)]"
        style={{
          aspectRatio: "9 / 16",
          height: "min(32rem, calc(100vh - 14rem))",
          maxWidth: "100%",
        }}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-7 items-end justify-center pb-1"
          aria-hidden
        >
          <div className="h-4 w-20 rounded-full bg-black/80" />
        </div>
        <div className="relative z-10 h-full min-h-0 overflow-hidden">{children}</div>
        <div
          className="pointer-events-none absolute inset-x-0 bottom-1 z-20 flex justify-center"
          aria-hidden
        >
          <div className="h-1 w-24 rounded-full bg-white/40" />
        </div>
      </div>
    </div>
  );
}
