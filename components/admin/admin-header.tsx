"use client";

import { useSession } from "next-auth/react";
import { useTheme } from "next-themes";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Bell, MessageCircle, Maximize2, Minimize2, Settings, Moon, Sun, Menu, X, Trash2, StickyNote } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { AccountSettingsMenu } from "./account-settings-menu";
import { useLanguage } from "@/contexts/language-context";
import { useAdminNoteFloat } from "@/contexts/admin-note-float-context";
import { resolveNotificationCopy } from "@/lib/notifications/i18n";

interface AdminHeaderProps {
  onMenuClick?: () => void;
  onSidebarToggle?: () => void;
  isSidebarCollapsed?: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  image?: string | null;
  time: string;
  type: string;
  read: boolean;
  linkUrl?: string | null;
  metadata?: any;
}

interface ChatMessage {
  id: string;
  message: string;
  adminResponse: string | null;
  readByAdmin: boolean;
  readAt: string | null;
  createdAt: string;
  channel?: "CHAT" | "CONTACT";
  guestName?: string | null;
  guestEmail?: string | null;
  user?: {
    id: string;
    email: string;
    name: string | null;
  } | null;
}

export function AdminHeader({ onMenuClick, onSidebarToggle, isSidebarCollapsed }: AdminHeaderProps) {
  const { data: session } = useSession();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { language, setLanguage, t } = useLanguage();
  const { openNotesList, float } = useAdminNoteFloat();
  const [mounted, setMounted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [deletingAll, setDeletingAll] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const notificationRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    // Initialize search query from URL params
    const query = searchParams.get("search") || "";
    setSearchQuery(query);
  }, [searchParams]);

  const toggleLanguage = () => {
    const newLanguage = language === "en" ? "pt" : "en";
    setLanguage(newLanguage);
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  // Fetch notifications
  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await fetch("/api/notifications");
        const data = await response.json();
        
        if (response.ok) {
          console.log("📬 Notifications received:", data.length, data);
          // Map API notifications to component format
          const mappedNotifications: Notification[] = data.map((notif: any) => ({
            id: notif.id,
            title: notif.title,
            message: notif.message,
            image: notif.image,
            time: new Date(notif.time).toLocaleString(),
            type: notif.type,
            read: notif.read,
            linkUrl: notif.linkUrl,
            metadata: notif.metadata,
          }));
          console.log("📬 Mapped notifications:", mappedNotifications.length, mappedNotifications);
          setNotifications(mappedNotifications);
          setUnreadCount(mappedNotifications.filter((n: Notification) => !n.read).length);
        } else {
          console.error("❌ Failed to fetch notifications - Response not OK:", response.status, response.statusText);
          console.error("Error details:", data);
          setNotifications([]);
          setUnreadCount(0);
        }
      } catch (error) {
        console.error("❌ Failed to fetch notifications:", error);
        setNotifications([]);
        setUnreadCount(0);
      }
    };

    fetchNotifications();
    // Poll for new notifications every 30 seconds
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  // Fetch messages
  useEffect(() => {
    const fetchMessages = async () => {
      try {
        // Fetch recent messages for the dropdown
        const recentResponse = await fetch("/api/chat?limit=10&sortField=createdAt&sortDirection=desc");
        const recentData = await recentResponse.json();
        
        // Fetch unread count
        const unreadResponse = await fetch("/api/chat?filter=unread&limit=100");
        const unreadData = await unreadResponse.json();
        
        if (recentResponse.ok) {
          const messagesData = recentData.messages || [];
          setMessages(messagesData);
        } else {
          console.error("Failed to fetch recent messages:", recentData);
          setMessages([]);
        }

        if (unreadResponse.ok) {
          const unreadMessages = unreadData.messages || [];
          setUnreadMessagesCount(unreadMessages.length);
        } else {
          console.error("Failed to fetch unread count:", unreadData);
          setUnreadMessagesCount(0);
        }
      } catch (error) {
        console.error("Failed to fetch messages:", error);
        setMessages([]);
        setUnreadMessagesCount(0);
      }
    };

    fetchMessages();
    // Poll for new messages every 30 seconds
    const interval = setInterval(fetchMessages, 30000);
    return () => clearInterval(interval);
  }, []);

  const deleteAllNotifications = async () => {
    if (!confirm(t("header.deleteAllNotificationsConfirm"))) {
      return;
    }

    setDeletingAll(true);
    try {
      // Use the main notifications endpoint which handles all notification types for admins
      const res = await fetch("/api/notifications", {
        method: "DELETE",
      });

      if (res.ok) {
        setNotifications([]);
        setUnreadCount(0);
      } else {
        console.error("Failed to delete notifications");
      }
    } catch (error) {
      console.error("Failed to delete notifications:", error);
    } finally {
      setDeletingAll(false);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (messagesRef.current && !messagesRef.current.contains(event.target as Node)) {
        setShowMessages(false);
      }
    };

    if (showNotifications || showMessages) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotifications, showMessages]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (error) {
      console.error("Error toggling fullscreen:", error);
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    
    // Update URL with search query
    const params = new URLSearchParams(searchParams.toString());
    if (value.trim()) {
      params.set("search", value);
    } else {
      params.delete("search");
    }
    
    // Update URL without causing a full page reload
    const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    router.replace(newUrl, { scroll: false });
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Trigger a custom event that pages can listen to
    window.dispatchEvent(new CustomEvent("adminSearch", { detail: { query: searchQuery } }));
  };

  return (
    <>
    <header className="relative z-30 flex h-[4.5rem] flex-shrink-0 items-center justify-between gap-2 border-b border-black/10 bg-white/95 px-3 backdrop-blur-md sm:gap-3 sm:px-5 lg:px-6 dark:border-white/10 dark:bg-[#211f1c]/95">
      {/* Mobile Menu Button */}
      {onMenuClick && (
        <button
          type="button"
          onClick={onMenuClick}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-brand-champagne/30 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 md:hidden dark:border-white/15 dark:bg-white/5 dark:text-white/65 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={t("header.toggleSidebar")}
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>
      )}

      {/* Desktop Sidebar Toggle Button */}
      {onSidebarToggle && (
        <button
          type="button"
          onClick={onSidebarToggle}
          className="hidden h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 md:flex dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={t("header.toggleSidebar")}
          aria-expanded={!isSidebarCollapsed}
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>
      )}

      {/* Search Bar */}
      <div className="hidden min-w-0 max-w-lg flex-1 sm:block">
        <form
          onSubmit={handleSearchSubmit}
          className="relative rounded-md border border-brand-champagne/25 bg-[#f7f5f2] transition-[border-color,box-shadow,background-color] focus-within:border-brand-champagne focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:focus-within:border-brand-sweet-bianca/35 dark:focus-within:bg-white/[0.07] dark:focus-within:ring-brand-sweet-bianca/10"
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne dark:text-white/40" />
          <input
            type="text"
            placeholder={t("common.search")}
            value={searchQuery}
            onChange={handleSearchChange}
            className="h-9 w-full bg-transparent pl-10 pr-4 text-sm text-[#211f1c] placeholder:text-brand-champagne/80 focus:outline-none dark:text-white dark:placeholder:text-white/35"
          />
        </form>
      </div>

      {/* Right Side Icons */}
      <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-1.5">
        {/* Language Selector */}
        <button
          type="button"
          onClick={toggleLanguage}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-sm transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"
          aria-label={language === "en" ? t("header.switchToPortuguese") : t("header.switchToEnglish")}
          title={t("header.currentLanguage", { language: language === "en" ? t("header.english") : t("header.portuguese") })}
        >
          <span className="text-base">{language === "en" ? "🇬🇧" : "🇵🇹"}</span>
        </button>

        {/* Dark Mode Toggle */}
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={t("header.toggleTheme")}
        >
          {mounted && theme === "dark" ? (
            <Sun className="h-[18px] w-[18px]" />
          ) : (
            <Moon className="h-[18px] w-[18px]" />
          )}
        </button>

        {/* Notes — opens suspended list float (full page still in sidebar) */}
        <button
          type="button"
          onClick={openNotesList}
          className={
            float && !float.minimized
              ? "flex h-9 w-9 items-center justify-center rounded-full border border-pink-900/40 bg-brand-sweet-bianca/55 text-brand-black transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-brand-sweet-bianca/40 dark:bg-brand-sweet-bianca/15 dark:text-white"
              : "flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
          }
          aria-label={t("sidebar.notes")}
          title={t("sidebar.notes")}
          aria-pressed={Boolean(float && !float.minimized)}
        >
          <StickyNote className="h-[18px] w-[18px]" />
        </button>

        {/* Notifications */}
        <div className="relative" ref={notificationRef}>
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label={t("header.notificationsAria")}
            aria-expanded={showNotifications}
          >
            <Bell className="h-[18px] w-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-pink-900 px-1 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-[#211f1c]">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {/* Notification Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 z-[60] mt-2 flex max-h-[28rem] w-[min(20rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#282521]">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-brand-champagne/20 p-4 dark:border-white/10">
                <h3 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                  {t("header.notifications")}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/50 hover:text-brand-black dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
                  aria-label={t("header.closeNotifications")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Notifications List */}
              <div className="overflow-y-auto flex-1">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                    <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t("header.noNotifications")}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-brand-champagne/15 dark:divide-white/10">
                    {notifications.map((notification) => {
                      const copy = resolveNotificationCopy(notification, t);
                      return (
                      <div
                        key={notification.id}
                        className={`cursor-pointer p-4 transition-colors ${
 !notification.read ? "bg-brand-sweet-bianca/35 dark:bg-brand-sweet-bianca/10" : ""
 }`}
                        onClick={async () => {
                          // Mark as read
                          if (!notification.read) {
                            try {
                              await fetch("/api/notifications", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  notificationId: notification.id,
                                  read: true,
                                }),
                              });
                            } catch (error) {
                              console.error("Failed to mark notification as read:", error);
                            }
                          }
                          setNotifications((prev) =>
                            prev.map((n) =>
                              n.id === notification.id ? { ...n, read: true } : n
                            )
                          );
                          setUnreadCount((prev) => Math.max(0, prev - 1));

                          // Close notifications dropdown
                          setShowNotifications(false);

                          // Handle navigation
                          if (notification.linkUrl) {
                            if (notification.linkUrl.startsWith('http')) {
                              window.open(notification.linkUrl, '_blank');
                            } else {
                              router.push(notification.linkUrl);
                            }
                          }
                        }}
                      >
                        <div className="flex items-start gap-3">
                          {notification.image ? (
                            <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 border border-gray-200 dark:border-gray-700">
                              <img
                                src={notification.image}
                                alt={copy.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div
                              className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
 !notification.read
 ? "bg-orange-500"
 : "bg-gray-300 dark:bg-gray-600"
 }`}
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                {copy.title}
                              </p>
                              {!notification.image && (
                                <div
                                  className={`w-2 h-2 rounded-full mt-1 flex-shrink-0 ${
 !notification.read
 ? "bg-orange-500"
 : "bg-gray-300 dark:bg-gray-600"
 }`}
                                />
                              )}
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                              {copy.message}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                              {notification.time}
                            </p>
                          </div>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              {notifications.length > 0 && (
                <div className="p-3 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        try {
                          await fetch("/api/notifications", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              markAllAsRead: true,
                            }),
                          });
                        } catch (error) {
                          console.error("Failed to mark all notifications as read:", error);
                        }
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, read: true }))
                        );
                        setUnreadCount(0);
                      }}
                  className="flex-1 border-r border-brand-champagne/20 py-2 text-center text-sm font-medium text-pink-900 hover:text-brand-black dark:border-white/10 dark:text-brand-sweet-bianca dark:hover:text-white"
                    >
                      {t("header.markAllAsRead")}
                    </button>
                    <button
                      onClick={deleteAllNotifications}
                      disabled={deletingAll}
                      className="flex-1 text-sm text-center text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 font-medium py-2 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Trash2 className="h-3 w-3" />
                      {deletingAll ? t("header.deleting") : t("header.deleteAll")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Messages */}
        <div className="relative" ref={messagesRef}>
          <button
            type="button"
            onClick={() => setShowMessages(!showMessages)}
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label={t("header.messagesAria")}
            aria-expanded={showMessages}
          >
            <MessageCircle className="h-[18px] w-[18px]" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-pink-900 px-1 text-[10px] font-semibold text-white ring-2 ring-white dark:ring-[#211f1c]">
                {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
              </span>
            )}
          </button>

          {/* Messages Dropdown */}
          {showMessages && (
            <div className="absolute right-0 z-[60] mt-2 flex max-h-[28rem] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#282521]">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-brand-champagne/20 p-4 dark:border-white/10">
                <h3 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                  {t("header.messages")}
                  {unreadMessagesCount > 0 && (
                    <span className="ml-2 text-xs font-normal text-pink-900 dark:text-brand-sweet-bianca">
                      ({unreadMessagesCount} {t("header.unread")})
                    </span>
                  )}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => router.push("/admin/messages")}
                    className="text-sm font-medium text-pink-900 hover:text-brand-black dark:text-brand-sweet-bianca dark:hover:text-white"
                  >
                    {t("common.viewAll")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMessages(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/50 hover:text-brand-black dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
                    aria-label={t("header.closeMessages")}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Messages List */}
              <div className="overflow-y-auto flex-1">
                {messages.length === 0 ? (
                  <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                    <MessageCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t("header.noMessages")}</p>
                  </div>
                ) : (
                  <div className="divide-y divide-brand-champagne/15 dark:divide-white/10">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`cursor-pointer p-4 transition-colors ${
 !message.readByAdmin ? "bg-brand-sweet-bianca/35 dark:bg-brand-sweet-bianca/10" : ""
 }`}
                        onClick={async () => {
                          // Mark as read if unread
                          if (!message.readByAdmin) {
                            try {
                              await fetch(`/api/chat/${message.id}`, {
                                method: "PUT",
                              });
                              setMessages((prev) =>
                                prev.map((m) =>
                                  m.id === message.id ? { ...m, readByAdmin: true } : m
                                )
                              );
                              setUnreadMessagesCount((prev) => Math.max(0, prev - 1));
                            } catch (error) {
                              console.error("Failed to mark message as read:", error);
                            }
                          }
                          router.push("/admin/messages");
                          setShowMessages(false);
                        }}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-black text-sm font-semibold text-white dark:bg-brand-sweet-bianca dark:text-brand-black">
                            {(
                              message.user?.name ||
                              message.guestName ||
                              message.user?.email ||
                              message.guestEmail ||
                              "?"
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                {message.user?.name ||
                                  message.guestName ||
                                  message.user?.email ||
                                  message.guestEmail ||
                                  "—"}
                                {message.channel === "CONTACT" ? (
                                  <span className="ml-1 text-[10px] font-medium uppercase tracking-wide text-brand-champagne">
                                    · {t("messages.channelContact")}
                                  </span>
                                ) : null}
                              </p>
                              {!message.readByAdmin && (
                                <div className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-pink-900 dark:bg-brand-sweet-bianca" />
                              )}
                            </div>
                            <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                              {message.message}
                            </p>
                            {message.adminResponse && (
                              <p className="text-xs text-gray-500 dark:text-gray-500 mt-1 italic">
                                {t("header.replied")}
                              </p>
                            )}
                            <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                              {new Date(message.createdAt).toLocaleString("en-US", {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer */}
              {messages.length > 0 && (
                <div className="p-3 border-t border-gray-200 dark:border-gray-700">
                  <button
                    onClick={() => {
                      router.push("/admin/messages");
                      setShowMessages(false);
                    }}
                    className="w-full py-2 text-center text-sm font-medium text-pink-900 hover:text-brand-black dark:text-brand-sweet-bianca dark:hover:text-white"
                  >
                    {t("common.viewAll")} {t("header.messages").toLowerCase()}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Full Screen */}
        <button 
          type="button"
          onClick={toggleFullscreen}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        >
          {isFullscreen ? (
            <Minimize2 className="h-[18px] w-[18px]" />
          ) : (
            <Maximize2 className="h-[18px] w-[18px]" />
          )}
        </button>

        {/* User Profile */}
        <button
          type="button"
          onClick={() => router.push("/admin")}
          className="ml-0.5 flex items-center gap-2 rounded-full transition-opacity hover:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2"
        >
          <div className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-pink-900/20 bg-pink-900 text-sm font-semibold text-white dark:border-brand-sweet-bianca/30 dark:bg-pink-900">
            {session?.user?.image ? (
              <img
                src={session.user.image}
                alt="Profile"
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = "none";
                  const parent = target.parentElement;
                  if (parent) {
                    parent.innerHTML = session?.user?.email?.charAt(0).toUpperCase() || "U";
                  }
                }}
              />
            ) : (
              session?.user?.email?.charAt(0).toUpperCase() || "U"
            )}
          </div>
          <div className="hidden text-left xl:block">
            <div className="max-w-28 truncate text-sm font-medium text-[#211f1c] dark:text-white">
              {session?.user?.name || session?.user?.email?.split("@")[0] || "User"}
            </div>
            <div className="text-[10px] uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">{t("common.admin")}</div>
          </div>
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={() => setShowAccountSettings(true)}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-champagne/25 bg-white text-brand-champagne transition-colors hover:border-brand-champagne hover:bg-brand-sweet-bianca/45 hover:text-brand-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-900 focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={t("header.accountSettings")}
        >
          <Settings className="h-[18px] w-[18px]" />
        </button>
      </div>

    </header>
    {/* Outside header: backdrop-filter on header would otherwise trap fixed positioning */}
    <AccountSettingsMenu
      isOpen={showAccountSettings}
      onClose={() => setShowAccountSettings(false)}
    />
    </>
  );
}
