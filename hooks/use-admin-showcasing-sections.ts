"use client";

import { useEffect, useState } from "react";
import {
  ADMIN_SHOWCASING_SECTIONS,
  mergeShowcasingWithColourTones,
  type AdminShowcasingSection,
} from "@/lib/brand-lines";

/** Base showcasing + active colour tones from DB (falls back to static list). */
export function useAdminShowcasingSections(): AdminShowcasingSection[] {
  const [sections, setSections] = useState<AdminShowcasingSection[]>([
    ...ADMIN_SHOWCASING_SECTIONS,
  ]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/colour-tones")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.tones?.length) return;
        setSections(mergeShowcasingWithColourTones(data.tones));
      })
      .catch(() => {
        /* keep static fallback */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return sections;
}
