"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { MessageCircle, Send, CheckCheck, Loader2, Search, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown, Filter, Plus, X, UserPlus, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast, handleApiError } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";
import {
  CHAT_TICKET_SUBJECTS,
  isAdminStartedThread,
  ticketParty,
  type ChatTicketSubjectValue,
} from "@/lib/chat";

interface ChatReply {
  id: string;
  body: string;
  createdAt: string;
  fromAdmin?: boolean;
  isSystem?: boolean;
}

interface ChatMessage {
  id: string;
  message: string;
  adminResponse: string | null;
  readByAdmin: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt?: string;
  subject?: string;
  status?: "OPEN" | "CLOSED";
  channel?: "CHAT" | "CONTACT";
  guestName?: string | null;
  guestEmail?: string | null;
  userId?: string | null;
  assignedToId?: string | null;
  assignedTo?: { id: string; name: string | null; email: string } | null;
  replies?: ChatReply[];
  user?: {
    id: string;
    email: string;
    name: string | null;
  } | null;
}

function partyOf(message: ChatMessage) {
  return ticketParty(message);
}

function getAdminReplies(message: ChatMessage): ChatReply[] {
  if (message.replies && message.replies.length > 0) return message.replies;
  if (message.adminResponse) {
    return [
      {
        id: `${message.id}-legacy`,
        body: message.adminResponse,
        createdAt: message.readAt || message.createdAt,
        fromAdmin: true,
      },
    ];
  }
  return [];
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type FilterType = "all" | "unread" | "replied" | "not_replied" | "open" | "closed";
type SortField = "updatedAt" | "createdAt" | "user" | "readByAdmin";
type SortDirection = "asc" | "desc";

type CustomerOption = {
  id: string;
  email: string;
  name: string | null;
};

type AdminOption = { id: string; name: string | null; email: string };

export default function AdminMessagesPage() {
  const { t, language } = useLanguage();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [responseText, setResponseText] = useState("");
  const [isResponding, setIsResponding] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isMarkingRead, setIsMarkingRead] = useState<string | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);

  // New admin-initiated conversation
  const [showNewChat, setShowNewChat] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerResults, setCustomerResults] = useState<CustomerOption[]>([]);
  const [isSearchingCustomers, setIsSearchingCustomers] = useState(false);
  const [newChatUser, setNewChatUser] = useState<CustomerOption | null>(null);
  const [newChatText, setNewChatText] = useState("");
  const [newChatSubject, setNewChatSubject] =
    useState<ChatTicketSubjectValue>("OTHER");
  const [isStartingChat, setIsStartingChat] = useState(false);
  const [showRouting, setShowRouting] = useState(false);
  const [routing, setRouting] = useState<Record<string, string[]>>({});
  const [admins, setAdmins] = useState<AdminOption[]>([]);
  const [savingRouting, setSavingRouting] = useState(false);
  
  // Search, filter, sort, pagination
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<FilterType>("open");
  const [queue, setQueue] = useState<"all" | "mine">("mine");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [channelFilter, setChannelFilter] = useState<"all" | "CHAT" | "CONTACT">(
    "all"
  );
  const [sortField, setSortField] = useState<SortField>("updatedAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(25);

  const subjectLabel = (s?: string) =>
    t(`chat.subjects.${s || "OTHER"}` as any) || s || "";
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
  });

  const scrollThreadToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = threadRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  const fetchMessages = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: entriesPerPage.toString(),
        sortField: sortField,
        sortDirection: sortDirection,
        filter: filter,
        queue,
      });
      
      if (searchQuery.trim()) {
        params.append("search", searchQuery.trim());
      }
      if (subjectFilter !== "all") {
        params.append("subject", subjectFilter);
      }
      if (channelFilter !== "all") {
        params.append("channel", channelFilter);
      }

      const res = await fetch(`/api/chat?${params.toString()}`);
      const data = await res.json();
      
      if (res.ok) {
        setMessages(data.messages || []);
        setPagination(data.pagination || pagination);
        
        // Keep selection in sync without re-filling the compose box
        setSelectedMessage((prev) => {
          if (!prev) return null;
          const updated = data.messages?.find((m: ChatMessage) => m.id === prev.id);
          return updated || prev;
        });
      } else {
        throw { response: res, error: data.error };
      }
    } catch (error) {
      console.error("Failed to fetch messages:", error);
      handleApiError(error, "load messages");
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    entriesPerPage,
    searchQuery,
    filter,
    sortField,
    sortDirection,
    queue,
    subjectFilter,
    channelFilter,
  ]);

  useEffect(() => {
    fetchMessages();
    // Refresh messages every 30 seconds
    const interval = setInterval(fetchMessages, 30000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  const loadRouting = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/chat-routing");
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setRouting(data.routing || {});
        setAdmins(data.admins || []);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void loadRouting();
  }, [loadRouting]);

  useEffect(() => {
    if (selectedMessage) scrollThreadToBottom();
  }, [
    selectedMessage?.id,
    selectedMessage?.replies?.length,
    selectedMessage?.adminResponse,
    scrollThreadToBottom,
  ]);

  useEffect(() => {
    if (!showNewChat) return;
    const timer = window.setTimeout(async () => {
      setIsSearchingCustomers(true);
      try {
        const params = new URLSearchParams({ limit: "30" });
        if (customerSearch.trim()) params.set("q", customerSearch.trim());
        const res = await fetch(`/api/admin/emails/recipients?${params}`);
        if (res.ok) {
          const data = await res.json();
          setCustomerResults(Array.isArray(data.users) ? data.users : []);
        }
      } catch {
        setCustomerResults([]);
      } finally {
        setIsSearchingCustomers(false);
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [customerSearch, showNewChat]);

  const handleMarkAsRead = async (messageId: string) => {
    if (isMarkingRead) return;
    setIsMarkingRead(messageId);
    try {
      const res = await fetch(`/api/chat/${messageId}`, {
        method: "PUT",
      });
      if (res.ok) {
        const updated = await res.json();
        toast(t("toasts.messageMarkedRead"), "success");
        await fetchMessages();
        if (selectedMessage?.id === messageId) {
          setSelectedMessage(updated);
        }
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to mark as read:", error);
      handleApiError(error, "mark message as read");
    } finally {
      setIsMarkingRead(null);
    }
  };

  const handleRespond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMessage || !responseText.trim() || isResponding) return;

    setIsResponding(true);
    try {
      const res = await fetch(`/api/chat/${selectedMessage.id}/respond`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminResponse: responseText }),
      });

      if (res.ok) {
        const updated = await res.json();
        setResponseText("");
        setSelectedMessage(updated);
        setSortField("updatedAt");
        setSortDirection("desc");
        setCurrentPage(1);
        // Optimistic: move thread to top of current list
        setMessages((prev) => {
          const rest = prev.filter((m) => m.id !== updated.id);
          return [updated, ...rest];
        });
        toast(t("messages.responseSent"), "success");
        scrollThreadToBottom();
        await fetchMessages();
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to respond:", error);
      handleApiError(error, "send response");
    } finally {
      setIsResponding(false);
    }
  };

  const handleSelectMessage = (message: ChatMessage) => {
    setSelectedMessage(message);
    setResponseText("");
    scrollThreadToBottom();
    if (!message.readByAdmin) {
      handleMarkAsRead(message.id);
    }
  };

  const handleCloseTicket = async () => {
    if (!selectedMessage || selectedMessage.status === "CLOSED" || isClosing) return;
    if (!confirm(t("messages.closeTicketConfirm"))) return;
    setIsClosing(true);
    try {
      const res = await fetch(`/api/chat/${selectedMessage.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw { response: res, error: data.error };
      setSelectedMessage(data);
      toast(t("messages.ticketClosed"), "success");
      await fetchMessages();
    } catch (error) {
      handleApiError(error, "close ticket");
    } finally {
      setIsClosing(false);
    }
  };

  const handleSaveRouting = async () => {
    setSavingRouting(true);
    try {
      const res = await fetch("/api/admin/chat-routing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routing }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw { response: res, error: data.error };
      setRouting(data.routing || routing);
      toast(t("messages.routingSaved"), "success");
      setShowRouting(false);
    } catch (error) {
      handleApiError(error, "save routing");
    } finally {
      setSavingRouting(false);
    }
  };

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatUser || !newChatText.trim() || isStartingChat) return;
    setIsStartingChat(true);
    try {
      const res = await fetch("/api/chat/admin-start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: newChatUser.id,
          message: newChatText.trim(),
          subject: newChatSubject,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw { response: res, error: data.error };
      }
      setShowNewChat(false);
      setNewChatUser(null);
      setNewChatText("");
      setCustomerSearch("");
      setSortField("updatedAt");
      setSortDirection("desc");
      setCurrentPage(1);
      setSelectedMessage(data);
      setResponseText("");
      toast(t("messages.newChatSent"), "success");
      await fetchMessages();
      scrollThreadToBottom();
    } catch (error) {
      console.error("Failed to start chat:", error);
      handleApiError(error, "start chat");
    } finally {
      setIsStartingChat(false);
    }
  };

  const threadPreview = (message: ChatMessage) => {
    if (isAdminStartedThread(message.message)) {
      return message.adminResponse || t("messages.adminStartedPreview");
    }
    return message.message;
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleFilterChange = (newFilter: FilterType) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
    setCurrentPage(1);
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="ml-1 h-4 w-4 text-brand-champagne" />;
    }
    return sortDirection === "asc"
      ? <ArrowUp className="ml-1 h-4 w-4 text-pink-900" />
      : <ArrowDown className="ml-1 h-4 w-4 text-pink-900" />;
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const unreadCount = pagination.total > 0 
    ? messages.filter((m) => !m.readByAdmin).length 
    : 0;

  const totalUnread = filter === "unread" ? pagination.total : unreadCount;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("messages.ticketsTitle")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {totalUnread > 0 && (
              <span className="font-medium text-pink-900 dark:text-brand-sweet-bianca">
                {totalUnread} {totalUnread !== 1 ? t("messages.unreadMessagesPlural") : t("messages.unreadMessages")}
              </span>
            )}
            {totalUnread === 0 && pagination.total > 0 && t("messages.allMessagesRead")}
            {pagination.total === 0 && !isLoading && t("messages.noMessages")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowRouting(true)}
            className="border-brand-champagne/30"
          >
            {t("messages.teamRouting")}
          </Button>
          <Button
            type="button"
            onClick={() => setShowNewChat(true)}
            className="inline-flex items-center gap-2 bg-pink-900 text-white hover:bg-pink-950"
          >
            <Plus className="h-4 w-4" />
            {t("messages.newChat")}
          </Button>
        </div>
      </div>

      {showRouting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-md border border-brand-champagne/25 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#211f1c] dark:text-white">
                  {t("messages.teamRouting")}
                </h2>
                <p className="text-sm text-brand-champagne">{t("messages.teamRoutingHint")}</p>
              </div>
              <button type="button" onClick={() => setShowRouting(false)} className="p-1.5 text-brand-champagne">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              {CHAT_TICKET_SUBJECTS.map((subj) => (
                <div key={subj} className="rounded-md border border-brand-champagne/20 p-3 dark:border-white/10">
                  <p className="mb-2 text-sm font-medium text-[#211f1c] dark:text-white">
                    {subjectLabel(subj)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {admins.map((admin) => {
                      const selected = (routing[subj] || []).includes(admin.id);
                      return (
                        <button
                          key={admin.id}
                          type="button"
                          onClick={() => {
                            setRouting((prev) => {
                              const cur = new Set(prev[subj] || []);
                              if (cur.has(admin.id)) cur.delete(admin.id);
                              else cur.add(admin.id);
                              return { ...prev, [subj]: Array.from(cur) };
                            });
                          }}
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            selected
                              ? "bg-pink-900 text-white"
                              : "bg-brand-champagne/15 text-brand-champagne"
                          }`}
                        >
                          {admin.name || admin.email}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowRouting(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                type="button"
                onClick={() => void handleSaveRouting()}
                disabled={savingRouting}
                className="bg-pink-900 text-white hover:bg-pink-950"
              >
                {savingRouting ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-lg rounded-md border border-brand-champagne/25 bg-white p-6 shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">
                {t("messages.newChatTitle")}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setShowNewChat(false);
                  setNewChatUser(null);
                  setNewChatText("");
                  setCustomerSearch("");
                }}
                className="rounded-full p-1.5 text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/50 hover:text-brand-black"
                aria-label="close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleStartChat} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#211f1c] dark:text-white">
                  {t("chat.chooseSubject")}
                </label>
                <select
                  value={newChatSubject}
                  onChange={(e) =>
                    setNewChatSubject(e.target.value as ChatTicketSubjectValue)
                  }
                  className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
                >
                  {CHAT_TICKET_SUBJECTS.map((s) => (
                    <option key={s} value={s}>
                      {subjectLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#211f1c] dark:text-white">
                  {t("messages.newChatCustomer")}
                </label>
                {newChatUser ? (
                  <div className="flex items-center justify-between rounded-md border border-brand-champagne/25 bg-[#f7f5f2] px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5">
                    <span className="truncate text-[#211f1c] dark:text-white">
                      {newChatUser.name ? `${newChatUser.name} · ` : ""}
                      {newChatUser.email}
                    </span>
                    <button
                      type="button"
                      onClick={() => setNewChatUser(null)}
                      className="ml-2 text-brand-champagne hover:text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
                      <Input
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder={t("messages.newChatSearch")}
                        className="border-brand-champagne/25 pl-10 focus-visible:ring-brand-sweet-bianca/80"
                      />
                    </div>
                    <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-md border border-brand-champagne/20 p-2 dark:border-white/10">
                      {isSearchingCustomers && (
                        <p className="px-2 py-1 text-xs text-brand-champagne">{t("common.loading")}</p>
                      )}
                      {!isSearchingCustomers && customerResults.length === 0 && (
                        <p className="px-2 py-1 text-xs text-brand-champagne">{t("messages.newChatNoCustomers")}</p>
                      )}
                      {customerResults.map((user) => (
                        <button
                          key={user.id}
                          type="button"
                          onClick={() => setNewChatUser(user)}
                          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium text-[#211f1c] dark:text-white">
                              {user.name || t("admin.emails.noName")}
                            </span>
                            <span className="block truncate text-xs text-brand-champagne">{user.email}</span>
                          </span>
                          <UserPlus className="h-4 w-4 shrink-0 text-pink-900" />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#211f1c] dark:text-white">
                  {t("messages.newChatMessage")}
                </label>
                <Textarea
                  value={newChatText}
                  onChange={(e) => setNewChatText(e.target.value)}
                  rows={5}
                  placeholder={t("messages.typeResponse")}
                  disabled={isStartingChat}
                  className="border-brand-champagne/25 focus-visible:ring-brand-sweet-bianca/80"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="border-brand-champagne/30"
                  onClick={() => {
                    setShowNewChat(false);
                    setNewChatUser(null);
                    setNewChatText("");
                  }}
                  disabled={isStartingChat}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={!newChatUser || !newChatText.trim() || isStartingChat}
                  className="bg-brand-black text-white hover:bg-pink-900"
                >
                  {isStartingChat ? t("common.loading") : t("messages.newChatSend")}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="rounded-md border border-brand-champagne/20 bg-white p-4 shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="flex-1">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
              <Input
                type="text"
                placeholder={t("messages.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="border-brand-champagne/25 pl-10 focus-visible:ring-brand-sweet-bianca/80"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-brand-champagne" />
            <select
              value={queue}
              onChange={(e) => {
                setQueue(e.target.value as "all" | "mine");
                setCurrentPage(1);
              }}
              className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <option value="mine">{t("messages.queueMine")}</option>
              <option value="all">{t("messages.queueAll")}</option>
            </select>
            <select
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <option value="all">{t("messages.allSubjects")}</option>
              {CHAT_TICKET_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {subjectLabel(s)}
                </option>
              ))}
            </select>
            <select
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value as "all" | "CHAT" | "CONTACT");
                setCurrentPage(1);
              }}
              className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <option value="all">{t("messages.allChannels")}</option>
              <option value="CHAT">{t("messages.channelChat")}</option>
              <option value="CONTACT">{t("messages.channelContact")}</option>
            </select>
            <select
              value={filter}
              onChange={(e) => handleFilterChange(e.target.value as FilterType)}
              className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <option value="open">{t("messages.filterOpen")}</option>
              <option value="closed">{t("messages.filterClosed")}</option>
              <option value="all">{t("messages.allMessages")}</option>
              <option value="unread">{t("messages.unread")}</option>
              <option value="replied">{t("messages.replied")}</option>
              <option value="not_replied">{t("messages.notReplied")}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs uppercase tracking-[0.12em] text-brand-champagne">Sort</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSort("updatedAt")}
              className="flex items-center gap-1 border-brand-champagne/30"
            >
              {t("messages.sortActivity")} {getSortIcon("updatedAt")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSort("createdAt")}
              className="flex items-center gap-1 border-brand-champagne/30"
            >
              {t("messages.sortDate")} {getSortIcon("createdAt")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSort("user")}
              className="flex items-center gap-1 border-brand-champagne/30"
            >
              {t("messages.sortUser")} {getSortIcon("user")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSort("readByAdmin")}
              className="flex items-center gap-1 border-brand-champagne/30"
            >
              {t("messages.sortStatus")} {getSortIcon("readByAdmin")}
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col overflow-hidden rounded-md border border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] lg:col-span-1">
          <div className="border-b border-brand-champagne/15 bg-[#f7f5f2] p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <h2 className="font-semibold tracking-tight text-[#211f1c] dark:text-white">
              {t("messages.title")} ({pagination.total})
            </h2>
          </div>
          <div className="max-h-[600px] flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center gap-3 p-8">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
              </div>
            ) : messages.length === 0 ? (
              <div className="p-8 text-center text-brand-champagne">
                <MessageCircle className="mx-auto mb-4 h-12 w-12 opacity-50" />
                <p>{t("messages.noMessages")}</p>
                {searchQuery && (
                  <p className="mt-2 text-xs">{t("common.tryAdjustingSearch")}</p>
                )}
              </div>
            ) : (
              <div className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                {messages.map((message) => {
                  const party = partyOf(message);
                  const initial = (
                    party.name ||
                    party.email ||
                    "?"
                  )
                    .charAt(0)
                    .toUpperCase();
                  return (
                  <button
                    key={message.id}
                    type="button"
                    onClick={() => handleSelectMessage(message)}
                    className={`flex min-h-[120px] w-full flex-col p-4 text-left transition-colors ${
 selectedMessage?.id === message.id
 ? "border-l-4 border-pink-900 bg-brand-sweet-bianca/45 dark:bg-brand-sweet-bianca/15"
 : ""
 } ${
 !message.readByAdmin && selectedMessage?.id !== message.id
 ? "bg-[#faf8f6] dark:bg-white/[0.02]"
 : ""
 }`}
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-pink-900 text-xs font-semibold text-white">
                          {initial}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-[#211f1c] dark:text-white">
                            {party.name || party.email || "—"}
                          </p>
                          <p className="truncate text-xs text-brand-champagne">
                            {subjectLabel(message.subject)}
                            {" · "}
                            {message.channel === "CONTACT"
                              ? t("messages.channelContact")
                              : t("messages.channelChat")}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          message.status === "CLOSED"
                            ? "bg-brand-champagne/20 text-brand-champagne"
                            : "bg-pink-900 text-white"
                        }`}
                      >
                        {message.status === "CLOSED"
                          ? t("chat.statusClosed")
                          : t("chat.statusOpen")}
                      </span>
                    </div>
                    <p className="mb-2 line-clamp-2 flex-1 text-sm text-[#514c45] dark:text-white/70">
                      {threadPreview(message)}
                    </p>
                    <div className="mt-auto flex items-center justify-between">
                      <span className="text-xs text-brand-champagne">
                        {formatTime(message.updatedAt || message.createdAt)}
                      </span>
                      {!message.readByAdmin && message.status !== "CLOSED" ? (
                        <span className="h-2 w-2 rounded-full bg-pink-900" />
                      ) : (
                        <CheckCheck className="h-3.5 w-3.5 text-pink-900" />
                      )}
                    </div>
                  </button>
                  );
                })}
              </div>
            )}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-brand-champagne/15 bg-[#f7f5f2] p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="text-sm text-brand-champagne">
                {t("table.page")} {pagination.page} {t("table.of")} {pagination.totalPages} ({pagination.total} {t("table.results")})
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1 || isLoading}
                  className="border-brand-champagne/30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={currentPage === pagination.totalPages || isLoading}
                  className="border-brand-champagne/30"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="flex h-[600px] flex-col overflow-hidden rounded-md border border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] lg:col-span-2">
          {selectedMessage ? (
            <div className="flex h-full min-h-0 flex-col">
              <div className="border-b border-brand-champagne/15 bg-[#f7f5f2] p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
                {(() => {
                  const party = partyOf(selectedMessage);
                  const initial = (party.name || party.email || "?").charAt(0).toUpperCase();
                  return (
                <>
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-pink-900 text-sm font-semibold text-white">
                      {initial}
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">
                        {party.name || party.email || "—"}
                      </h3>
                      {party.email ? (
                        <a
                          href={`mailto:${party.email}`}
                          className="text-sm text-brand-champagne underline-offset-2 hover:underline"
                        >
                          {party.email}
                        </a>
                      ) : (
                        <p className="text-sm text-brand-champagne">—</p>
                      )}
                    </div>
                  </div>
                  {!selectedMessage.readByAdmin && (
                    <Button
                      onClick={() => handleMarkAsRead(selectedMessage.id)}
                      disabled={isMarkingRead === selectedMessage.id}
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-2 border-brand-champagne/30"
                    >
                      {isMarkingRead === selectedMessage.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCheck className="h-4 w-4" />
                          {t("messages.markAsRead")}
                        </>
                      )}
                    </Button>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-brand-champagne">
                  <span className="rounded-full bg-pink-900 px-2 py-0.5 font-medium text-white">
                    {subjectLabel(selectedMessage.subject)}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-medium ${
                      selectedMessage.channel === "CONTACT"
                        ? "bg-[#211f1c] text-white"
                        : "bg-brand-champagne/25 text-[#211f1c]"
                    }`}
                  >
                    {selectedMessage.channel === "CONTACT"
                      ? t("messages.channelContact")
                      : t("messages.channelChat")}
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 font-medium text-[#211f1c] ring-1 ring-brand-champagne/25">
                    {party.hasAccount
                      ? t("messages.accountLinked")
                      : t("messages.guestContact")}
                  </span>
                  <span>{t("messages.sent")}: {formatTime(selectedMessage.createdAt)}</span>
                  {selectedMessage.assignedTo && (
                    <span>
                      {t("messages.assignedTo")}:{" "}
                      {selectedMessage.assignedTo.name ||
                        selectedMessage.assignedTo.email}
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 ${
                      selectedMessage.status === "CLOSED"
                        ? "bg-brand-champagne/20 text-brand-champagne"
                        : "bg-brand-sweet-bianca text-pink-900"
                    }`}
                  >
                    {selectedMessage.status === "CLOSED"
                      ? t("chat.statusClosed")
                      : t("chat.statusOpen")}
                  </span>
                </div>
                </>
                  );
                })()}
              </div>

              <div
                ref={threadRef}
                className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6"
              >
                {!isAdminStartedThread(selectedMessage.message) && (
                  <div className="flex flex-col items-end">
                    <div className="w-full max-w-[80%] break-words rounded-md bg-[#f4f0eb] p-4 text-[#211f1c] dark:bg-white/10 dark:text-white">
                      <p className="break-words whitespace-pre-wrap text-sm">{selectedMessage.message}</p>
                    </div>
                    <span className="mt-1 text-xs text-brand-champagne">
                      {formatTime(selectedMessage.createdAt)}
                    </span>
                  </div>
                )}

                {isAdminStartedThread(selectedMessage.message) && (
                  <p className="text-xs italic text-brand-champagne">
                    {t("messages.adminStartedNotice")}
                  </p>
                )}

                {getAdminReplies(selectedMessage).map((reply) => {
                  if (reply.isSystem) {
                    return (
                      <div
                        key={reply.id}
                        className="rounded-md border border-brand-champagne/20 bg-[#f7f5f2] px-3 py-2 text-xs text-[#211f1c] dark:border-white/10 dark:bg-white/5 dark:text-white/80"
                      >
                        {reply.body}
                      </div>
                    );
                  }
                  const fromCustomer = reply.fromAdmin === false;
                  return (
                    <div
                      key={reply.id}
                      className={`flex flex-col ${fromCustomer ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`w-full max-w-[80%] break-words rounded-md p-4 ${
                          fromCustomer
                            ? "bg-[#f4f0eb] text-[#211f1c] dark:bg-white/10 dark:text-white"
                            : "bg-pink-900 text-white"
                        }`}
                      >
                        {!fromCustomer && (
                          <p className="mb-1 text-xs font-medium uppercase tracking-[0.12em] text-brand-sweet-bianca/80">
                            {t("messages.adminResponse")}
                          </p>
                        )}
                        <p className="break-words whitespace-pre-wrap text-sm">{reply.body}</p>
                      </div>
                      <span className="mt-1 text-xs text-brand-champagne">
                        {formatTime(reply.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-brand-champagne/15 bg-[#f7f5f2] p-5 dark:border-white/10 dark:bg-white/[0.03] sm:p-6">
                {selectedMessage.status === "CLOSED" ? (
                  <div className="flex items-center gap-2 rounded-md border border-brand-champagne/20 bg-white px-3 py-3 text-sm text-brand-champagne dark:border-white/10 dark:bg-[#211f1c]">
                    <Lock className="h-4 w-4 shrink-0" />
                    {t("messages.ticketClosedHint")}
                  </div>
                ) : (
                <form onSubmit={handleRespond} className="space-y-4">
                  <div>
                    <label
                      htmlFor="response"
                      className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white"
                    >
                      {getAdminReplies(selectedMessage).length > 0
                        ? t("messages.sendAnotherResponse")
                        : t("messages.sendResponse")}
                    </label>
                    <Textarea
                      id="response"
                      value={responseText}
                      onChange={(e) => setResponseText(e.target.value)}
                      placeholder={t("messages.typeResponse")}
                      rows={4}
                      className="w-full border-brand-champagne/25 focus-visible:ring-brand-sweet-bianca/80"
                      disabled={isResponding}
                    />
                    <p className="mt-1 text-xs text-brand-champagne">
                      {responseText.length} characters
                      {selectedMessage.channel === "CONTACT" ||
                      !selectedMessage.userId
                        ? ` · ${
                            partyOf(selectedMessage).email
                              ? t("messages.replySendsEmail")
                              : t("messages.noEmailOnTicket")
                          }`
                        : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    disabled={!responseText.trim() || isResponding}
                    className="flex items-center gap-2 bg-pink-900 text-white hover:bg-pink-950"
                  >
                    {isResponding ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("common.loading")}
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        {getAdminReplies(selectedMessage).length > 0
                          ? t("messages.sendAnotherResponse")
                          : t("messages.sendResponse")}
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleCloseTicket()}
                    disabled={isClosing}
                    className="gap-1.5 border-brand-champagne/30"
                  >
                    {isClosing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    {t("messages.closeTicket")}
                  </Button>
                  </div>
                </form>
                )}
              </div>
            </div>
          ) : (
            <div className="flex h-[600px] items-center justify-center text-brand-champagne">
              <div className="text-center">
                <MessageCircle className="mx-auto mb-4 h-16 w-16 opacity-50" />
                <p>{t("messages.selectMessage")}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

}
