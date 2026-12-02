"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, Mail, Search, UserPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

type Recipient = {
  id: string;
  email: string;
  name: string | null;
};

type Mode = "test" | "selected" | "marketing";

type BlogNewsletterDialogProps = {
  open: boolean;
  blogId: string;
  blogTitle?: string;
  onClose: () => void;
};

export function BlogNewsletterDialog({
  open,
  blogId,
  blogTitle,
  onClose,
}: BlogNewsletterDialogProps) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<Mode>("test");
  const [subject, setSubject] = useState("");
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [marketingCount, setMarketingCount] = useState(0);
  const [testEmail, setTestEmail] = useState<string | null>(null);
  const [loadedTitle, setLoadedTitle] = useState(blogTitle || "");
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [selected, setSelected] = useState<Recipient[]>([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Recipient[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const selectedIds = useMemo(() => new Set(selected.map((s) => s.id)), [selected]);

  const loadPreview = useCallback(async () => {
    setIsLoading(true);
    setPreviewHtml(null);
    try {
      const res = await fetch(
        `/api/admin/emails/blog-newsletter?blogId=${encodeURIComponent(blogId)}`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.blogs.newsletter.previewFailed"), "error");
        return;
      }
      setSubject(data.preview?.subject || "");
      setPreviewHtml(data.preview?.html || null);
      setMarketingCount(
        typeof data.marketingCount === "number" ? data.marketingCount : 0
      );
      setTestEmail(data.testEmail || null);
      setLoadedTitle(data.blog?.title || blogTitle || "");
    } catch {
      toast(t("admin.blogs.newsletter.previewFailed"), "error");
    } finally {
      setIsLoading(false);
    }
  }, [blogId, blogTitle, t]);

  useEffect(() => {
    if (!open) return;
    setMode("test");
    setSelected([]);
    setSearch("");
    setSearchResults([]);
    void loadPreview();
  }, [open, loadPreview]);

  const fetchRecipients = useCallback(async (q: string) => {
    setIsSearching(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      params.set("limit", "40");
      const res = await fetch(`/api/admin/emails/recipients?${params}`);
      if (!res.ok) throw new Error("search failed");
      const data = await res.json();
      setSearchResults(Array.isArray(data.users) ? data.users : []);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    if (!open || mode !== "selected") return;
    const timer = window.setTimeout(() => {
      void fetchRecipients(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [open, mode, search, fetchRecipients]);

  const addRecipient = (user: Recipient) => {
    setSelected((prev) => {
      if (prev.some((p) => p.id === user.id)) return prev;
      return [...prev, user];
    });
  };

  const removeRecipient = (id: string) => {
    setSelected((prev) => prev.filter((p) => p.id !== id));
  };

  const recipientCount =
    mode === "test" ? 1 : mode === "marketing" ? marketingCount : selected.length;

  const handleSend = async () => {
    if (mode === "selected" && selected.length === 0) {
      toast(t("admin.emails.selectRecipients"), "error");
      return;
    }
    if (mode === "marketing" && marketingCount === 0) {
      toast(t("admin.blogs.newsletter.noMarketingRecipients"), "error");
      return;
    }
    if (mode === "test" && !testEmail) {
      toast(t("admin.blogs.newsletter.noTestEmail"), "error");
      return;
    }

    const confirmed = window.confirm(
      t("admin.blogs.newsletter.confirmSend", {
        count: String(recipientCount),
        title: loadedTitle || blogTitle || "",
      })
    );
    if (!confirmed) return;

    setIsSending(true);
    try {
      const res = await fetch("/api/admin/emails/blog-newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          blogId,
          mode,
          subjectOverride: subject.trim() || undefined,
          userIds: mode === "selected" ? selected.map((s) => s.id) : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.emails.sendFailed"), "error");
        return;
      }
      toast(
        t("admin.emails.sendSuccess", {
          sent: String(data.sent ?? 0),
          total: String(data.total ?? 0),
        }),
        data.failed > 0 ? "error" : "success"
      );
      if (!(data.failed > 0)) onClose();
    } catch {
      toast(t("admin.emails.sendFailed"), "error");
    } finally {
      setIsSending(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-newsletter-title"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900"
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-gray-700">
          <div className="min-w-0">
            <h2
              id="blog-newsletter-title"
              className="text-lg font-semibold text-gray-900 dark:text-gray-100"
            >
              {t("admin.blogs.newsletter.title")}
            </h2>
            <p className="mt-1 truncate text-sm text-gray-500 dark:text-gray-400">
              {loadedTitle || blogTitle || t("admin.blogs.newsletter.subtitle")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800"
            aria-label={t("common.close")}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="grid flex-1 gap-0 overflow-y-auto lg:grid-cols-5">
          <div className="space-y-4 border-b border-gray-200 p-5 lg:col-span-2 lg:border-b-0 lg:border-r dark:border-gray-700">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("admin.emails.subject")}
              </label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={t("admin.blogs.newsletter.subjectPlaceholder")}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("admin.emails.recipients")}
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="blog-newsletter-mode"
                  checked={mode === "test"}
                  onChange={() => setMode("test")}
                />
                <Mail className="h-4 w-4 text-gray-500" />
                {t("admin.blogs.newsletter.modeTest", {
                  email: testEmail || "—",
                })}
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="blog-newsletter-mode"
                  checked={mode === "selected"}
                  onChange={() => setMode("selected")}
                />
                {t("admin.emails.modeSelected")}
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="blog-newsletter-mode"
                  checked={mode === "marketing"}
                  onChange={() => setMode("marketing")}
                />
                <Users className="h-4 w-4 text-gray-500" />
                {t("admin.blogs.newsletter.modeMarketing", {
                  count: String(marketingCount),
                })}
              </label>
            </div>

            {mode === "selected" && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={t("admin.emails.searchPlaceholder")}
                    className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm dark:border-gray-600 dark:bg-gray-800"
                  />
                </div>
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-gray-700">
                  {isSearching && (
                    <p className="px-2 py-1 text-xs text-gray-500">
                      {t("common.loading")}
                    </p>
                  )}
                  {!isSearching && searchResults.length === 0 && (
                    <p className="px-2 py-1 text-xs text-gray-500">
                      {t("admin.emails.noResults")}
                    </p>
                  )}
                  {searchResults.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => addRecipient(user)}
                      disabled={selectedIds.has(user.id)}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm disabled:opacity-40"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {user.name || t("admin.emails.noName")}
                        </span>
                        <span className="block truncate text-xs text-gray-500">
                          {user.email}
                        </span>
                      </span>
                      <UserPlus className="h-4 w-4 shrink-0 text-gray-400" />
                    </button>
                  ))}
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                    {t("admin.emails.selectedCount", {
                      count: String(selected.length),
                    })}
                  </p>
                  <div className="max-h-28 space-y-1 overflow-y-auto">
                    {selected.map((user) => (
                      <div
                        key={user.id}
                        className="flex items-center justify-between rounded-md bg-gray-50 px-2 py-1.5 text-sm dark:bg-gray-800"
                      >
                        <span className="min-w-0 truncate">
                          {user.name ? `${user.name} · ` : ""}
                          {user.email}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeRecipient(user.id)}
                          className="ml-2 text-gray-400 hover:text-red-600"
                          aria-label="remove"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {mode === "marketing" && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                {t("admin.blogs.newsletter.marketingWarning", {
                  count: String(marketingCount),
                })}
              </p>
            )}

            {mode === "test" && (
              <p className="text-xs text-gray-500">
                {t("admin.blogs.newsletter.testHint")}
              </p>
            )}
          </div>

          <div className="space-y-3 p-5 lg:col-span-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("admin.emails.previewTitle")}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadPreview()}
                disabled={isLoading}
              >
                {isLoading ? t("common.loading") : t("admin.emails.preview")}
              </Button>
            </div>
            <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700">
              {isLoading && !previewHtml ? (
                <div className="flex h-[360px] items-center justify-center text-gray-500">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : previewHtml ? (
                <iframe
                  title="blog-newsletter-preview"
                  srcDoc={previewHtml}
                  className="h-[420px] w-full bg-white"
                  sandbox="allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"
                />
              ) : (
                <div className="flex h-[360px] items-center justify-center text-sm text-gray-500">
                  {t("admin.blogs.newsletter.previewEmpty")}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-200 px-5 py-4 dark:border-gray-700">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSending}>
            {t("common.cancel")}
          </Button>
          <Button type="button" onClick={() => void handleSend()} disabled={isSending || isLoading}>
            <Mail className="mr-2 h-4 w-4" />
            {isSending
              ? t("admin.emails.sending")
              : t("admin.blogs.newsletter.send", { count: String(recipientCount) })}
          </Button>
        </div>
      </div>
    </div>
  );
}
