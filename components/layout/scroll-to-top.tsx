"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { scrollAppScrollRootToTop } from "@/lib/mobile-scroll-root";

/** Reset window + `.app-scroll-root` to top on every route change (skip hash targets). */
export function ScrollToTop() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash) return;

    scrollAppScrollRootToTop();
  }, [pathname]);

  return null;
}
