"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { Mail, Search, UserPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

type Recipient = {
  id: string;
  email: string;
  name: string | null;
};

type Mode = "selected" | "all";

function AdminEmailsPageContent() {
  const { t } = useLanguage();
  const { data: session } = useSession();
  const searchParams = useSearchParams();

  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("<p>Olá @nome,</p><p></p>");
  const [mode, setMode] = useState<Mode>("selected");
  const [selected, setSelected] = useState<Recipient[]>([]);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Recipient[]>([]);
  const [totalActive, setTotalActive] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  // Prefill from order / customer deep link
  useEffect(() => {
    const userId = searchParams.get("userId");
    const email = searchParams.get("email");
    const name = searchParams.get("name");
    if (userId && email) {
      setMode("selected");
      setSelected((prev) => {
        if (prev.some((p) => p.id === userId)) return prev;
        return [{ id: userId, email, name: name || null }, ...prev];
      });
    }
  }, [searchParams]);

  const selectedIds = useMemo(() => new Set(selected.map((s) => s.id)), [selected]);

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
      if (typeof data.totalActive === "number") setTotalActive(data.totalActive);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchRecipients(search);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, fetchRecipients]);

  const addRecipient = (user: Recipient) => {
    setSelected((prev) => {
      if (prev.some((p) => p.id === user.id)) return prev;
      return [...prev, user];
    });
  };

  const removeRecipient = (id: string) => {
    setSelected((prev) => prev.filter((p) => p.id !== id));
  };

  const insertNameToken = () => {
    setBodyHtml((prev) => {
      if (!prev || prev === "<p></p>") return "<p>Olá @nome,</p>";
      if (prev.includes("@nome") || prev.includes("@name")) return prev;
      return prev.replace(/<\/p>\s*$/i, " @nome</p>") || `${prev}<p>@nome</p>`;
    });
    toast(t("admin.emails.nameTokenInserted"), "success");
  };

  const handlePreview = async () => {
    setIsPreviewing(true);
    setPreviewHtml(null);
    try {
      const sampleName =
        selected[0]?.name || session?.user?.name || "Maria Silva";
      const res = await fetch("/api/admin/emails/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "preview",
          subject,
          bodyHtml,
          previewName: sampleName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.emails.previewFailed"), "error");
        return;
      }
      setPreviewHtml(data.html || null);
    } catch {
      toast(t("admin.emails.previewFailed"), "error");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleSend = async () => {
    if (!subject.trim()) {
      toast(t("admin.emails.subjectRequired"), "error");
      return;
    }
    if (mode === "selected" && selected.length === 0) {
      toast(t("admin.emails.selectRecipients"), "error");
      return;
    }

    const count = mode === "all" ? totalActive : selected.length;
    const confirmed = window.confirm(
      t("admin.emails.confirmSend", { count: String(count) })
    );
    if (!confirmed) return;

    setIsSending(true);
    try {
      const res = await fetch("/api/admin/emails/compose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          subject,
          bodyHtml,
          mode,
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
    } catch {
      toast(t("admin.emails.sendFailed"), "error");
    } finally {
      setIsSending(false);
    }
  };

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 sm:text-3xl">
          {t("admin.emails.title")}
        </h1>
        <p className="mt-1 text-sm text-gray-500">{t("admin.emails.subtitle")}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("admin.emails.compose")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("admin.emails.subject")}
                </label>
                <Input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={t("admin.emails.subjectPlaceholder")}
                />
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t("admin.emails.message")}
                  </label>
                  <Button type="button" variant="outline" size="sm" onClick={insertNameToken}>
                    {t("admin.emails.insertName")}
                  </Button>
                </div>
                <RichTextEditor
                  content={bodyHtml}
                  onChange={setBodyHtml}
                  placeholder={t("admin.emails.messagePlaceholder")}
                  imageUploadHint={t("admin.emails.editorHint")}
                />
                <p className="mt-2 text-xs text-gray-500">{t("admin.emails.nameHint")}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={handlePreview} disabled={isPreviewing}>
                  {isPreviewing ? t("common.loading") : t("admin.emails.preview")}
                </Button>
                <Button type="button" onClick={handleSend} disabled={isSending}>
                  <Mail className="mr-2 h-4 w-4" />
                  {isSending ? t("admin.emails.sending") : t("admin.emails.send")}
                </Button>
              </div>
            </CardContent>
          </Card>

          {previewHtml && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">{t("admin.emails.previewTitle")}</CardTitle>
                <Button type="button" variant="ghost" size="sm" onClick={() => setPreviewHtml(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700">
                  <iframe
                    title="email-preview"
                    srcDoc={previewHtml}
                    className="h-[480px] w-full bg-white"
                    sandbox=""
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("admin.emails.recipients")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === "selected"}
                    onChange={() => setMode("selected")}
                  />
                  {t("admin.emails.modeSelected")}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === "all"}
                    onChange={() => setMode("all")}
                  />
                  <Users className="h-4 w-4 text-gray-500" />
                  {t("admin.emails.modeAll", { count: String(totalActive) })}
                </label>
              </div>

              {mode === "selected" && (
                <>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t("admin.emails.searchPlaceholder")}
                      className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-3 text-sm dark:border-gray-600 dark:bg-gray-800"
                    />
                  </div>

                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-gray-700">
                    {isSearching && (
                      <p className="px-2 py-1 text-xs text-gray-500">{t("common.loading")}</p>
                    )}
                    {!isSearching && searchResults.length === 0 && (
                      <p className="px-2 py-1 text-xs text-gray-500">{t("admin.emails.noResults")}</p>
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
                          <span className="block truncate text-xs text-gray-500">{user.email}</span>
                        </span>
                        <UserPlus className="h-4 w-4 shrink-0 text-gray-400" />
                      </button>
                    ))}
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
                      {t("admin.emails.selectedCount", { count: String(selected.length) })}
                    </p>
                    <div className="max-h-40 space-y-1 overflow-y-auto">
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
                </>
              )}

              {mode === "all" && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
                  {t("admin.emails.allWarning", { count: String(totalActive) })}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AdminEmailsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-black dark:border-white" />
        </div>
      }
    >
      <AdminEmailsPageContent />
    </Suspense>
  );
}
