"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SquarePen, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import type { ShopAiIntent } from "@/lib/shop-ai/intents";
import { getShopAiCopy } from "@/components/shop-ai/i18n";
import { useShopAiChat } from "@/components/shop-ai/use-shop-ai-chat";
import { ShopAiMark } from "@/components/shop-ai/shop-ai-mark";
import { ShopAiWelcome } from "@/components/shop-ai/shop-ai-welcome";
import { ShopAiMessageItem } from "@/components/shop-ai/shop-ai-message";
import { ShopAiComposer, type ShopAiComposerHandle } from "@/components/shop-ai/shop-ai-composer";
import { ShopAiViewAsMenu, viewAsLabel } from "@/components/shop-ai/shop-ai-view-as";
import type { ShopAiViewAs } from "@/lib/shop-ai/profile";

const OPEN_STATE_KEY = "shop_ai_open";
const VIEW_AS_KEY = "shop_ai_view_as";
const STICK_TO_BOTTOM_PX = 80;

function pageContextLabel(pathname: string) {
  if (pathname === "/") return null;
  const title = document.title.replace(/\s*\|\s*Bio Sculpture\s*$/i, "").trim();
  return title || pathname;
}

function readViewAs(): ShopAiViewAs | null {
  try {
    const raw = sessionStorage.getItem(VIEW_AS_KEY);
    return raw ? (JSON.parse(raw) as ShopAiViewAs) : null;
  } catch {
    return null;
  }
}

