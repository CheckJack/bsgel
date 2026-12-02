"use client";

import {
  Award,
  BadgeCheck,
  ChevronRight,
  GraduationCap,
  LifeBuoy,
  PackageOpen,
  Search,
  Sparkles,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { SHOP_AI_INTENTS, type ShopAiIntent } from "@/lib/shop-ai/intents";
import type { ShopAiCopy } from "@/components/shop-ai/i18n";
import { cn } from "@/lib/utils";

const INTENT_ICONS: Record<ShopAiIntent, LucideIcon> = {
  discover: Search,
  eligibility: BadgeCheck,
  certifications: Award,
  training: GraduationCap,
  starterKits: PackageOpen,
  orders: LifeBuoy,
  technical: Wrench,
};

export function ShopAiWelcome({
  copy,
  firstName,
  productName,
  onPick,
  onAskAboutProduct,
}: {
  copy: ShopAiCopy;
  firstName?: string | null;
  /** Set on product pages to offer a one-tap question about that product. */
  productName?: string | null;
  onPick: (intent: ShopAiIntent) => void;
  onAskAboutProduct: () => void;
}) {
  return (
    <div className="flex flex-col px-5 pb-4 pt-6">
      <h2 className="text-[22px] font-medium leading-tight tracking-tight text-[#211f1c]">
        {copy.greeting(firstName)}
      </h2>
      <p className="mt-2 max-w-[34ch] text-[14px] leading-relaxed text-[#6b6358]">{copy.intro}</p>

      {productName ? (
        <button
          type="button"
          onClick={onAskAboutProduct}
          className="group mt-5 flex items-center gap-3 rounded-xl bg-[#211f1c] px-3.5 py-3 text-left text-white transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne/60"
        >
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-brand-sweet-bianca">
            <Sparkles className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] uppercase tracking-[0.12em] text-white/60">
              {copy.aboutProduct.label}
            </span>
            <span className="block truncate text-[13.5px] font-medium">{productName}</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5" />
        </button>
      ) : null}

      <p className="mb-2.5 mt-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-champagne">
        {copy.helpLabel}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {SHOP_AI_INTENTS.map((intent, index) => {
          const Icon = INTENT_ICONS[intent];
          const item = copy.intents[intent];
          const spanFull = index === SHOP_AI_INTENTS.length - 1 && SHOP_AI_INTENTS.length % 2 === 1;
          return (
            <button
              key={intent}
              type="button"
              onClick={() => onPick(intent)}
              className={cn(
                "group flex flex-col items-start gap-2 rounded-xl border border-[#ebe6df] bg-white p-3 text-left transition-all",
                "hover:-translate-y-px hover:border-[#d9d1c6] hover:shadow-[0_6px_18px_rgba(33,31,28,0.06)]",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne/50",
                spanFull && "col-span-2 flex-row items-center gap-3"
              )}
            >
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f5f1ec] text-[#211f1c] transition-colors group-hover:bg-brand-sweet-bianca/60">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <span className="min-w-0">
                <span className="block text-[13px] font-medium leading-snug text-[#211f1c]">
                  {item.title}
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-[#8a8175]">
                  {item.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
