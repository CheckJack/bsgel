"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { nailTryOnCopy } from "@/components/nail-tryon/i18n";
import { NailTryOnDialog } from "@/components/nail-tryon/nail-tryon-dialog";
import type { NailTryOnProduct } from "@/components/nail-tryon/types";
import { useLanguage } from "@/contexts/language-context";
import { useNailTryOnEnabled } from "@/hooks/use-nail-tryon-enabled";
import { isNailTryOnEnabledClient } from "@/lib/nail-tryon/config";

/** Compact try-on control for product cards (colours grid). */
export default function NailTryOnCardButton({
  product,
}: {
  product: NailTryOnProduct;
}) {
  const { language } = useLanguage();
  const copy = nailTryOnCopy(language);
  const enabled = useNailTryOnEnabled();
  const [open, setOpen] = useState(false);

  if (!isNailTryOnEnabledClient() || !enabled || !product.slug) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className="mt-2 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 border border-gray-200 bg-white px-4 py-2 text-xs font-medium uppercase tracking-wide text-brand-black transition-colors hover:border-brand-black"
      >
        <Sparkles className="h-3.5 w-3.5 text-brand-champagne" aria-hidden />
        {copy.cardButton}
      </button>
      {open ? (
        <NailTryOnDialog
          product={product}
          copy={copy}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
