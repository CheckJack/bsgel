"use client";

import { useEffect, useState } from "react";
import { isNailTryOnEnabledClient } from "@/lib/nail-tryon/config";

let cached: boolean | null = null;
let inflight: Promise<boolean> | null = null;

async function fetchEnabled(): Promise<boolean> {
  if (!isNailTryOnEnabledClient()) return false;
  if (cached !== null) return cached;
  if (inflight) return inflight;

  inflight = fetch("/api/nail-tryon/status", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return false;
      const data = (await res.json()) as { enabled?: boolean };
      cached = Boolean(data.enabled);
      return cached;
    })
    .catch(() => false)
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Clears cache after admin toggles (same browser tab). */
export function invalidateNailTryOnEnabledCache() {
  cached = null;
}

export function useNailTryOnEnabled(): boolean {
  // Optimistic on when the client bundle includes try-on; status API corrects after fetch.
  const [enabled, setEnabled] = useState(() => {
    if (!isNailTryOnEnabledClient()) return false;
    return cached ?? true;
  });

  useEffect(() => {
    if (!isNailTryOnEnabledClient()) {
      setEnabled(false);
      return;
    }
    let cancelled = false;
    void fetchEnabled().then((value) => {
      if (!cancelled) setEnabled(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return enabled;
}
