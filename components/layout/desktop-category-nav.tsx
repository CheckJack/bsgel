"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ExternalLink } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import {
  getNavMenuGroups,
  type NavMenuFeature,
  type NavMenuGroup,
  type NavMenuLink,
} from "@/lib/nav-category-links";
import { openNailTryOnBrowse } from "@/lib/nail-tryon/open-browse";
import { cn } from "@/lib/utils";

const HOVER_OPEN_DELAY_MS = 110;
const HOVER_CLOSE_DELAY_MS = 180;

function isRouteInGroup(pathname: string, group: NavMenuGroup) {
  const hrefs = [group.href, ...group.columns.flatMap((column) => column.links.map((link) => link.href))];
  return hrefs.some((href) => {
    const path = href.split("?")[0];
    if (path === "/products") return false;
    // Finish links in Gel point at /colours?brand=… — only Cores owns /colours.
    if (path === "/colours" && group.id !== "colours") return false;
    return pathname === path || pathname.startsWith(`${path}/`);
  });
}

function MenuLink({ link, onNavigate }: { link: NavMenuLink; onNavigate: () => void }) {
  const className =
    "group/link inline-flex items-center gap-2 py-1.5 text-[15px] leading-snug text-brand-black transition-colors hover:text-brand-champagne-dark focus-visible:outline-none focus-visible:underline";

  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={className} onClick={onNavigate}>
        {link.label}
        <ExternalLink className="size-3.5 text-black/40" aria-hidden />
      </a>
    );
  }

  return (
    <Link href={link.href} className={className} onClick={onNavigate}>
      {link.label}
      {link.badge ? (
        <span className="rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-brand-black">
          {link.badge}
        </span>
      ) : null}
    </Link>
  );
}

