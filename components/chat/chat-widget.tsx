"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import { hasStoredConsent } from "@/lib/cookie-consent";
import { HOME_ENTRY_LOADER_COMPLETE_EVENT } from "@/lib/home-entry-loader";
import { cn } from "@/lib/utils";
import {
  CHAT_TICKET_SUBJECTS,
  isAdminStartedThread,
  type ChatTicketSubjectValue,
} from "@/lib/chat";

interface ChatReply {
  id: string;
  body: string;
  createdAt: string;
  fromAdmin?: boolean;
  isSystem?: boolean;
}

interface ChatTicket {
  id: string;
  message: string;
  adminResponse?: string | null;
  createdAt: string;
  updatedAt?: string;
  readByAdmin: boolean;
  readAt?: string | null;
  subject?: ChatTicketSubjectValue | string;
  status?: "OPEN" | "CLOSED";
  replies?: ChatReply[];
  user: {
    name: string | null;
    email: string;
  };
}

type View = "list" | "thread" | "compose";

const OPEN_POLL_MS = 8000;
const CLOSED_POLL_MS = 30000;

function ChatAwaitingDots({ label }: { label?: string }) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-3"
      role="status"
      aria-live="polite"
      aria-label={label || "Loading"}
    >
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-brand-champagne animate-bounce [animation-duration:1.5s] [animation-delay:-0.45s]" />
        <span className="h-2 w-2 rounded-full bg-brand-champagne animate-bounce [animation-duration:1.5s] [animation-delay:-0.25s]" />
        <span className="h-2 w-2 rounded-full bg-brand-champagne animate-bounce [animation-duration:1.5s]" />
      </div>
    </div>
  );
}

function threadReplies(ticket: ChatTicket): ChatReply[] {
  if (ticket.replies && ticket.replies.length > 0) return ticket.replies;
  if (ticket.adminResponse) {
    return [
      {
        id: `${ticket.id}-legacy`,
        body: ticket.adminResponse,
        createdAt: ticket.readAt || ticket.createdAt,
        fromAdmin: true,
        isSystem: false,
      },
    ];
  }
  return [];
}

function supportReplyCount(ticket: ChatTicket) {
  return threadReplies(ticket).filter((r) => r.fromAdmin !== false).length;
}