export default function ShopAiAssistant({
  userId,
  firstName,
  isAdmin,
}: {
  userId: string | null;
  firstName?: string | null;
  isAdmin: boolean;
}) {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "pt";
  const copy = getShopAiCopy(lang);
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const [enabled, setEnabled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [contextLabel, setContextLabel] = useState<string | null>(null);
  const [viewAsCertifications, setViewAsCertifications] = useState<{ id: string; name: string }[]>([]);
  const [viewAs, setViewAs] = useState<ShopAiViewAs | null>(null);

  // Each preview keeps its own conversation so answers for different shoppers never mix.
  const storageKey = [
    "shop_ai_v1",
    userId ?? "guest",
    viewAs ? `as-${viewAs.state}-${viewAs.certificationId ?? ""}` : null,
  ]
    .filter(Boolean)
    .join(":");

  const { messages, isStreaming, send, retry, stop, reset } = useShopAiChat({
    storageKey,
    language: lang,
    viewAs,
  });

  useEffect(() => {
    if (isAdmin) setViewAs(readViewAs());
  }, [isAdmin]);

  // A guest conversation must not carry over once someone signs in on this device.
  useEffect(() => {
    if (!userId) return;
    try {
      Object.keys(localStorage)
        .filter((k) => k.startsWith("shop_ai_v1:guest:"))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      // Storage blocked; nothing stored to clear.
    }
  }, [userId]);

  const changeViewAs = (next: ShopAiViewAs | null) => {
    stop();
    setViewAs(next);
    try {
      if (next) sessionStorage.setItem(VIEW_AS_KEY, JSON.stringify(next));
      else sessionStorage.removeItem(VIEW_AS_KEY);
    } catch {
      // Preview just won't survive a reload.
    }
  };

  const launcherRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<ShopAiComposerHandle>(null);
  const stickToBottom = useRef(true);

  // The server is the source of truth: if it says no, render nothing.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/shop-ai/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.enabled) return;
        setEnabled(true);
        if (Array.isArray(d.viewAsCertifications)) setViewAsCertifications(d.viewAsCertifications);
        if (sessionStorage.getItem(OPEN_STATE_KEY) === "1") setIsOpen(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(OPEN_STATE_KEY, isOpen ? "1" : "0");
    } catch {
      // Ignore storage errors.
    }
  }, [isOpen]);

  // Title updates after navigation, so read it on the next frame.
  useEffect(() => {
    const id = requestAnimationFrame(() => setContextLabel(pageContextLabel(pathname || "/")));
    return () => cancelAnimationFrame(id);
  }, [pathname, isOpen]);

  const close = useCallback(() => {
    setIsOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => composerRef.current?.focus(), 180);

    // Full-screen sheet on phones: stop the page behind from scrolling.
    const isPhone = window.matchMedia("(max-width: 639px)").matches;
    const prevOverflow = document.body.style.overflow;
    if (isPhone) document.body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(focusTimer);
      if (isPhone) document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, close]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_TO_BOTTOM_PX;
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottom.current) return;
    el.scrollTo({ top: el.scrollHeight, behavior: isStreaming ? "auto" : "smooth" });
  }, [messages, isStreaming, isOpen]);

  const handleSend = (text: string, intent: ShopAiIntent | null = null) => {
    stickToBottom.current = true;
    send(text, intent);
  };

  // On phones a link should reveal the page, so close the sheet.
  const handleNavigate = () => {
    if (window.matchMedia("(max-width: 639px)").matches) setIsOpen(false);
  };

  if (!enabled) return null;

  const lastIndex = messages.length - 1;

  return (
    <>
      <AnimatePresence>
        {!isOpen ? (
          <motion.button
            ref={launcherRef}
            key="launcher"
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={copy.open}
            aria-haspopup="dialog"
            initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="lift-above-buybar group fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-5 z-[10000] flex h-12 items-center gap-2.5 rounded-full bg-[#211f1c] pl-1.5 pr-1.5 text-white shadow-[0_12px_32px_rgba(33,31,28,0.28)] transition-shadow hover:shadow-[0_16px_40px_rgba(33,31,28,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-champagne focus-visible:ring-offset-2 sm:bottom-6 sm:right-6 sm:pr-5"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10">
              <ShopAiMark size="sm" className="bg-transparent" />
            </span>
            <span className="hidden text-[13px] font-medium tracking-wide sm:inline">
              {copy.launcherLabel}
            </span>
            <span
              aria-hidden
              className="absolute right-1 top-1 h-2 w-2 rounded-full bg-brand-sweet-bianca ring-2 ring-[#211f1c] sm:right-2 sm:top-1.5"
            />
          </motion.button>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen ? (
          <motion.section
            key="panel"
            role="dialog"
            aria-label={copy.name}
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "bottom right" }}
            className="fixed inset-0 z-[10000] flex h-[100dvh] flex-col overflow-hidden bg-white sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(680px,calc(100dvh-3rem))] sm:w-[420px] sm:rounded-2xl sm:border sm:border-[#ebe6df] sm:shadow-[0_24px_80px_rgba(33,31,28,0.18)]"
          >
            <header className="flex items-center gap-3 border-b border-[#efebe5] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3">
              <ShopAiMark />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[14px] font-semibold text-[#211f1c]">{copy.name}</h2>
                {viewAs ? (
                  <p className="truncate text-[11.5px] text-[#8a8175]">
                    {copy.viewAs.previewing}: {viewAsLabel(viewAs, copy, viewAsCertifications)}
                  </p>
                ) : null}
              </div>
              {isAdmin ? (
                <ShopAiViewAsMenu
                  copy={copy}
                  value={viewAs}
                  certifications={viewAsCertifications}
                  onChange={changeViewAs}
                />
              ) : null}
              {messages.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    composerRef.current?.focus();
                  }}
                  aria-label={copy.newChat}
                  title={copy.newChat}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#6b6358] transition-colors hover:bg-[#f3f0ec] hover:text-[#211f1c]"
                >
                  <SquarePen className="h-4 w-4" strokeWidth={1.75} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={close}
                aria-label={copy.close}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#6b6358] transition-colors hover:bg-[#f3f0ec] hover:text-[#211f1c]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </header>

            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="flex-1 overflow-y-auto overscroll-contain"
            >
              {messages.length === 0 ? (
                <ShopAiWelcome
                  copy={copy}
                  firstName={viewAs?.state === "guest" ? null : firstName}
                  productName={pathname?.startsWith("/products/") ? contextLabel : null}
                  onPick={(intent) => handleSend(copy.intents[intent].prompt, intent)}
                  onAskAboutProduct={() => handleSend(copy.aboutProduct.prompt)}
                />
              ) : (
                <div
                  role="log"
                  aria-live="polite"
                  aria-busy={isStreaming}
                  className="flex flex-col gap-5 px-4 py-5 sm:px-5"
                >
                  {messages.map((m, i) => (
                    <ShopAiMessageItem
                      key={m.id}
                      message={m}
                      copy={copy}
                      language={lang}
                      isLast={i === lastIndex}
                      onRetry={retry}
                      onNavigate={handleNavigate}
                    />
                  ))}
                </div>
              )}
            </div>

            <ShopAiComposer
              ref={composerRef}
              copy={copy}
              isStreaming={isStreaming}
              contextLabel={contextLabel}
              onSend={(text) => handleSend(text)}
              onStop={stop}
            />
          </motion.section>
        ) : null}
      </AnimatePresence>
    </>
  );
}
