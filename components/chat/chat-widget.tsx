"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useSession } from "next-auth/react";
import { useRouter, usePathname } from "next/navigation";
import { MessageCircle, X, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import { hasStoredConsent } from "@/lib/cookie-consent";
import { HOME_ENTRY_LOADER_COMPLETE_EVENT } from "@/lib/home-entry-loader";
import { cn } from "@/lib/utils";

interface ChatReply {
  id: string;
  body: string;
  createdAt: string;
}

interface ChatMessage {
  id: string;
  message: string;
  adminResponse?: string | null;
  createdAt: string;
  readByAdmin: boolean;
  readAt?: string | null;
  replies?: ChatReply[];
  user: {
    name: string | null;
    email: string;
  };
}

function getAdminReplies(msg: ChatMessage): ChatReply[] {
  if (msg.replies && msg.replies.length > 0) return msg.replies;
  if (msg.adminResponse) {
    return [
      {
        id: `${msg.id}-legacy`,
        body: msg.adminResponse,
        createdAt: msg.readAt || msg.createdAt,
      },
    ];
  }
  return [];
}

const OPEN_POLL_MS = 8000;
const CLOSED_POLL_MS = 30000;

export function ChatWidget() {
  const { data: session, status } = useSession();
  const { t, language } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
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
    if (typeof window === "undefined" || !session?.user?.id) return {} as Record<string, number>;
    const key = `chat_viewed_reply_counts_${session.user.id}`;
    try {
      const stored = localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as Record<string, number>) : {};
    } catch {
      return {};
    }
  }, [session?.user?.id]);

  const markMessagesAsViewed = useCallback(
    (messagesList: ChatMessage[]) => {
      if (typeof window === "undefined" || !session?.user?.id || messagesList.length === 0) return;
      const key = `chat_viewed_reply_counts_${session.user.id}`;
      const viewed = getViewedReplyCounts();
      messagesList.forEach((msg) => {
        viewed[msg.id] = getAdminReplies(msg).length;
      });
      localStorage.setItem(key, JSON.stringify(viewed));
    },
    [session?.user?.id, getViewedReplyCounts]
  );

  const isAdmin = session?.user?.role === "ADMIN";
  const shouldHide =
    pathname?.startsWith("/admin") ||
    pathname === "/salons" ||
    pathname === "/coming-soon" ||
    isAdmin ||
    false;
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const liftAboveAuth = isAuthPage && isMobile;

  const fetchMessages = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!session) return;
      if (opts?.silent && isSendingRef.current) return;

      const silent = opts?.silent === true;
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }

      try {
        const res = await fetch("/api/chat?limit=50&sortField=createdAt&sortDirection=asc");
        if (res.ok) {
          const data = await res.json();
          const messagesList: ChatMessage[] = Array.isArray(data)
            ? data
            : data.messages || [];
          setMessages((prev) => {
            const temps = prev.filter((m) => m.id.startsWith("temp-"));
            if (temps.length === 0) return messagesList;
            return [...messagesList, ...temps];
          });

          if (isOpenRef.current) {
            markMessagesAsViewed(messagesList);
            setUnreadCount(0);
          }
        } else if (!silent) {
          const errorData = await res.json().catch(() => ({ error: null }));
          const errorMessage =
            errorData.error ||
            t("chat.fetchFailedWithStatus", { status: String(res.status) });
          setError(errorMessage);
          console.error("Failed to fetch messages:", errorMessage, res.status);
        }
      } catch (err) {
        if (!silent) {
          const errorMessage = err instanceof Error ? err.message : t("chat.fetchFailed");
          setError(errorMessage);
          console.error("Failed to fetch messages:", err);
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [session, t, markMessagesAsViewed]
  );

  const fetchUnreadCount = useCallback(async () => {
    if (!session || isOpenRef.current || shouldHide) return;

    try {
      const res = await fetch("/api/chat?limit=50&sortField=createdAt&sortDirection=desc");
      if (res.ok) {
        const data = await res.json();
        const messagesList: ChatMessage[] = Array.isArray(data)
          ? data
          : data.messages || [];
        const viewed = getViewedReplyCounts();
        const unread = messagesList.filter((msg) => {
          const replyCount = getAdminReplies(msg).length;
          if (replyCount === 0) return false;
          return replyCount > (viewed[msg.id] || 0);
        }).length;
        setUnreadCount(unread);
      }
    } catch (err) {
      console.error("Failed to fetch unread count:", err);
    }
  }, [session, shouldHide, getViewedReplyCounts]);

  // Initial load + poll while open
  useEffect(() => {
    if (!isOpen || !session || shouldHide) return;

    fetchMessages({ silent: messages.length > 0 });
    const interval = setInterval(() => fetchMessages({ silent: true }), OPEN_POLL_MS);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run on open/session; avoid reset on messages change
  }, [isOpen, session, shouldHide, fetchMessages]);

  useEffect(() => {
    if (isOpen && messages.length > 0 && !shouldHide) {
      markMessagesAsViewed(messages);
      setUnreadCount(0);
    }
  }, [isOpen, messages, shouldHide, markMessagesAsViewed]);

  useEffect(() => {
    if (isOpen && !shouldHide) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, shouldHide]);

  useEffect(() => {
    if (isOpen && !shouldHide) {
      setUnreadCount(0);
    }
  }, [isOpen, shouldHide]);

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
      window.removeEventListener(HOME_ENTRY_LOADER_COMPLETE_EVENT, syncCookieBannerState);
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

  // Lock body scroll on mobile when chat is open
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
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    if (session && !shouldHide) {
      setTimeout(() => {
        fetchUnreadCount();
      }, 100);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !session || isSending) return;

    const text = newMessage.trim();
    const tempId = `temp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      message: text,
      adminResponse: null,
      createdAt: new Date().toISOString(),
      readByAdmin: false,
      replies: [],
      user: {
        name: session.user?.name ?? null,
        email: session.user?.email ?? "",
      },
    };

    setNewMessage("");
    setError(null);
    setIsSending(true);
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      if (res.ok) {
        const created = await res.json();
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...created, user: created.user || optimistic.user } : m))
        );
        // Soft sync in background
        void fetchMessages({ silent: true });
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setNewMessage(text);
        const errorData = await res.json().catch(() => ({ error: null }));
        const errorMessage =
          errorData.error ||
          t("chat.sendFailedWithStatus", { status: String(res.status) });
        setError(errorMessage);
        console.error("Failed to send message:", errorMessage, res.status);
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setNewMessage(text);
      const errorMessage = err instanceof Error ? err.message : t("chat.sendFailed");
      setError(errorMessage);
      console.error("Failed to send message:", err);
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

  const widget = (
    <>
      {!isOpen && (
        <button
          onClick={handleOpen}
          data-chat-widget="trigger"
          className={cn(
            "fixed bottom-4 right-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#857D71] text-white shadow-lg transition-all hover:bg-[#6d685f] hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#857D71] focus:ring-offset-2 sm:bottom-6 sm:right-6",
            liftAboveAuth ? "z-[10050]" : "z-[9999]"
          )}
          aria-label={t("chat.open")}
        >
          <MessageCircle className="h-6 w-6" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white shadow-lg animate-pulse">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      )}

      {isOpen && (
        <div
          data-chat-widget="panel"
          className={cn(
            "fixed flex flex-col bg-white shadow-2xl dark:bg-gray-800",
            // Mobile: full viewport from top
            "inset-0 h-[100dvh] w-screen rounded-none",
            // Desktop: floating panel
            "lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[480px] lg:w-[400px] lg:rounded-lg",
            liftAboveAuth ? "z-[10050]" : "z-[9999]"
          )}
        >
          <div className="flex items-center justify-between border-b border-gray-200 bg-[#857D71] p-3 text-white sm:p-4 lg:rounded-t-lg">
            <div className="min-w-0 flex-1 pr-2">
              <h3 className="text-sm font-semibold sm:text-base">{t("chat.title")}</h3>
              <p className="hidden text-xs text-white/80 sm:block">{t("chat.subtitle")}</p>
            </div>
            <button
              onClick={handleClose}
              className="flex-shrink-0 rounded p-1 transition-colors hover:bg-[#6d685f]"
              aria-label={t("chat.close")}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3 sm:space-y-4 sm:p-4">
            {isLoading && messages.length === 0 ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
              </div>
            ) : messages.length === 0 ? (
              <div className="flex h-full items-center justify-center px-4 text-gray-500 dark:text-gray-400">
                <p className="text-center text-sm sm:text-base">
                  {t("chat.emptyLine1")} <br />
                  {t("chat.emptyStart")}
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="space-y-2">
                  <div className="flex flex-col items-end">
                    <div
                      className={cn(
                        "max-w-[85%] rounded-lg bg-blue-600 p-2.5 text-white sm:max-w-[80%] sm:p-3",
                        msg.id.startsWith("temp-") && "opacity-70"
                      )}
                    >
                      <p className="break-words text-sm">{msg.message}</p>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span>{formatTime(msg.createdAt)}</span>
                    </div>
                  </div>

                  {getAdminReplies(msg).map((reply) => (
                    <div key={reply.id} className="flex flex-col items-start">
                      <div className="max-w-[85%] rounded-lg bg-gray-100 p-2.5 text-gray-900 dark:bg-gray-700 dark:text-gray-100 sm:max-w-[80%] sm:p-3">
                        <p className="break-words text-sm">{reply.body}</p>
                      </div>
                      <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {t("chat.admin")} · {formatTime(reply.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="border-t border-gray-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-gray-700 dark:bg-gray-800 sm:p-4"
          >
            {error && (
              <div className="mb-2 rounded-lg border border-red-200 bg-red-50 p-2 dark:border-red-800 dark:bg-red-900/20">
                <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => {
                  setNewMessage(e.target.value);
                  setError(null);
                }}
                placeholder={t("chat.placeholder")}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:placeholder:text-gray-400 sm:px-4 sm:text-sm"
                disabled={isSending}
              />
              <Button
                type="submit"
                disabled={!newMessage.trim() || isSending}
                className="h-[38px] flex-shrink-0 bg-[#857D71] px-3 text-white hover:bg-[#6d685f] sm:h-auto sm:px-4"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </form>
        </div>
      )}
    </>
  );

  if (liftAboveAuth && typeof document !== "undefined") {
    return createPortal(widget, document.body);
  }

  return widget;
}
