"use client";

import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { nailTryOnCopy } from "@/components/nail-tryon/i18n";
import { NailTryOnDialog } from "@/components/nail-tryon/nail-tryon-dialog";
import { shadeThumb, type NailTryOnProduct } from "@/components/nail-tryon/types";

export type { NailTryOnProduct };

export default function NailTryOnLauncher({
  product,
}: {
  product: NailTryOnProduct;
  /** @deprecated Ignored — short public badge is always shown. */
  isAdminPreview?: boolean;
}) {
  const { language } = useLanguage();
  const copy = nailTryOnCopy(language);
  const [open, setOpen] = useState(false);

  if (!product.slug) return null;
  const thumb = shadeThumb(product);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group mt-4 flex w-full items-center gap-3 border border-gray-200 bg-white p-3 text-left transition hover:border-brand-black"
      >
        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-gray-100 ring-1 ring-black/5">
          {thumb && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumb} alt="" className="h-full w-full object-cover" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-medium text-brand-black">
            {copy.launcherTitle}
            <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-champagne/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-brand-black">
              <Sparkles className="h-2.5 w-2.5" aria-hidden />
              {copy.aiBadge}
            </span>
          </span>
          <span className="mt-0.5 block text-xs font-light text-gray-500">{copy.launcherBody}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium uppercase tracking-wide text-brand-black">
          {copy.launcherButton}
          <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden />
        </span>
      </button>
      {open && <NailTryOnDialog product={product} copy={copy} onClose={() => setOpen(false)} />}
    </>
  );
}