function FeatureStrip({ feature, onNavigate }: { feature: NavMenuFeature; onNavigate: () => void }) {
  const className =
    "group/feature flex w-full items-center gap-4 rounded-xl border border-black/10 bg-black/[0.02] p-3 text-left transition-colors hover:bg-black/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne/40";

  const content = (
    <>
      <span className="relative size-[72px] shrink-0 overflow-hidden rounded-lg bg-brand-white sm:size-[84px]">
        <Image
          src={feature.image}
          alt=""
          fill
          sizes="84px"
          className="object-cover transition-transform duration-500 group-hover/feature:scale-[1.04]"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[10px] uppercase tracking-[0.16em] text-black/45">{feature.eyebrow}</span>
        <span className="font-header text-base leading-snug text-brand-black sm:text-lg">{feature.title}</span>
        <span className="hidden text-sm leading-relaxed text-black/55 sm:line-clamp-2">{feature.text}</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-black sm:inline-flex">
        {feature.cta}
        <ArrowRight className="size-3.5 transition-transform group-hover/feature:translate-x-0.5" aria-hidden />
      </span>
    </>
  );

  if (feature.action === "nail-tryon") {
    return (
      <button
        type="button"
        className={className}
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
    <Link href={feature.href} onClick={onNavigate} className={className}>
      {content}
    </Link>
  );
}

type DesktopCategoryNavProps = {
  onOpenChange?: (open: boolean) => void;
};

export function DesktopCategoryNav({ onOpenChange }: DesktopCategoryNavProps) {
  const { t } = useLanguage();
  const pathname = usePathname() ?? "";
  const groups = getNavMenuGroups(t);
  const [openId, setOpenId] = useState<string | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const openTimer = useRef<number>();
  const closeTimer = useRef<number>();
  const pointerType = useRef<string>("mouse");

  const clearTimers = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
  };

  const open = (id: string) => {
    clearTimers();
    setOpenId(id);
    setShownId(id);
  };

  const close = () => {
    clearTimers();
    setOpenId(null);
  };

  const scheduleOpen = (id: string) => {
    clearTimers();
    if (openId) {
      open(id);
      return;
    }
    openTimer.current = window.setTimeout(() => open(id), HOVER_OPEN_DELAY_MS);
  };

  const scheduleClose = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpenId(null), HOVER_CLOSE_DELAY_MS);
  };

  useEffect(() => {
    onOpenChange?.(openId !== null);
  }, [openId, onOpenChange]);

  useEffect(() => {
    setOpenId(null);
  }, [pathname]);

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    if (!openId) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const trigger = triggerRefs.current[openId];
      setOpenId(null);
      trigger?.focus();
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpenId(null);
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [openId]);

  const shownGroup = groups.find((group) => group.id === shownId) ?? null;
  const isOpen = openId !== null && shownGroup !== null;

  return (
    <div
      ref={rootRef}
      className="relative hidden border-t border-black/10 lg:block"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") window.clearTimeout(closeTimer.current);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") scheduleClose();
      }}
    >
      <div className="relative flex items-center justify-center px-12 xl:px-16">
        <ul className="flex items-center gap-x-6 xl:gap-x-9" aria-label={t("nav.menu.mainNavigation")}>
          {groups.map((group) => {
            const expanded = openId === group.id;
            const current = isRouteInGroup(pathname, group);
            return (
              <li
                key={group.id}
                className="relative flex items-center"
                onPointerEnter={(event) => {
                  pointerType.current = event.pointerType;
                  if (event.pointerType === "mouse") scheduleOpen(group.id);
                }}
              >
                <Link
                  ref={(node) => {
                    triggerRefs.current[group.id] = node;
                  }}
                  href={group.href}
                  onPointerDown={(event) => {
                    pointerType.current = event.pointerType;
                  }}
                  onClick={(event) => {
                    if (pointerType.current !== "mouse" && openId !== group.id) {
                      event.preventDefault();
                      open(group.id);
                      return;
                    }
                    close();
                  }}
                  aria-current={current ? "page" : undefined}
                  aria-expanded={expanded}
                  aria-controls="desktop-category-panel"
                  className="relative whitespace-nowrap py-3 text-[11px] uppercase tracking-[0.14em] text-brand-black transition-colors hover:text-brand-champagne-dark focus-visible:outline-none focus-visible:underline"
                >
                  {group.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div
        id="desktop-category-panel"
        className={cn(
          "absolute inset-x-0 top-full z-10 border-t border-black/10 bg-brand-white shadow-[0_24px_48px_rgba(0,0,0,0.08)] transition-[opacity,transform,visibility] duration-200 ease-out",
          isOpen
            ? "pointer-events-auto visible translate-y-0 opacity-100"
            : "pointer-events-none invisible -translate-y-1 opacity-0"
        )}
        aria-hidden={!isOpen}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") window.clearTimeout(closeTimer.current);
        }}
      >
        {shownGroup ? (
          <div className="mx-auto flex max-w-[1100px] flex-col gap-6 px-12 py-7 xl:px-16">
            <div
              className={cn(
                "grid gap-8",
                shownGroup.columns.length >= 3 ? "grid-cols-3" : "grid-cols-2"
              )}
            >
              {shownGroup.columns.map((column) => (
                <div key={column.title}>
                  <p className="mb-3 text-[11px] uppercase tracking-[0.16em] text-black/45">{column.title}</p>
                  <ul className="flex flex-col">
                    {column.links.map((link) => (
                      <li key={link.href + link.label}>
                        <MenuLink link={link} onNavigate={close} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <FeatureStrip feature={shownGroup.feature} onNavigate={close} />

            <Link
              href={shownGroup.href}
              onClick={close}
              className="inline-flex w-fit items-center gap-2 text-[12px] font-medium uppercase tracking-[0.14em] text-brand-black transition-colors hover:text-brand-champagne-dark"
            >
              {shownGroup.viewAllLabel}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        ) : null}
      </div>

      <div
        className={cn(
          "absolute inset-x-0 top-full h-[100dvh] bg-black/20 transition-opacity duration-200",
          isOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        )}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") scheduleClose();
        }}
        onClick={close}
        aria-hidden
      />
    </div>
  );
}
