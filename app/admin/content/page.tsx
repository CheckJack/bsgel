"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, List, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";
import {
  CONTENT_CALENDAR_COLORS,
  platformLabel,
  type ContentPostStatusValue,
} from "@/lib/admin-content/constants";
import { ContentCalendarView } from "@/components/admin/content/content-calendar";

type AdminUser = { id: string; name: string | null; email: string };

type ContentPostListItem = {
  id: string;
  title: string;
  caption?: string | null;
  status: ContentPostStatusValue;
  plannedAt: string | null;
  updatedAt: string;
  assignee: AdminUser | null;
  reviewer: AdminUser | null;
  platforms: Array<{ platform: string; enabled: boolean }>;
  media: Array<{ id: string; url: string; kind: string }>;
};

const FILTERS = [
  "ALL",
  "DRAFT",
  "REVIEW",
  "SCHEDULED",
  "PUBLISHED",
  "MINE",
] as const;

export default function AdminContentPage() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const [posts, setPosts] = useState<ContentPostListItem[]>([]);
  const [counts, setCounts] = useState({
    draft: 0,
    review: 0,
    scheduled: 0,
    published: 0,
    awaitingMe: 0,
  });
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState<(typeof FILTERS)[number]>("ALL");
  const [q, setQ] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/content?${params}`);
      if (!res.ok) throw new Error("load");
      const data = await res.json();
      setPosts(data.posts || []);
      if (data.counts) setCounts(data.counts);
    } catch {
      toast(t("admin.content.errors.load"), "error");
    } finally {
      setLoading(false);
    }
  }, [status, q, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const createDraft = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: t("admin.content.untitled"),
          platforms: [{ platform: "INSTAGRAM", enabled: true }],
        }),
      });
      if (!res.ok) throw new Error("create");
      const data = await res.json();
      router.push(`/admin/content/${data.post.id}`);
    } catch {
      toast(t("admin.content.errors.create"), "error");
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
            {t("admin.content.eyebrow")}
          </p>
          <h1 className="text-2xl font-semibold text-[#211f1c] dark:text-white">
            {t("admin.content.title")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-brand-champagne">
            {t("admin.content.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-md border border-brand-champagne/25 p-0.5 dark:border-white/10">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium",
                viewMode === "list"
                  ? "bg-pink-900 text-white"
                  : "text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/5"
              )}
            >
              <List className="h-3.5 w-3.5" />
              {t("admin.content.views.list")}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium",
                viewMode === "calendar"
                  ? "bg-pink-900 text-white"
                  : "text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/5"
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              {t("admin.content.views.calendar")}
            </button>
          </div>
          <Button
            onClick={() => void createDraft()}
            disabled={creating}
            className="bg-brand-black text-white hover:bg-pink-900"
          >
            {creating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            {t("admin.content.newPost")}
          </Button>
        </div>
      </div>

      {viewMode === "calendar" ? (
        <ContentCalendarView />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 text-xs text-brand-champagne">
            <span>
              {t("admin.content.counts.draft")}: {counts.draft}
            </span>
            <span>·</span>
            <span>
              {t("admin.content.counts.review")}: {counts.review}
              {counts.awaitingMe > 0
                ? ` (${counts.awaitingMe} ${t("admin.content.counts.awaitingMe")})`
                : ""}
            </span>
            <span>·</span>
            <span>
              {t("admin.content.counts.scheduled")}: {counts.scheduled}
            </span>
            <span>·</span>
            <span>
              {t("admin.content.counts.published")}: {counts.published}
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("admin.content.searchPlaceholder")}
                className="w-full rounded-lg border border-brand-champagne/25 bg-white py-2 pl-9 pr-3 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatus(key)}
                  className={cn(
                    "rounded border px-2.5 py-1 text-xs",
                    status === key
                      ? "border-pink-900/30 bg-brand-sweet-bianca/40 text-[#211f1c] dark:border-brand-sweet-bianca/30 dark:bg-white/10 dark:text-white"
                      : "border-brand-champagne/20 text-brand-champagne"
                  )}
                >
                  {t(`admin.content.filters.${key}` as any)}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-brand-champagne">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("common.loading")}
              </div>
            ) : posts.length === 0 ? (
              <p className="px-4 py-16 text-center text-sm text-brand-champagne">
                {t("admin.content.empty")}
              </p>
            ) : (
              <ul className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                {posts.map((post) => {
                  const thumb = post.media[0];
                  return (
                    <li key={post.id} className="group relative">
                      <Link
                        href={`/admin/content/${post.id}`}
                        className="flex items-center gap-4 px-4 py-3"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-[#f7f5f2] dark:bg-white/5">
                          {thumb?.kind === "IMAGE" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb.url}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : thumb?.kind === "VIDEO" ? (
                            <span className="text-[10px] font-medium text-brand-champagne">
                              VIDEO
                            </span>
                          ) : (
                            <span className="text-brand-champagne/40">—</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#211f1c] dark:text-white">
                            {post.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-brand-champagne">
                            {post.platforms
                              .filter((p) => p.enabled)
                              .map((p) =>
                                platformLabel(p.platform as any)
                              )
                              .join(" · ") || t("admin.content.noPlatforms")}
                          </p>
                        </div>
                        <StatusPill status={post.status} t={t} />
                        <div className="hidden w-36 shrink-0 text-right text-xs text-brand-champagne sm:block">
                          {post.plannedAt
                            ? new Date(post.plannedAt).toLocaleString(locale, {
                                dateStyle: "short",
                                timeStyle: "short",
                              })
                            : t("admin.content.noSchedule")}
                        </div>
                      </Link>
                      <div className="pointer-events-none absolute left-4 top-full z-40 hidden w-[min(22rem,calc(100vw-2rem))] -translate-y-1 rounded-md border border-brand-champagne/25 bg-white p-2.5 shadow-xl group-hover:block dark:border-white/10 dark:bg-[#211f1c]">
                        {thumb?.kind === "IMAGE" ? (
                          <div className="mb-2 max-h-64 overflow-y-auto rounded bg-[#f7f5f2] dark:bg-white/5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={thumb.url}
                              alt=""
                              className="h-auto w-full object-contain"
                            />
                          </div>
                        ) : null}
                        <p className="text-[13px] font-semibold text-[#211f1c] dark:text-white">
                          {post.title}
                        </p>
                        <p className="mt-0.5 text-[10px] uppercase tracking-wide text-brand-champagne">
                          {t(`admin.content.status.${post.status}` as any)}
                          {post.plannedAt
                            ? ` · ${new Date(post.plannedAt).toLocaleString(locale)}`
                            : ""}
                        </p>
                        {post.caption ? (
                          <p className="mt-1.5 max-h-56 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-[#211f1c] dark:text-white/90">
                            {post.caption}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-[11px] italic text-brand-champagne/70">
                            {t("admin.content.calendar.noCaption")}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] text-brand-champagne">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: CONTENT_CALENDAR_COLORS.review }}
              />
              {t("calendar.overlay.content_review")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: CONTENT_CALENDAR_COLORS.approved }}
              />
              {t("calendar.overlay.content_approved")}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function StatusPill({
  status,
  t,
}: {
  status: ContentPostStatusValue;
  t: (k: any) => string;
}) {
  const tone =
    status === "AWAITING_REVIEW" || status === "CHANGES_REQUESTED"
      ? "review"
      : status === "APPROVED" ||
          status === "SCHEDULED" ||
          status === "PUBLISHED"
        ? "approved"
        : "neutral";

  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium",
        tone === "review" && "text-white",
        tone === "approved" && "text-white",
        tone === "neutral" &&
          "border border-brand-champagne/30 text-brand-champagne"
      )}
      style={
        tone === "review"
          ? { backgroundColor: CONTENT_CALENDAR_COLORS.review }
          : tone === "approved"
            ? { backgroundColor: CONTENT_CALENDAR_COLORS.approved }
            : undefined
      }
    >
      {t(`admin.content.status.${status}` as any)}
    </span>
  );
}
