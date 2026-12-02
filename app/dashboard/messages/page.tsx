"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import {
  CHAT_TICKET_SUBJECTS,
  isAdminStartedThread,
  type ChatTicketSubjectValue,
} from "@/lib/chat";
import { cn } from "@/lib/utils";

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
  adminResponse: string | null;
  readByAdmin: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt?: string;
  subject?: string;
  status?: "OPEN" | "CLOSED";
  replies?: ChatReply[];
  user: { id: string; email: string; name: string | null };
}

function threadReplies(ticket: ChatTicket): ChatReply[] {
  if (ticket.replies?.length) return ticket.replies;
  if (ticket.adminResponse) {
    return [
      {
        id: `${ticket.id}-legacy`,
        body: ticket.adminResponse,
        createdAt: ticket.readAt || ticket.createdAt,
        fromAdmin: true,
      },
    ];
  }
  return [];
}

export default function CustomerMessagesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { t, language } = useLanguage();
  const [tickets, setTickets] = useState<ChatTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<ChatTicket | null>(null);
  const [composing, setComposing] = useState(false);
  const [subject, setSubject] =
    useState<ChatTicketSubjectValue>("ORDERS_SHIPPING");
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const subjectLabel = (s?: string) =>
    t(`chat.subjects.${s || "OTHER"}` as any) || s || "";

  const openTicket = tickets.find((x) => x.status !== "CLOSED");
  const showDetail = Boolean(selected || composing);

  const fetchTickets = async () => {
    try {
      const res = await fetch(
        "/api/chat?limit=50&sortField=updatedAt&sortDirection=desc"
      );
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : data.messages || [];
        setTickets(list);
        if (selected) {
          const updated = list.find((m: ChatTicket) => m.id === selected.id);
          if (updated) setSelected(updated);
          else setSelected(null);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    else if (session) {
      fetchTickets();
      const interval = setInterval(fetchTickets, 30000);
      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, status, router]);

  async function send() {
    if (!text.trim() || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      const followUp = selected && selected.status !== "CLOSED" && !composing;
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          followUp
            ? { ticketId: selected!.id, message: text.trim() }
            : { subject, message: text.trim() }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t("chat.sendFailed"));
        if (data.openTicketId) {
          const tkt = tickets.find((x) => x.id === data.openTicketId);
          if (tkt) {
            setSelected(tkt);
            setComposing(false);
          }
        }
        return;
      }
      setText("");
      setComposing(false);
      await fetchTickets();
      const created = data.id ? data : data.message;
      if (created?.id) setSelected(created);
    } catch {
      setError(t("chat.sendFailed"));
    } finally {
      setIsSending(false);
    }
  }

  function startNew() {
    if (openTicket) {
      setSelected(openTicket);
      setComposing(false);
      setError(t("chat.alreadyOpenHint"));
      return;
    }
    setSelected(null);
    setComposing(true);
    setError(null);
  }

  function backToList() {
    setSelected(null);
    setComposing(false);
    setError(null);
  }

  async function deleteTicket(ticketId: string) {
    if (isDeleting) return;
    if (!confirm(t("chat.deleteTicketConfirm"))) return;
    setIsDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/${ticketId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t("chat.deleteTicketFailed"));
        return;
      }
      setTickets((prev) => prev.filter((x) => x.id !== ticketId));
      if (selected?.id === ticketId) {
        setSelected(null);
        setComposing(false);
      }
    } catch {
      setError(t("chat.deleteTicketFailed"));
    } finally {
      setIsDeleting(false);
    }
  }

  if (status === "loading" || isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-brand-champagne" />
      </div>
    );
  }

  if (!session) return null;

  return (
    <div className="space-y-5">
      <div
        className={cn(
          "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
          showDetail && "hidden lg:flex"
        )}
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
            {t("chat.myTickets")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne">{t("chat.subtitle")}</p>
        </div>
        <Button
          onClick={startNew}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-4 w-4" />
          {openTicket ? t("chat.continueOpen") : t("chat.newTicket")}
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* List — hidden on mobile when a thread/compose is open */}
        <div
          className={cn(
            "space-y-2 lg:col-span-2",
            showDetail && "hidden lg:block"
          )}
        >
          {tickets.length === 0 ? (
            <div className="rounded-md border border-brand-champagne/20 bg-white p-8 text-center dark:border-white/10 dark:bg-[#211f1c]">
              <MessageCircle className="mx-auto mb-2 h-8 w-8 text-brand-champagne/50" />
              <p className="text-sm text-brand-champagne">{t("chat.emptyLine1")}</p>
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
                  className={cn(
                    "rounded-md border bg-white dark:bg-[#211f1c]",
                    selected?.id === ticket.id
                      ? "border-pink-900 bg-brand-sweet-bianca/40 dark:bg-brand-sweet-bianca/10"
                      : "border-brand-champagne/20 dark:border-white/10"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(ticket);
                      setComposing(false);
                      setError(null);
                    }}
                    className="w-full p-3 text-left transition hover:border-pink-900/30"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-pink-900 dark:text-brand-sweet-bianca">
                        {subjectLabel(ticket.subject)}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          closed
                            ? "bg-brand-champagne/15 text-brand-champagne"
                            : "bg-pink-900 text-white"
                        )}
                      >
                        {closed ? t("chat.statusClosed") : t("chat.statusOpen")}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-sm text-[#211f1c] dark:text-white">
                      {preview}
                    </p>
                    <p className="mt-1 text-[11px] text-brand-champagne">
                      {new Date(
                        ticket.updatedAt || ticket.createdAt
                      ).toLocaleString(locale)}
                    </p>
                  </button>
                  {closed && (
                    <div className="flex justify-end border-t border-brand-champagne/10 px-3 py-1.5 dark:border-white/5">
                      <button
                        type="button"
                        onClick={() => void deleteTicket(ticket.id)}
                        disabled={isDeleting}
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

        {/* Detail — full width on mobile when open; always visible on desktop */}
        <div
          className={cn(
            "rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c] lg:col-span-3",
            !showDetail && "hidden lg:block"
          )}
        >
          {composing ? (
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={backToList}
                  className="rounded p-1 text-brand-champagne"
                  aria-label={t("chat.backToList")}
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h2 className="text-base font-semibold text-[#211f1c] dark:text-white">
                  {t("chat.newTicket")}
                </h2>
              </div>
              <h2 className="hidden text-base font-semibold text-[#211f1c] dark:text-white lg:block">
                {t("chat.newTicket")}
              </h2>
              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-brand-champagne">
                  {t("chat.chooseSubject")}
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {CHAT_TICKET_SUBJECTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSubject(s)}
                      className={cn(
                        "rounded-md border px-3 py-2 text-left text-sm",
                        subject === s
                          ? "border-pink-900 bg-pink-900 text-white"
                          : "border-brand-champagne/25 dark:border-white/10"
                      )}
                    >
                      {subjectLabel(s)}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                placeholder={t("chat.placeholder")}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              />
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button
                onClick={() => void send()}
                disabled={isSending || !text.trim()}
                className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {t("chat.sendTicket")}
              </Button>
            </div>
          ) : !selected ? (
            <div className="flex min-h-[320px] flex-col items-center justify-center gap-2 p-8 text-center text-brand-champagne">
              <MessageCircle className="h-8 w-8 opacity-50" />
              <p className="text-sm">{t("chat.selectTicket")}</p>
            </div>
          ) : (
            <div className="flex min-h-[320px] flex-col">
              <div className="border-b border-brand-champagne/15 px-5 py-3 dark:border-white/10">
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={backToList}
                    className="mt-0.5 rounded p-1 text-brand-champagne lg:hidden"
                    aria-label={t("chat.backToList")}
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-pink-900 dark:text-brand-sweet-bianca">
                      {subjectLabel(selected.subject)}
                    </p>
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {selected.status === "CLOSED"
                        ? t("chat.ticketClosed")
                        : t("chat.statusOpen")}
                    </p>
                  </div>
                  {selected.status === "CLOSED" && (
                    <button
                      type="button"
                      onClick={() => void deleteTicket(selected.id)}
                      disabled={isDeleting}
                      className="rounded p-1.5 text-brand-champagne"
                      aria-label={t("chat.deleteTicket")}
                      title={t("chat.deleteTicket")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {!isAdminStartedThread(selected.message) && (
                  <div className="flex justify-end">
                    <div className="max-w-[80%] rounded-lg bg-pink-900 px-3 py-2 text-sm text-white">
                      {selected.message}
                    </div>
                  </div>
                )}
                {threadReplies(selected).map((reply) =>
                  reply.isSystem ? (
                    <div
                      key={reply.id}
                      className="flex items-start gap-2 rounded-md border border-brand-champagne/20 bg-[#f7f5f2] px-3 py-2 text-xs dark:border-white/10 dark:bg-white/5"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-pink-900" />
                      {reply.body}
                    </div>
                  ) : (
                    <div
                      key={reply.id}
                      className={cn(
                        "flex",
                        reply.fromAdmin === false
                          ? "justify-end"
                          : "justify-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[80%] rounded-lg px-3 py-2 text-sm",
                          reply.fromAdmin === false
                            ? "bg-pink-900 text-white"
                            : "bg-[#f0ebe6] text-[#211f1c] dark:bg-white/10 dark:text-white"
                        )}
                      >
                        {reply.body}
                      </div>
                    </div>
                  )
                )}
              </div>
              {selected.status === "CLOSED" ? (
                <div className="space-y-2 border-t border-brand-champagne/15 p-4 dark:border-white/10">
                  <p className="text-center text-xs text-brand-champagne">
                    {t("chat.closedReadOnly")}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      onClick={startNew}
                      className="flex-1 gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
                    >
                      <Plus className="h-4 w-4" />
                      {t("chat.newTicket")}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void deleteTicket(selected.id)}
                      disabled={isDeleting}
                      className="gap-1.5 border-brand-champagne/30 text-brand-champagne"
                      aria-label={t("chat.deleteTicket")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="border-t border-brand-champagne/15 p-4 dark:border-white/10">
                  {error && (
                    <p className="mb-2 text-sm text-red-600">{error}</p>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={t("chat.placeholder")}
                      className="flex-1 rounded-md border border-brand-champagne/25 px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void send();
                        }
                      }}
                    />
                    <Button
                      onClick={() => void send()}
                      disabled={isSending || !text.trim()}
                      className="bg-pink-900 text-white hover:bg-pink-950"
                    >
                      {isSending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
