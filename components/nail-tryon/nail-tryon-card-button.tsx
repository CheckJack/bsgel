"use client";

import { useState } from "react";
import { nailTryOnCopy } from "@/components/nail-tryon/i18n";
import { NailTryOnDialog } from "@/components/nail-tryon/nail-tryon-dialog";
import type { NailTryOnProduct } from "@/components/nail-tryon/types";
import { useLanguage } from "@/contexts/language-context";
import { isNailTryOnEnabledClient } from "@/lib/nail-tryon/config";

/** Compact try-on control for product cards (colours grid). */
export default function NailTryOnCardButton({
  product,
}: {
  product: NailTryOnProduct;
}) {
  const { language } = useLanguage();
  const copy = nailTryOnCopy(language);
  const [open, setOpen] = useState(false);

  if (!isNailTryOnEnabledClient() || !product.slug) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className="mt-2 inline-flex min-h-[42px] w-full items-center justify-center border border-brand-black bg-white px-5 py-2 text-sm font-medium text-brand-black transition-colors hover:bg-gray-50"
      >
        {copy.launcherButton}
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
