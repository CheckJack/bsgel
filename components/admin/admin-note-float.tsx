"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  GripVertical,
  ListTodo,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  StickyNote,
  X,
} from "lucide-react";
import { useAdminNoteFloat } from "@/contexts/admin-note-float-context";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { RichTextEditor } from "@/components/ui/rich-text-editor";

type NoteSummary = {
  id: string;
  title: string;
  visibility: "PRIVATE" | "PUBLIC";
  updatedAt: string;
  content?: string;
};

type Note = {
  id: string;
  title: string;
  content: string;
  visibility: "PRIVATE" | "PUBLIC";
};

const SIZES = {
  sm: { w: 320, h: 420 },
  md: { w: 420, h: 560 },
  lg: { w: 560, h: 720 },
} as const;

function stripHtml(html: string | null | undefined) {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function AdminNoteFloat() {
  const { t, language } = useLanguage();
  const {
    float,
    closeFloat,
    updateFloat,
    suspendNote,
    showNotesList,
  } = useAdminNoteFloat();
  const [mounted, setMounted] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [selection, setSelection] = useState("");
  const [todoBusy, setTodoBusy] = useState(false);
  const [list, setList] = useState<NoteSummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestRef = useRef({ title: "", content: "" });
  const titleRef = useRef("");

  useEffect(() => setMounted(true), []);

  const formatUpdated = useCallback(
    (iso: string) => {
      try {
        return new Date(iso).toLocaleString(language === "pt" ? "pt-PT" : "en-GB", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });
      } catch {
        return "";
      }
    },
    [language]
  );

  const loadList = useCallback(async () => {
    setListLoading(true);
    try {
      const res = await fetch("/api/admin/notes");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.loadFailed"), "error");
        return;
      }
      setList(data.notes || []);
    } catch {
      toast(t("admin.notes.loadFailed"), "error");
    } finally {
      setListLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!float || float.mode !== "list" || float.minimized) return;
    void loadList();
  }, [float?.mode, float?.minimized, loadList, float]);

  useEffect(() => {
    if (!float || float.mode !== "note" || !float.noteId) {
      setNote(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await fetch(`/api/admin/notes/${float.noteId}`);
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data.note) {
          toast(data.error || t("admin.notes.loadFailed"), "error");
          showNotesList();
          return;
        }
        setNote(data.note);
        setTitle(data.note.title);
        titleRef.current = data.note.title;
        setContent(data.note.content || "");
        latestRef.current = {
          title: data.note.title,
          content: data.note.content || "",
        };
      } catch {
        if (!cancelled) {
          toast(t("admin.notes.loadFailed"), "error");
          showNotesList();
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [float?.mode, float?.noteId, showNotesList, t, float]);

  const persist = useCallback(
    async (nextTitle: string, nextContent: string) => {
      if (!float?.noteId || float.mode !== "note") return;
      setSaving(true);
      try {
        const res = await fetch(`/api/admin/notes/${float.noteId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: nextTitle, content: nextContent }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast(data.error || t("admin.notes.saveFailed"), "error");
        }
      } catch {
        toast(t("admin.notes.saveFailed"), "error");
      } finally {
        setSaving(false);
      }
    },
    [float?.noteId, float?.mode, t]
  );

  const scheduleSave = useCallback(
    (nextTitle: string, nextContent: string) => {
      latestRef.current = { title: nextTitle, content: nextContent };
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void persist(nextTitle, nextContent);
      }, 700);
    },
    [persist]
  );

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  // Flush pending edits when leaving a note (list switch / close / another note)
  useEffect(() => {
    const noteId = float?.mode === "note" ? float.noteId : null;
    return () => {
      if (!saveTimer.current || !noteId) return;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      const { title: nextTitle, content: nextContent } = latestRef.current;
      void fetch(`/api/admin/notes/${noteId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle, content: nextContent }),
      }).catch(() => {});
    };
  }, [float?.mode, float?.noteId]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current || !float) return;
      const size = SIZES[float.size];
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const x = Math.min(
        Math.max(8, dragRef.current.origX + dx),
        window.innerWidth - size.w - 8
      );
      const y = Math.min(
        Math.max(8, dragRef.current.origY + dy),
        window.innerHeight - 48
      );
      updateFloat({ x, y });
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [float, updateFloat]);

  useEffect(() => {
    const onSel = () => {
      const root = panelRef.current;
      if (!root) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) {
        setSelection("");
        return;
      }
      const anchor = sel.anchorNode;
      if (!anchor || !root.contains(anchor)) {
        setSelection("");
        return;
      }
      const text = sel.toString().trim();
      setSelection(text.slice(0, 200));
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);

  const flushSave = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      void persist(latestRef.current.title, latestRef.current.content);
    }
  }, [persist]);

  const addSelectionToTodo = async () => {
    const text = selection.trim();
    if (!text) return;
    setTodoBusy(true);
    try {
      const res = await fetch("/api/admin/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.todoFailed"), "error");
        return;
      }
      toast(t("admin.notes.todoCreated"), "success");
      setSelection("");
      window.getSelection()?.removeAllRanges();
    } catch {
      toast(t("admin.notes.todoFailed"), "error");
    } finally {
      setTodoBusy(false);
    }
  };

  const createNote = async () => {
    setCreating(true);
    try {
      flushSave();
      const res = await fetch("/api/admin/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: t("admin.notes.untitled"),
          visibility: "PRIVATE",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.note?.id) {
        toast(data.error || t("admin.notes.saveFailed"), "error");
        return;
      }
      toast(t("admin.notes.created"), "success");
      suspendNote(data.note.id);
    } catch {
      toast(t("admin.notes.saveFailed"), "error");
    } finally {
      setCreating(false);
    }
  };

  const backToList = () => {
    flushSave();
    showNotesList();
  };

  const openFull = () => {
    flushSave();
    closeFloat();
  };

  // Keep title in float state for the dock chip
  useEffect(() => {
    if (!float || float.mode !== "note" || !float.noteId || !title) return;
    if (float.title === title) return;
    updateFloat({ title });
  }, [float, title, updateFloat]);

  if (!mounted || !float) return null;

  const dockTitle =
    float.mode === "list"
      ? t("admin.notes.title")
      : title || float.title || t("admin.notes.untitled");

  if (float.minimized) {
    return createPortal(
      <div className="fixed bottom-3 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-1 sm:bottom-4 sm:left-auto sm:right-4 sm:translate-x-0">
        <button
          type="button"
          onClick={() => updateFloat({ minimized: false })}
          className="flex max-w-[min(20rem,calc(100vw-5rem))] items-center gap-2 rounded-full border border-brand-champagne/30 bg-white px-3 py-2 shadow-[0_12px_40px_rgba(43,38,32,0.2)] transition hover:border-pink-900/30 hover:bg-[#f7f5f2] dark:border-white/15 dark:bg-[#211f1c] dark:hover:bg-[#171614]"
          title={t("admin.notes.restoreFloat")}
        >
          <StickyNote className="h-3.5 w-3.5 shrink-0 text-pink-900 dark:text-brand-sweet-bianca" />
          <span className="min-w-0 truncate text-xs font-semibold text-[#211f1c] dark:text-white">
            {dockTitle}
          </span>
          <Maximize2 className="h-3.5 w-3.5 shrink-0 text-brand-champagne" />
        </button>
        <button
          type="button"
          onClick={closeFloat}
          className="rounded-full border border-brand-champagne/30 bg-white p-2 text-brand-champagne shadow-[0_12px_40px_rgba(43,38,32,0.2)] hover:bg-[#f7f5f2] hover:text-brand-black dark:border-white/15 dark:bg-[#211f1c] dark:hover:bg-[#171614] dark:hover:text-white"
          aria-label={t("admin.notes.closeFloat")}
          title={t("admin.notes.closeFloat")}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>,
      document.body
    );
  }

  const size = SIZES[float.size];
  const cycleSize = () => {
    const order: Array<"sm" | "md" | "lg"> = ["sm", "md", "lg"];
    const idx = order.indexOf(float.size);
    updateFloat({ size: order[(idx + 1) % order.length] });
  };

  const minimizeToDock = () => {
    flushSave();
    updateFloat({
      minimized: true,
      title:
        float.mode === "list"
          ? t("admin.notes.title")
          : latestRef.current.title || title || float.title,
    });
  };

  const headerTitle =
    float.mode === "list"
      ? t("admin.notes.title")
      : title || t("admin.notes.untitled");

  return createPortal(
    <div
      ref={panelRef}
      className="fixed z-[90] flex flex-col overflow-hidden rounded-md border border-brand-champagne/30 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.22)] dark:border-white/15 dark:bg-[#211f1c]"
      style={{
        left: float.x,
        top: float.y,
        width: size.w,
        height: size.h,
      }}
    >
      <div
        className="flex cursor-grab items-center gap-2 border-b border-brand-champagne/15 bg-[#f7f5f2] px-2 py-2 active:cursor-grabbing dark:border-white/10 dark:bg-[#171614]"
        onMouseDown={(e) => {
          if ((e.target as HTMLElement).closest("button,a")) return;
          dragRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: float.x,
            origY: float.y,
          };
          e.preventDefault();
        }}
      >
        <GripVertical className="h-4 w-4 shrink-0 text-brand-champagne" />
        {float.mode === "note" ? (
          <button
            type="button"
            onClick={backToList}
            className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
            title={t("admin.notes.backToList")}
            aria-label={t("admin.notes.backToList")}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        ) : (
          <StickyNote className="h-3.5 w-3.5 shrink-0 text-pink-900 dark:text-brand-sweet-bianca" />
        )}
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-[#211f1c] dark:text-white">
          {headerTitle}
        </span>
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-champagne" />
        ) : null}
        <button
          type="button"
          onClick={() => void createNote()}
          disabled={creating}
          className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black disabled:opacity-50 dark:hover:bg-white/10 dark:hover:text-white"
          title={t("admin.notes.new")}
          aria-label={t("admin.notes.new")}
        >
          {creating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Plus className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={minimizeToDock}
          className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
          title={t("admin.notes.minimizeFloat")}
          aria-label={t("admin.notes.minimizeFloat")}
        >
          <Minimize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={cycleSize}
          className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
          title={t("admin.notes.resize")}
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        {float.mode === "note" && float.noteId ? (
          <Link
            href={`/admin/notes?id=${float.noteId}`}
            onClick={openFull}
            className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
            title={t("admin.notes.openFull")}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <Link
            href="/admin/notes"
            onClick={closeFloat}
            className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
            title={t("admin.notes.openFullPage")}
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            flushSave();
            closeFloat();
          }}
          className="rounded p-1 text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
          aria-label={t("admin.notes.closeFloat")}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {float.mode === "list" ? (
        <div className="flex min-h-0 flex-1 flex-col">
          {listLoading ? (
            <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-brand-champagne" />
            </div>
          ) : list.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
              <StickyNote className="h-7 w-7 text-brand-champagne" />
              <p className="text-sm text-brand-champagne">{t("admin.notes.empty")}</p>
              <Button
                type="button"
                size="sm"
                disabled={creating}
                onClick={() => void createNote()}
                className="bg-brand-black text-white hover:bg-pink-900"
              >
                {creating ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                )}
                {t("admin.notes.new")}
              </Button>
            </div>
          ) : (
            <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
              {list.map((item) => {
                const preview = stripHtml(item.content).slice(0, 80);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => suspendNote(item.id)}
                      className="w-full rounded-md border border-transparent px-2.5 py-2 text-left hover:border-pink-900/20 hover:bg-brand-sweet-bianca/40 dark:hover:bg-white/5"
                    >
                      <div className="flex items-start gap-2">
                        <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-900 dark:text-brand-sweet-bianca" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[#211f1c] dark:text-white">
                            {item.title || t("admin.notes.untitled")}
                          </p>
                          <p className="mt-0.5 text-[11px] text-brand-champagne">
                            {item.visibility === "PUBLIC"
                              ? t("admin.notes.public")
                              : t("admin.notes.private")}
                            {" · "}
                            {formatUpdated(item.updatedAt)}
                          </p>
                          {preview ? (
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-[#211f1c]/70 dark:text-white/50">
                              {preview}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : loading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-brand-champagne" />
        </div>
      ) : !note ? null : (
        <>
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              titleRef.current = e.target.value;
              scheduleSave(e.target.value, content);
            }}
            className="shrink-0 border-b border-brand-champagne/10 bg-transparent px-3 py-2 text-sm font-medium text-[#211f1c] outline-none focus:bg-brand-sweet-bianca/20 dark:border-white/10 dark:text-white dark:focus:bg-white/5"
            placeholder={t("admin.notes.titlePlaceholder")}
          />
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <RichTextEditor
              key={note.id}
              content={content}
              compact
              toolbar="minimal"
              placeholder={t("admin.notes.contentPlaceholder")}
              onChange={(html) => {
                setContent(html);
                scheduleSave(titleRef.current, html);
              }}
            />
          </div>
          {selection ? (
            <div className="flex shrink-0 items-center gap-2 border-t border-brand-champagne/15 px-2 py-2 dark:border-white/10">
              <Button
                type="button"
                size="sm"
                disabled={todoBusy}
                onClick={() => void addSelectionToTodo()}
                className="bg-brand-black text-white hover:bg-pink-900"
              >
                {todoBusy ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ListTodo className="mr-1.5 h-3.5 w-3.5" />
                )}
                {t("admin.notes.addSelectionToTodo")}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>,
    document.body
  );
}