export function ChatWidget() {
  const { data: session, status } = useSession();
  const { t, language } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [tickets, setTickets] = useState<ChatTicket[]>([]);
  const [view, setView] = useState<View>("list");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [composeSubject, setComposeSubject] =
    useState<ChatTicketSubjectValue>("ORDERS_SHIPPING");
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [cookieBannerOpen, setCookieBannerOpen] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isOpenRef = useRef(false);
  const isSendingRef = useRef(false);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
    isSendingRef.current = isSending;
  }, [isSending]);

  const getViewedReplyCounts = useCallback(() => {
    if (typeof window === "undefined" || !session?.user?.id)
      return {} as Record<string, number>;
    const key = `chat_viewed_reply_counts_${session.user.id}`;
    try {
      const stored = localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as Record<string, number>) : {};
    } catch {
      return {};
    }
  }, [session?.user?.id]);

  const markTicketsAsViewed = useCallback(
    (list: ChatTicket[]) => {
      if (typeof window === "undefined" || !session?.user?.id || list.length === 0)
        return;
      const key = `chat_viewed_reply_counts_${session.user.id}`;
      const viewed = getViewedReplyCounts();
      list.forEach((msg) => {
        viewed[msg.id] = supportReplyCount(msg);
      });
      localStorage.setItem(key, JSON.stringify(viewed));
    },
    [session?.user?.id, getViewedReplyCounts]
  );

  const isAdmin = session?.user?.role === "ADMIN";
  const shouldHide =
    pathname?.startsWith("/admin") ||
    pathname?.startsWith("/home-hero/preview") ||
    pathname === "/salons" ||
    pathname === "/coming-soon" ||
    isAdmin ||
    false;
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const liftAboveAuth = isAuthPage && isMobile;

  const subjectLabel = (subject?: string) =>
    t(`chat.subjects.${subject || "OTHER"}` as any) || subject || t("chat.subjects.OTHER");

  const openTicket = tickets.find((tkt) => tkt.status !== "CLOSED");
  const activeTicket = tickets.find((tkt) => tkt.id === activeId) || null;

  const upsertTicket = useCallback((ticket: ChatTicket) => {
    setTickets((prev) => {
      const without = prev.filter((t) => t.id !== ticket.id);
      return [ticket, ...without];
    });
  }, []);

  const fetchTickets = useCallback(
    async (opts?: { silent?: boolean; force?: boolean }) => {
      if (!session) return;
      if (opts?.silent && isSendingRef.current && !opts?.force) return;

      const silent = opts?.silent === true;
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }

      try {
        const res = await fetch(
          "/api/chat?limit=50&sortField=updatedAt&sortDirection=desc"
        );
        if (res.ok) {
          const data = await res.json();
          const list: ChatTicket[] = Array.isArray(data)
            ? data
            : data.messages || [];
          setTickets(list);
          if (isOpenRef.current) {
            markTicketsAsViewed(list);
            setUnreadCount(0);
          }
        } else if (!silent) {
          const errorData = await res.json().catch(() => ({ error: null }));
          setError(
            errorData.error ||
              t("chat.fetchFailedWithStatus", { status: String(res.status) })
          );
        }
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error ? err.message : t("chat.fetchFailed")
          );
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [session, t, markTicketsAsViewed]
  );

  const fetchUnreadCount = useCallback(async () => {
    if (!session || isOpenRef.current || shouldHide) return;
    try {
      const res = await fetch(
        "/api/chat?limit=50&sortField=updatedAt&sortDirection=desc"
      );
      if (res.ok) {
        const data = await res.json();
        const list: ChatTicket[] = Array.isArray(data)
          ? data
          : data.messages || [];
        const viewed = getViewedReplyCounts();
        const unread = list.filter((msg) => {
          const replyCount = supportReplyCount(msg);
          if (replyCount === 0) return false;
          return replyCount > (viewed[msg.id] || 0);
        }).length;
        setUnreadCount(unread);
      }
    } catch (err) {
      console.error("Failed to fetch unread count:", err);
    }
  }, [session, shouldHide, getViewedReplyCounts]);

  useEffect(() => {
    if (!isOpen || !session || shouldHide) return;
    fetchTickets({ silent: tickets.length > 0 });
    const interval = setInterval(
      () => fetchTickets({ silent: true }),
      OPEN_POLL_MS
    );
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, session, shouldHide, fetchTickets]);

  useEffect(() => {
    if (isOpen && tickets.length > 0 && !shouldHide) {
      markTicketsAsViewed(tickets);
      setUnreadCount(0);
    }
  }, [isOpen, tickets, shouldHide, markTicketsAsViewed]);

  useEffect(() => {
    if (isOpen && view === "thread" && !shouldHide) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [activeTicket?.replies, activeTicket?.message, isOpen, view, shouldHide]);

  useEffect(() => {
    if (session && !isOpen && !shouldHide) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, CLOSED_POLL_MS);
      return () => clearInterval(interval);
    }
  }, [session, isOpen, shouldHide, fetchUnreadCount]);

  useEffect(() => {
    const syncCookieBannerState = () => {
      setCookieBannerOpen(document.body.hasAttribute("data-cookie-banner-open"));
      setConsentGiven(hasStoredConsent());
    };
    syncCookieBannerState();
    const observer = new MutationObserver(syncCookieBannerState);
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-cookie-banner-open"],
    });
    const onConsent = () => {
      setConsentGiven(true);
      setCookieBannerOpen(false);
    };
    window.addEventListener(HOME_ENTRY_LOADER_COMPLETE_EVENT, syncCookieBannerState);
    window.addEventListener("cookieConsentChanged", onConsent);
    return () => {
      observer.disconnect();
      window.removeEventListener(
        HOME_ENTRY_LOADER_COMPLETE_EVENT,
        syncCookieBannerState
      );
      window.removeEventListener("cookieConsentChanged", onConsent);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!isOpen || !isMobile || shouldHide) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen, isMobile, shouldHide]);

  const handleOpen = () => {
    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }
    setUnreadCount(0);
    setView("list");
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    if (session && !shouldHide) {
      setTimeout(() => fetchUnreadCount(), 100);
    }
  };

  const openThread = (id: string) => {
    setActiveId(id);
    setView("thread");
    setError(null);
  };

  const startCompose = () => {
    if (openTicket) {
      openThread(openTicket.id);
      setError(t("chat.alreadyOpenHint"));
      return;
    }
    setComposeSubject("ORDERS_SHIPPING");
    setNewMessage("");
    setView("compose");
    setError(null);
  };

  const handleDeleteTicket = async (
    e: React.MouseEvent,
    ticketId: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(t("chat.deleteTicketConfirm"))) return;
    try {
      const res = await fetch(`/api/chat/${ticketId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t("chat.deleteTicketFailed"));
        return;
      }
      setTickets((prev) => prev.filter((t) => t.id !== ticketId));
      if (activeId === ticketId) {
        setActiveId(null);
        setView("list");
      }
    } catch {
      setError(t("chat.deleteTicketFailed"));
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !session || isSending) return;

    const text = newMessage.trim();
    setError(null);
    setIsSending(true);

    const isFollowUp = view === "thread" && activeTicket?.status !== "CLOSED";
    // Leave compose immediately so the body shows awaiting dots instead of a white flash.
    if (!isFollowUp) {
      setView("thread");
      setActiveId(null);
    }

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isFollowUp
            ? { ticketId: activeTicket!.id, message: text }
            : { subject: composeSubject, message: text }
        ),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (!isFollowUp) {
          setView("compose");
        }
        if (data.openTicketId) {
          openThread(data.openTicketId);
          void fetchTickets({ silent: true, force: true });
        }
        setError(data.error || t("chat.sendFailed"));
        return;
      }

      setNewMessage("");

      if (isFollowUp) {
        const updated = (data.message || data) as ChatTicket | undefined;
        if (updated?.id) upsertTicket(updated);
      } else {
        const created = (data.id ? data : data.message) as ChatTicket | undefined;
        if (created?.id) {
          upsertTicket(created);
          openThread(created.id);
        } else {
          setView("list");
        }
      }

      void fetchTickets({ silent: true, force: true });
    } catch (err) {
      if (!isFollowUp) setView("compose");
      setError(err instanceof Error ? err.message : t("chat.sendFailed"));
    } finally {
      setIsSending(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    const locale = language === "pt" ? "pt-PT" : "en-US";
    if (minutes < 1) return t("chat.justNow");
    if (minutes < 60) return t("chat.minutesAgo", { minutes: String(minutes) });
    if (hours < 24) return t("chat.hoursAgo", { hours: String(hours) });
    if (days < 7) return t("chat.daysAgo", { days: String(days) });
    return date.toLocaleDateString(locale);
  };

  if (shouldHide || cookieBannerOpen || !consentGiven) {
    return null;
  }

  const headerTitle =
    view === "compose" || (view === "thread" && !activeTicket)
      ? t("chat.newTicket")
      : view === "thread" && activeTicket
        ? subjectLabel(activeTicket.subject)
        : t("chat.title");

  const widget = (
    <>
      {!isOpen && (
        <button
          onClick={handleOpen}
          data-chat-widget="trigger"
          className={cn(
            "lift-above-buybar fixed bottom-4 right-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-champagne text-white shadow-lg transition-all hover:bg-brand-champagne-dark hover:scale-110 focus:outline-none focus:ring-2 focus:ring-brand-champagne focus:ring-offset-2 sm:bottom-6 sm:right-6",
            liftAboveAuth ? "z-[10050]" : "z-[9999]"
          )}
          aria-label={t("chat.open")}
        >
          <MessageCircle className="h-6 w-6" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#211f1c] text-xs font-bold text-white shadow-lg">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      )}

      {isOpen && (
        <div
          data-chat-widget="panel"
          className={cn(
            "fixed flex flex-col overflow-hidden bg-white shadow-lg dark:bg-[#211f1c]",
            "inset-0 h-[100dvh] w-screen rounded-none",
            "lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[520px] lg:w-[400px] lg:rounded-lg",
            liftAboveAuth ? "z-[10050]" : "z-[9999]"
          )}
        >
          <div className="flex items-center justify-between border-b border-white/10 bg-brand-champagne p-3 text-white sm:p-4 lg:rounded-t-lg">
            <div className="flex min-w-0 flex-1 items-center gap-2 pr-2">
              {view !== "list" && (
                <button
                  type="button"
                  onClick={() => {
                    setView("list");
                    setActiveId(null);
                    setError(null);
                  }}
                  className="rounded p-1"
                  aria-label={t("common.back")}
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold sm:text-base">
                  {headerTitle}
                </h3>
                <p className="hidden text-xs text-white/80 sm:block">
                  {view === "thread" && activeTicket?.status === "CLOSED"
                    ? t("chat.ticketClosed")
                    : t("chat.subtitle")}
                </p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="flex-shrink-0 rounded p-1"
              aria-label={t("chat.close")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {view === "list" && (
            <>
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {isLoading && tickets.length === 0 ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-brand-champagne" />
                  </div>
                ) : tickets.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
                    <MessageCircle className="h-8 w-8 text-brand-champagne/50" />
                    <p className="text-sm text-brand-champagne">
                      {t("chat.emptyLine1")}
                      <br />
                      {t("chat.emptyStart")}
                    </p>
                  </div>
                ) : (
                  tickets.map((ticket) => {
                    const closed = ticket.status === "CLOSED";
                    const preview = isAdminStartedThread(ticket.message)
                      ? threadReplies(ticket)[0]?.body || t("chat.supportStarted")
                      : ticket.message;
                    return (
                      <div
                        key={ticket.id}
                        className="rounded-md border border-brand-champagne/20 bg-[#f7f5f2] dark:border-white/10 dark:bg-white/5"
                      >
                        <button
                          type="button"
                          onClick={() => openThread(ticket.id)}
                          className="w-full p-3 text-left transition hover:border-brand-champagne/40"
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne dark:text-brand-sweet-bianca">
                              {subjectLabel(ticket.subject)}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                closed
                                  ? "bg-brand-champagne/20 text-brand-champagne"
                                  : "bg-brand-champagne text-white"
                              )}
                            >
                              {closed
                                ? t("chat.statusClosed")
                                : t("chat.statusOpen")}
                            </span>
                          </div>
                          <p className="line-clamp-2 text-sm text-[#211f1c] dark:text-white">
                            {preview}
                          </p>
                          <p className="mt-1 text-[11px] text-brand-champagne">
                            {formatTime(ticket.updatedAt || ticket.createdAt)}
                          </p>
                        </button>
                        {closed && (
                          <div className="flex justify-end border-t border-brand-champagne/10 px-3 py-1.5 dark:border-white/5">
                            <button
                              type="button"
                              onClick={(e) => handleDeleteTicket(e, ticket.id)}
                              className="inline-flex items-center gap-1 rounded p-1 text-brand-champagne"
                              aria-label={t("chat.deleteTicket")}
                              title={t("chat.deleteTicket")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              <div className="border-t border-brand-champagne/15 p-3 dark:border-white/10">
                <Button
                  type="button"
                  onClick={startCompose}
                  className="w-full gap-1.5 bg-brand-champagne text-white hover:bg-brand-champagne-dark"
                >
                  <Plus className="h-4 w-4" />
                  {openTicket ? t("chat.continueOpen") : t("chat.newTicket")}
                </Button>
                <p className="mt-2 text-center text-[11px] text-brand-champagne">
                  {t("chat.closeWindowHint")}
                </p>
              </div>
            </>
          )}

          {view === "compose" && (
            <form onSubmit={handleSend} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-brand-champagne">
                    {t("chat.chooseSubject")}
                  </p>
                  <div className="grid gap-1.5">
                    {CHAT_TICKET_SUBJECTS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setComposeSubject(s)}
                        className={cn(
                          "rounded-md border px-3 py-2 text-left text-sm transition",
                          composeSubject === s
                            ? "border-brand-champagne bg-brand-champagne text-white"
                            : "border-brand-champagne/25 text-[#211f1c] hover:border-brand-champagne/50 dark:border-white/10 dark:text-white"
                        )}
                      >
                        {subjectLabel(s)}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-brand-champagne">
                    {t("chat.yourMessage")}
                  </label>
                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    rows={4}
                    placeholder={t("chat.placeholder")}
                    className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                  />
                </div>
                {error && (
                  <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
                )}
              </div>
              <div className="border-t border-brand-champagne/15 p-3 dark:border-white/10">
                <Button
                  type="submit"
                  disabled={!newMessage.trim() || isSending}
                  className="w-full gap-1.5 bg-brand-champagne text-white hover:bg-brand-champagne-dark"
                >
                  {isSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {t("chat.sendTicket")}
                </Button>
              </div>
            </form>
          )}

          {view === "thread" && !activeTicket && (
            <ChatAwaitingDots label={t("common.loading")} />
          )}

          {view === "thread" && activeTicket && (
            <>
              <div className="flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
                {!isAdminStartedThread(activeTicket.message) && (
                  <div className="flex flex-col items-end">
                    <div className="max-w-[85%] rounded-lg bg-brand-champagne p-2.5 text-white sm:max-w-[80%]">
                      <p className="break-words text-sm">{activeTicket.message}</p>
                    </div>
                    <span className="mt-1 text-xs text-brand-champagne">
                      {formatTime(activeTicket.createdAt)}
                    </span>
                  </div>
                )}

                {threadReplies(activeTicket).map((reply) => {
                  if (reply.isSystem) {
                    return (
                      <div
                        key={reply.id}
                        className="mx-auto flex max-w-[95%] items-start gap-2 rounded-md border border-brand-champagne/20 bg-[#f7f5f2] px-3 py-2 text-center dark:border-white/10 dark:bg-white/5"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-champagne dark:text-brand-sweet-bianca" />
                        <p className="text-xs text-[#211f1c] dark:text-white/80">
                          {reply.body}
                        </p>
                      </div>
                    );
                  }
                  const fromCustomer = reply.fromAdmin === false;
                  return (
                    <div
                      key={reply.id}
                      className={cn(
                        "flex flex-col",
                        fromCustomer ? "items-end" : "items-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] rounded-lg p-2.5 text-sm sm:max-w-[80%]",
                          fromCustomer
                            ? "bg-brand-champagne text-white"
                            : "bg-[#f0ebe6] text-[#211f1c] dark:bg-white/10 dark:text-white"
                        )}
                      >
                        <p className="break-words">{reply.body}</p>
                      </div>
                      <span className="mt-1 text-xs text-brand-champagne">
                        {fromCustomer
                          ? formatTime(reply.createdAt)
                          : `${t("chat.admin")} · ${formatTime(reply.createdAt)}`}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {activeTicket.status === "CLOSED" ? (
                <div className="space-y-2 border-t border-brand-champagne/15 p-3 dark:border-white/10">
                  <p className="text-center text-xs text-brand-champagne">
                    {t("chat.closedReadOnly")}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      onClick={startCompose}
                      className="flex-1 gap-1.5 bg-brand-champagne text-white hover:bg-brand-champagne-dark"
                    >
                      <Plus className="h-4 w-4" />
                      {t("chat.newTicket")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={(e) => handleDeleteTicket(e, activeTicket.id)}
                      className="gap-1.5 border-brand-champagne/30 text-brand-champagne"
                      aria-label={t("chat.deleteTicket")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSend}
                  className="border-t border-brand-champagne/15 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-[#211f1c]"
                >
                  {error && (
                    <p className="mb-2 text-xs text-red-600 dark:text-red-400">
                      {error}
                    </p>
                  )}
                  <p className="mb-2 text-[11px] text-brand-champagne">
                    {t("chat.closeWindowHint")}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => {
                        setNewMessage(e.target.value);
                        setError(null);
                      }}
                      placeholder={t("chat.placeholder")}
                      className="flex-1 rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] placeholder:text-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                      disabled={isSending}
                    />
                    <Button
                      type="submit"
                      disabled={!newMessage.trim() || isSending}
                      className="h-[38px] flex-shrink-0 bg-brand-champagne px-3 text-white hover:bg-brand-champagne-dark"
                    >
                      {isSending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </>
  );

  if (liftAboveAuth && typeof document !== "undefined") {
    return createPortal(widget, document.body);
  }

  return widget;
}
