"use client";

import Link from "next/link";
import { ArrowRight, ImageOff } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { ShopAiProductCard, ShopAiProductsBlock } from "@/lib/shop-ai/types";
import type { ShopAiCopy } from "@/components/shop-ai/i18n";

function ProductImage({ card, className }: { card: ShopAiProductCard; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg bg-[#f6f3ef]", className)}>
      {card.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.image}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn(
            "h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.04]",
            !card.inStock && "opacity-60"
          )}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[#c9c1b6]">
          <ImageOff className="h-5 w-5" strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

function Badges({ card, copy }: { card: ShopAiProductCard; copy: ShopAiCopy }) {
  const badges: { label: string; tone: "dark" | "light" }[] = [];
  if (!card.inStock) badges.push({ label: copy.card.outOfStock, tone: "dark" });
  if (card.tier === "professional") badges.push({ label: copy.card.professional, tone: "light" });
  if (!badges.length) return null;
  return (
    <div className="pointer-events-none absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
      {badges.map((b) => (
        <span
          key={b.label}
          className={cn(
            "rounded-full px-1.5 py-px text-[9.5px] font-medium uppercase tracking-wide",
            b.tone === "dark" ? "bg-[#211f1c]/85 text-white" : "bg-white/90 text-[#5d5850] ring-1 ring-[#e8e2da]"
          )}
        >
          {b.label}
        </span>
      ))}
    </div>
  );
}

function Price({ card }: { card: ShopAiProductCard }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className={cn("text-[13px] font-semibold", card.compareAtPrice ? "text-[#7a2e3f]" : "text-[#211f1c]")}>
        {formatPrice(card.price)}
      </span>
      {card.compareAtPrice ? (
        <span className="text-[11px] text-[#a39a8e] line-through">{formatPrice(card.compareAtPrice)}</span>
      ) : null}
    </span>
  );
}

function Meta({ card, copy }: { card: ShopAiProductCard; copy: ShopAiCopy }) {
  const parts = [card.sizeLabel, card.hemaFree ? copy.card.hemaFree : null].filter(Boolean);
  return parts.length ? (
    <span className="block truncate text-[11px] text-[#8a8175]">{parts.join(" · ")}</span>
  ) : null;
}

function Name({ card }: { card: ShopAiProductCard }) {
  return (
    <span className="flex items-start gap-1.5">
      {card.toneSwatch ? (
        <span
          aria-hidden
          className="mt-[5px] h-2 w-2 shrink-0 rounded-full ring-1 ring-black/10"
          style={{ backgroundColor: card.toneSwatch }}
        />
      ) : null}
      <span className="line-clamp-2 text-[12.5px] font-medium leading-snug text-[#211f1c]">{card.name}</span>
    </span>
  );
}

function Restriction({ card, copy }: { card: ShopAiProductCard; copy: ShopAiCopy }) {
  if (card.canPurchase) return null;
  return <span className="block text-[10.5px] font-medium text-[#7a2e3f]">{copy.card.needsCertification}</span>;
}

export function ShopAiProducts({
  block,
  copy,
  onNavigate,
}: {
  block: ShopAiProductsBlock;
  copy: ShopAiCopy;
  onNavigate: () => void;
}) {
  const single = block.items.length === 1;

  return (
    <div className="my-3">
      {block.heading || block.moreHref ? (
        <div className="mb-2 flex items-center justify-between gap-3">
          {block.heading ? (
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-champagne">
              {block.heading}
            </p>
          ) : (
            <span />
          )}
          {block.moreHref ? (
            <Link
              href={block.moreHref}
              onClick={onNavigate}
              className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-[#211f1c] hover:underline"
            >
              {copy.card.viewAll}
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : null}
        </div>
      ) : null}

      {single ? (
        <Link
          href={block.items[0]!.href}
          onClick={onNavigate}
          className="group flex gap-3 rounded-xl border border-[#ebe6df] bg-white p-2 transition-all hover:border-[#d9d1c6] hover:shadow-[0_6px_18px_rgba(33,31,28,0.06)]"
        >
          <div className="relative">
            <ProductImage card={block.items[0]!} className="h-24 w-24" />
            <Badges card={block.items[0]!} copy={copy} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 pr-1">
            {block.items[0]!.categoryName ? (
              <span className="truncate text-[10.5px] uppercase tracking-wide text-[#a39a8e]">
                {block.items[0]!.categoryName}
              </span>
            ) : null}
            <Name card={block.items[0]!} />
            <Meta card={block.items[0]!} copy={copy} />
            <Price card={block.items[0]!} />
            <Restriction card={block.items[0]!} copy={copy} />
          </div>
        </Link>
      ) : (
        <ul className="grid grid-cols-2 gap-2">
          {block.items.map((card) => (
            <li key={card.id}>
              <Link
                href={card.href}
                onClick={onNavigate}
                className="group flex h-full flex-col gap-1.5 rounded-xl border border-[#ebe6df] bg-white p-1.5 pb-2.5 transition-all hover:-translate-y-px hover:border-[#d9d1c6] hover:shadow-[0_6px_18px_rgba(33,31,28,0.06)]"
              >
                <div className="relative">
                  <ProductImage card={card} className="aspect-square w-full" />
                  <Badges card={card} copy={copy} />
                </div>
                <div className="flex flex-1 flex-col gap-0.5 px-1">
                  <Name card={card} />
                  <Meta card={card} copy={copy} />
                  <span className="mt-auto pt-1">
                    <Price card={card} />
                  </span>
                  <Restriction card={card} copy={copy} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
