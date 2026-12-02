"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  StickyNote,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";
import {
  CONTENT_CALENDAR_COLORS,
  type ContentPostStatusValue,
} from "@/lib/admin-content/constants";
import {
  addDays,
  endOfDay,
  monthGridRange,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "@/components/admin/calendar/calendar-utils";

type AdminUser = { id: string; name: string | null; email: string };

export type ContentCalendarPost = {
  id: string;
  title: string;
  caption: string | null;
  status: ContentPostStatusValue;
  plannedAt: string | null;
  assignee: AdminUser | null;
  platforms: Array<{ platform: string; enabled: boolean }>;
  media: Array<{ id: string; url: string; kind: string }>;
};

type DayNote = {
  id: string;
  day: string;
  body: string;
  createdBy: AdminUser | null;
};

function ymd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function statusColor(status: ContentPostStatusValue): string {
  if (status === "AWAITING_REVIEW" || status === "CHANGES_REQUESTED") {
    return CONTENT_CALENDAR_COLORS.review;
  }
  if (
    status === "APPROVED" ||
    status === "SCHEDULED" ||
    status === "PUBLISHED"
  ) {
    return CONTENT_CALENDAR_COLORS.approved;
  }
  return "#857D71";
}

function PostHover({
  post,
  locale,
  t,
  children,
}: {
  post: ContentCalendarPost;
  locale: string;
  t: (k: any) => string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {children}
      {open ? (
        <div className="pointer-events-none absolute left-0 top-full z-40 mt-1 w-72 max-w-[min(18rem,70vw)] rounded-md border border-brand-champagne/25 bg-white p-2.5 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
          {post.media[0]?.kind === "IMAGE" ? (
            <div className="mb-2 max-h-56 overflow-y-auto rounded bg-[#f7f5f2] dark:bg-white/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={post.media[0].url}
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
      ) : null}
    </div>
  );
}

export function ContentCalendarView() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const [cursor, setCursor] = useState(() => startOfMonth(new Date()));
  const [posts, setPosts] = useState<ContentCalendarPost[]>([]);
  const [notes, setNotes] = useState<DayNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [noteDay, setNoteDay] = useState<Date | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const range = useMemo(() => monthGridRange(cursor), [cursor]);

  const days = useMemo(() => {
    const list: Date[] = [];
    let d = new Date(range.from);
    while (d <= range.to) {
      list.push(new Date(d));
      d = addDays(d, 1);
    }
    return list;
  }, [range.from, range.to]);

  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        addDays(startOfWeek(new Date()), i).toLocaleDateString(locale, {
          weekday: "short",
        })
      ),
    [locale]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const from = range.from.toISOString();
      const to = endOfDay(range.to).toISOString();
      const [postsRes, notesRes] = await Promise.all([
        fetch(
          `/api/admin/content?status=ALL&limit=500&plannedFrom=${encodeURIComponent(from)}&plannedTo=${encodeURIComponent(to)}`
        ),
        fetch(
          `/api/admin/content/day-notes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
        ),
      ]);
      if (!postsRes.ok) throw new Error("posts");
      const postsData = await postsRes.json();
      setPosts(postsData.posts || []);
      if (notesRes.ok) {
        const notesData = await notesRes.json();
        setNotes(notesData.notes || []);
      }
    } catch {
      toast(t("admin.content.errors.load"), "error");
    } finally {
      setLoading(false);
    }
  }, [range.from, range.to, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const postsByDay = useMemo(() => {
    const map = new Map<string, ContentCalendarPost[]>();
    for (const post of posts) {
      if (!post.plannedAt) continue;
      const key = ymd(new Date(post.plannedAt));
      const list = map.get(key) || [];
      list.push(post);
      map.set(key, list);
    }
    return map;
  }, [posts]);

  const notesByDay = useMemo(() => {
    const map = new Map<string, DayNote[]>();
    for (const note of notes) {
      const list = map.get(note.day) || [];
      list.push(note);
      map.set(note.day, list);
    }
    return map;
  }, [notes]);

  const createOnDay = async (day: Date) => {
    if (creating) return;
    setCreating(true);
    try {
      const planned = startOfDay(day);
      planned.setHours(10, 0, 0, 0);
      const res = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: t("admin.content.untitled"),
          plannedAt: planned.toISOString(),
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

  const reschedule = async (postId: string, day: Date) => {
    const existing = posts.find((p) => p.id === postId);
    const prev = existing?.plannedAt ? new Date(existing.plannedAt) : null;
    const next = startOfDay(day);
    if (prev) {
      next.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
    } else {
      next.setHours(10, 0, 0, 0);
    }
    // Optimistic
    setPosts((list) =>
      list.map((p) =>
        p.id === postId ? { ...p, plannedAt: next.toISOString() } : p
      )
    );
    try {
      const res = await fetch(`/api/admin/content/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plannedAt: next.toISOString() }),
      });
      if (!res.ok) throw new Error("patch");
      toast(t("admin.content.calendar.rescheduled"), "success");
    } catch {
      toast(t("admin.content.errors.save"), "error");
      void load();
    }
  };

  const openNoteEditor = (day: Date) => {
    setNoteDay(day);
    const existing = notesByDay.get(ymd(day))?.[0];
    setNoteDraft(existing?.body || "");
  };

  const saveNote = async () => {
    if (!noteDay || savingNote) return;
    const key = ymd(noteDay);
    const existing = notesByDay.get(key)?.[0];
    const text = noteDraft.trim();
    setSavingNote(true);
    try {
      if (!text && existing) {
        const res = await fetch(`/api/admin/content/day-notes/${existing.id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("del");
        setNotes((list) => list.filter((n) => n.id !== existing.id));
      } else if (!text) {
        setNoteDay(null);
        setSavingNote(false);
        return;
      } else if (existing) {
        const res = await fetch(`/api/admin/content/day-notes/${existing.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text }),
        });
        if (!res.ok) throw new Error("patch");
        const data = await res.json();
        setNotes((list) =>
          list.map((n) => (n.id === existing.id ? data.note : n))
        );
      } else {
        const res = await fetch("/api/admin/content/day-notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ day: key, body: text }),
        });
        if (!res.ok) throw new Error("post");
        const data = await res.json();
        setNotes((list) => [...list, data.note]);
      }
      setNoteDay(null);
      toast(t("admin.content.calendar.noteSaved"), "success");
    } catch {
      toast(t("admin.content.errors.save"), "error");
    } finally {
      setSavingNote(false);
    }
  };

  const deleteNote = async (note: DayNote) => {
    try {
      const res = await fetch(`/api/admin/content/day-notes/${note.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("del");
      setNotes((list) => list.filter((n) => n.id !== note.id));
      if (noteDay && ymd(noteDay) === note.day) setNoteDay(null);
    } catch {
      toast(t("admin.content.errors.save"), "error");
    }
  };

  const today = startOfDay(new Date());

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))
            }
            aria-label={t("admin.content.calendar.prev")}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCursor(startOfMonth(new Date()))}
          >
            {t("admin.content.calendar.today")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))
            }
            aria-label={t("admin.content.calendar.next")}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 className="ml-2 text-base font-semibold text-[#211f1c] dark:text-white">
            {cursor.toLocaleDateString(locale, {
              month: "long",
              year: "numeric",
            })}
          </h2>
        </div>
        <p className="text-[11px] text-brand-champagne">
          {t("admin.content.calendar.hint")}
        </p>
      </div>

      <div className="overflow-hidden rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 text-sm text-brand-champagne">
            <Loader2 className="h-5 w-5 animate-spin" />
            {t("common.loading")}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 border-b border-brand-champagne/15 dark:border-white/10">
              {weekdays.map((w) => (
                <div
                  key={w}
                  className="px-2 py-2 text-center text-[10px] font-medium uppercase tracking-wide text-brand-champagne"
                >
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const key = ymd(day);
                const inMonth = day.getMonth() === cursor.getMonth();
                const isToday = sameDay(day, today);
                const dayPosts = postsByDay.get(key) || [];
                const dayNotes = notesByDay.get(key) || [];
                return (
                  <div
                    key={key}
                    className={cn(
                      "min-h-[120px] border-b border-r border-brand-champagne/10 p-1.5 dark:border-white/5",
                      !inMonth && "bg-[#f7f5f2]/50 dark:bg-white/[0.02]",
                      isToday && "bg-brand-sweet-bianca/25 dark:bg-brand-sweet-bianca/10",
                      draggingId && "bg-pink-900/[0.03]"
                    )}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = "move";
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id =
                        e.dataTransfer.getData("text/content-post-id") ||
                        draggingId;
                      if (id) void reschedule(id, day);
                      setDraggingId(null);
                    }}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span
                        className={cn(
                          "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs",
                          isToday
                            ? "bg-pink-900 text-white"
                            : inMonth
                              ? "text-[#211f1c] dark:text-white"
                              : "text-brand-champagne/50"
                        )}
                      >
                        {day.getDate()}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title={t("admin.content.calendar.addNote")}
                          className="rounded p-0.5 text-brand-champagne hover:bg-[#f7f5f2] hover:text-[#211f1c] dark:hover:bg-white/10 dark:hover:text-white"
                          onClick={() => openNoteEditor(day)}
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title={t("admin.content.calendar.addPost")}
                          disabled={creating}
                          className="rounded p-0.5 text-brand-champagne hover:bg-[#f7f5f2] hover:text-[#211f1c] dark:hover:bg-white/10 dark:hover:text-white"
                          onClick={() => void createOnDay(day)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {dayNotes.map((note) => (
                      <button
                        key={note.id}
                        type="button"
                        className="mb-0.5 block w-full truncate rounded border border-dashed border-brand-champagne/35 bg-[#faf8f5] px-1.5 py-0.5 text-left text-[10px] text-[#211f1c] dark:border-white/20 dark:bg-white/5 dark:text-white/90"
                        onClick={() => openNoteEditor(day)}
                        title={note.body}
                      >
                        📝 {note.body}
                      </button>
                    ))}

                    {dayPosts.map((post) => (
                      <PostHover key={post.id} post={post} locale={locale} t={t}>
                        <div
                          draggable
                          onDragStart={(e) => {
                            setDraggingId(post.id);
                            e.dataTransfer.setData(
                              "text/content-post-id",
                              post.id
                            );
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => setDraggingId(null)}
                          className={cn(
                            "mb-0.5 cursor-grab active:cursor-grabbing",
                            draggingId === post.id && "opacity-50"
                          )}
                        >
                          <Link
                            href={`/admin/content/${post.id}`}
                            className="block truncate rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
                            style={{ backgroundColor: statusColor(post.status) }}
                            onClick={(e) => {
                              if (draggingId) e.preventDefault();
                            }}
                            draggable={false}
                          >
                            {post.title}
                          </Link>
                        </div>
                      </PostHover>
                    ))}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {noteDay ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label={t("common.cancel")}
            onClick={() => setNoteDay(null)}
          />
          <div className="relative z-10 w-full max-w-md rounded-md border border-brand-champagne/25 bg-white p-4 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
            <h3 className="text-sm font-semibold text-[#211f1c] dark:text-white">
              {t("admin.content.calendar.noteTitle")} —{" "}
              {noteDay.toLocaleDateString(locale, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </h3>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              rows={6}
              placeholder={t("admin.content.calendar.notePlaceholder")}
              className="mt-3 w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              {notesByDay.get(ymd(noteDay))?.[0] ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1 text-red-700"
                  onClick={() => {
                    const n = notesByDay.get(ymd(noteDay!))![0];
                    void deleteNote(n);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("common.delete")}
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setNoteDay(null)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  size="sm"
                  className="bg-pink-900 text-white hover:bg-pink-950"
                  disabled={savingNote}
                  onClick={() => void saveNote()}
                >
                  {savingNote ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    t("common.save")
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
