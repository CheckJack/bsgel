"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/language-context";
import { nailTryOnCopy } from "@/components/nail-tryon/i18n";
import { NailTryOnDialog } from "@/components/nail-tryon/nail-tryon-dialog";
import { isNailTryOnEnabledClient } from "@/lib/nail-tryon/config";
import { useNailTryOnEnabled } from "@/hooks/use-nail-tryon-enabled";
import { NAIL_TRYON_BROWSE_EVENT } from "@/lib/nail-tryon/open-browse";

/** Listens for menu/global open events and mounts try-on in browse/search mode. */
export function NailTryOnBrowseHost() {
  const { language } = useLanguage();
  const enabled = useNailTryOnEnabled();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isNailTryOnEnabledClient()) return;
    const onOpen = () => {
      if (!enabled) return;
      setOpen(true);
    };
    window.addEventListener(NAIL_TRYON_BROWSE_EVENT, onOpen);
    return () => window.removeEventListener(NAIL_TRYON_BROWSE_EVENT, onOpen);
  }, [enabled]);

  if (!isNailTryOnEnabledClient() || !enabled || !open) return null;

  return (
    <NailTryOnDialog
      product={null}
      browse
      copy={nailTryOnCopy(language)}
      onClose={() => setOpen(false)}
    />
  );
}
