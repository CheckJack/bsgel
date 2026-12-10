"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, ExternalLink, Search } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import {
  getNavLearnLinks,
  getNavMenuGroups,
  getNavQuickLinks,
  type NavMenuFeature,
  type NavMenuLink,
} from "@/lib/nav-category-links";
import { openNailTryOnBrowse } from "@/lib/nail-tryon/open-browse";
import { cn } from "@/lib/utils";

type MobileMenuNavProps = {
  onNavigate: () => void;
  onSearch: () => void;
};

function MobileFeatureCard({
  feature,
  onNavigate,
  className,
}: {
  feature: NavMenuFeature;
  onNavigate: () => void;
  className?: string;
}) {
  const cardClass = cn(
    "flex w-full items-center gap-3 rounded-xl border border-black/10 bg-black/[0.02] p-3 text-left transition-colors active:bg-black/[0.05]",
    className
  );

  const content = (
    <>
      <span className="relative size-[72px] shrink-0 overflow-hidden rounded-lg bg-brand-white">
        <Image src={feature.image} alt="" fill sizes="72px" className="object-cover" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[10px] uppercase tracking-[0.16em] text-black/45">{feature.eyebrow}</span>
        <span className="font-header text-[15px] leading-snug text-brand-black">{feature.title}</span>
        <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-black">
          {feature.cta}
          <ArrowRight className="size-3" aria-hidden />
        </span>
      </span>
    </>
  );

  if (feature.action === "nail-tryon") {
    return (
      <button
        type="button"
        className={cardClass}
        onClick={() => {
          onNavigate();
          openNailTryOnBrowse();
        }}
      >
        {content}
      </button>
    );
  }

  return (
    <Link href={feature.href} onClick={onNavigate} className={cardClass}>
      {content}
    </Link>
  );
}

function MobileMenuLink({ link, onNavigate }: { link: NavMenuLink; onNavigate: () => void }) {
  const className =
    "flex min-h-11 items-center gap-2 text-[15px] text-brand-black transition-colors active:text-brand-champagne-dark";

  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className={className}>
        {link.label}
        <ExternalLink className="size-3.5 text-black/40" aria-hidden />
      </a>
    );
  }

  return (
    <Link href={link.href} onClick={onNavigate} className={className}>
      {link.label}
                  {link.badge ? (
        <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-brand-black">
          {link.badge}
        </span>
      ) : null}
    </Link>
  );
}

export function MobileMenuNav({ onNavigate, onSearch }: MobileMenuNavProps) {
  const { t } = useLanguage();
  const groups = getNavMenuGroups(t);
  const quickLinks = getNavQuickLinks(t);
  const learnLinks = getNavLearnLinks(t);
  const campaign = groups.find((group) => group.id === "offers")?.feature;
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <nav
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6"
      aria-label={t("nav.menu.mainNavigation")}
    >
      <div className="px-4 pt-4 sm:px-6">
        <button
          type="button"
          onClick={onSearch}
          className="flex h-12 w-full items-center gap-3 rounded-full border border-black/10 bg-black/[0.03] px-4 text-left text-[15px] text-black/50 transition-colors active:bg-black/[0.06]"
        >
          <Search className="size-[18px] text-brand-black" aria-hidden />
          {t("nav.menu.searchPlaceholder")}
        </button>

        <ul className="scrollbar-hide -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
          {quickLinks.map((link, index) => (
            <li key={link.href} className="shrink-0">
              <Link
                href={link.href}
                onClick={onNavigate}
                className={cn(
                  "font-header inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[13px] transition-colors",
                  index === 0
                    ? "border-brand-black bg-brand-black text-brand-white"
                    : "border-black/15 text-brand-black active:bg-black/[0.04]"
                )}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>

        {campaign ? <MobileFeatureCard feature={campaign} onNavigate={onNavigate} className="mt-4" /> : null}
      </div>

      <p className="font-header mb-1 mt-6 px-4 text-[11px] uppercase tracking-[0.16em] text-brand-champagne-dark sm:px-6">
        {t("nav.menu.browseCategories")}
      </p>
      <ul className="mx-4 divide-y divide-black/10 border-y border-black/10 sm:mx-6">
        {groups.map((group) => {
          const expanded = expandedId === group.id;
          const panelId = `mobile-menu-group-${group.id}`;
          return (
            <li key={group.id}>
              <button
                type="button"
                onClick={() => setExpandedId(expanded ? null : group.id)}
                aria-expanded={expanded}
                aria-controls={panelId}
                className="font-header flex min-h-14 w-full items-center justify-between text-left text-[16px] text-brand-black transition-colors"
              >
                {group.label}
                <ChevronDown
                  className={cn("size-4 text-black/50 transition-transform duration-200", expanded && "rotate-180")}
                  aria-hidden
                />
              </button>

              <div
                id={panelId}
                className={cn(
                  "grid transition-[grid-template-rows] duration-300 ease-out",
                  expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                )}
              >
                <div className={cn("overflow-hidden", !expanded && "invisible")}>
                  <div className="flex flex-col gap-4 pb-5">
                    <div className="flex flex-col gap-4 sm:grid sm:grid-cols-3 sm:gap-6">
                      {group.columns.map((column) => (
                        <div key={column.title}>
                          <p className="mb-0.5 text-[10px] uppercase tracking-[0.16em] text-black/45">{column.title}</p>
                          <ul
                            className={cn(
                              column.links.length > 4 && "grid grid-cols-2 gap-x-4 sm:block"
                            )}
                          >
                            {column.links.map((link) => (
                              <li key={link.href + link.label}>
                                <MobileMenuLink link={link} onNavigate={onNavigate} />
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    {group.id !== "offers" ? (
                      <MobileFeatureCard feature={group.feature} onNavigate={onNavigate} />
                    ) : null}

                    <Link
                      href={group.href}
                      onClick={onNavigate}
                      className="inline-flex min-h-11 items-center gap-2 text-[12px] font-medium uppercase tracking-[0.14em] text-brand-black"
                    >
                      {group.viewAllLabel}
                      <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="font-header mb-1 mt-6 px-4 text-[11px] uppercase tracking-[0.16em] text-brand-champagne-dark sm:px-6">
        {t("header.learn")}
      </p>
      <ul className="grid grid-cols-2 gap-x-4 px-4 sm:px-6">
        {learnLinks.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              onClick={onNavigate}
              className="font-header flex min-h-11 items-center text-[15px] text-brand-black transition-colors active:text-brand-champagne-dark"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
