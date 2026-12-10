"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  ImageIcon,
  Library,
  Link2,
  ListTodo,
  Loader2,
  Paperclip,
  Plus,
  Search,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { useLanguage } from "@/contexts/language-context";
import { useAdminNoteFloat } from "@/contexts/admin-note-float-context";

type Visibility = "PRIVATE" | "PUBLIC";
type AttachmentType = "LINK" | "FILE" | "MEDIA";

type AdminUser = { id: string; name: string | null; email: string };

type Attachment = {
  id: string;
  name: string;
  type: AttachmentType;
  url: string;
  mimeType: string | null;
  size: number | null;
};

type Note = {
  id: string;
  title: string;
  content: string;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
  createdBy: AdminUser | null;
  updatedBy: AdminUser | null;
  attachments: Attachment[];
  _count?: { attachments: number };
};

function formatBytes(n: number | null | undefined) {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function stripHtml(html: string | null | undefined) {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function AdminNotesPageContent() {
  const { t, language } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { suspendNote, float, closeFloat } = useAdminNoteFloat();

  const [notes, setNotes] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | Visibility>(
    "all"
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [active, setActive] = useState<Note | null>(null);
  const [loadingNote, setLoadingNote] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("PRIVATE");
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selection, setSelection] = useState("");
  const [todoBusy, setTodoBusy] = useState(false);
  const [attachBusy, setAttachBusy] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [linkFormOpen, setLinkFormOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkName, setLinkName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRootRef = useRef<HTMLDivElement>(null);
  const skipNextAutosave = useRef(false);

  const loadList = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setIsLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("q", search.trim());
        if (visibilityFilter !== "all") params.set("visibility", visibilityFilter);
        const res = await fetch(`/api/admin/notes?${params.toString()}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast(data.error || t("admin.notes.loadFailed"), "error");
          return;
        }
        setNotes(data.notes || []);
      } catch {
        toast(t("admin.notes.loadFailed"), "error");
      } finally {
        if (!opts?.silent) setIsLoading(false);
      }
    },
    [search, visibilityFilter, t]
  );

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!attachMenuOpen && !linkFormOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (attachMenuRef.current?.contains(e.target as Node)) return;
      setAttachMenuOpen(false);
      setLinkFormOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAttachMenuOpen(false);
        setLinkFormOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [attachMenuOpen, linkFormOpen]);

  const openNote = useCallback(
    async (id: string) => {
      setSelectedId(id);
      setLoadingNote(true);
      skipNextAutosave.current = true;
      try {
        const res = await fetch(`/api/admin/notes/${id}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.note) {
          toast(data.error || t("admin.notes.loadFailed"), "error");
          return;
        }
        const note = data.note as Note;
        setActive(note);
        setTitle(note.title);
        setContent(note.content || "");
        setVisibility(note.visibility);
        setAttachMenuOpen(false);
        setLinkFormOpen(false);
        setLinkUrl("");
        setLinkName("");
        router.replace(`/admin/notes?id=${id}`, { scroll: false });
      } catch {
        toast(t("admin.notes.loadFailed"), "error");
      } finally {
        setLoadingNote(false);
      }
    },
    [router, t]
  );

  useEffect(() => {
    const id = searchParams.get("id");
    if (id && id !== selectedId) {
      void openNote(id);
    }
    if (id && float?.mode === "note" && float.noteId === id) {
      closeFloat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const persist = useCallback(
    async (patch: {
      title?: string;
      content?: string;
      visibility?: Visibility;
    }) => {
      if (!selectedId) return;
      setSaving(true);
      try {
        const res = await fetch(`/api/admin/notes/${selectedId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast(data.error || t("admin.notes.saveFailed"), "error");
          return;
        }
        setActive(data.note);
        setNotes((prev) =>
          prev.map((n) =>
            n.id === data.note.id
              ? {
                  ...n,
                  title: data.note.title,
                  visibility: data.note.visibility,
                  updatedAt: data.note.updatedAt,
                  updatedBy: data.note.updatedBy,
                }
              : n
          )
        );
      } catch {
        toast(t("admin.notes.saveFailed"), "error");
      } finally {
        setSaving(false);
      }
    },
    [selectedId, t]
  );

  const scheduleSave = useCallback(
    (patch: { title?: string; content?: string }) => {
      if (skipNextAutosave.current) {
        skipNextAutosave.current = false;
        return;
      }
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void persist(patch);
      }, 800);
    },
    [persist]
  );

  useEffect(() => {
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    const onSel = () => {
      const root = editorRootRef.current;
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
      setSelection(sel.toString().trim().slice(0, 200));
    };
    document.addEventListener("selectionchange", onSel);
    return () => document.removeEventListener("selectionchange", onSel);
  }, []);

  const createNote = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/admin/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: t("admin.notes.untitled"), visibility: "PRIVATE" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.saveFailed"), "error");
        return;
      }
      toast(t("admin.notes.created"), "success");
      await loadList({ silent: true });
      await openNote(data.note.id);
    } catch {
      toast(t("admin.notes.saveFailed"), "error");
    } finally {
      setCreating(false);
    }
  };

  const deleteNote = async () => {
    if (!active) return;
    if (!confirm(t("admin.notes.deleteConfirm", { title: active.title }))) return;
    try {
      const res = await fetch(`/api/admin/notes/${active.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.deleteFailed"), "error");
        return;
      }
      toast(t("admin.notes.deleted"), "success");
      if (float?.noteId === active.id) closeFloat();
      setActive(null);
      setSelectedId(null);
      setTitle("");
      setContent("");
      router.replace("/admin/notes", { scroll: false });
      await loadList({ silent: true });
    } catch {
      toast(t("admin.notes.deleteFailed"), "error");
    }
  };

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

  const uploadAttachment = async (
    type: AttachmentType,
    opts: { file?: File; url?: string; name?: string }
  ) => {
    if (!selectedId) return;
    setAttachBusy(true);
    try {
      const fd = new FormData();
      fd.set("type", type);
      if (opts.name) fd.set("name", opts.name);
      if (opts.url) fd.set("url", opts.url);
      if (opts.file) fd.set("file", opts.file);
      const res = await fetch(`/api/admin/notes/${selectedId}/attachments`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.attachFailed"), "error");
        return;
      }
      setActive(data.note);
      toast(t("admin.notes.attached"), "success");
      await loadList({ silent: true });
    } catch {
      toast(t("admin.notes.attachFailed"), "error");
    } finally {
      setAttachBusy(false);
    }
  };

  const deleteAttachment = async (attachmentId: string) => {
    if (!selectedId) return;
    try {
      const res = await fetch(
        `/api/admin/notes/${selectedId}/attachments/${attachmentId}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.attachDeleteFailed"), "error");
        return;
      }
      setActive((prev) =>
        prev
          ? {
              ...prev,
              attachments: prev.attachments.filter((a) => a.id !== attachmentId),
            }
          : prev
      );
      toast(t("admin.notes.attachDeleted"), "success");
      await loadList({ silent: true });
    } catch {
      toast(t("admin.notes.attachDeleteFailed"), "error");
    }
  };

  const pushToResources = async (attachmentId: string) => {
    if (!selectedId) return;
    try {
      const res = await fetch(
        `/api/admin/notes/${selectedId}/attachments/${attachmentId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "to-resource" }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.notes.toResourceFailed"), "error");
        return;
      }
      toast(t("admin.notes.toResourceOk"), "success");
    } catch {
      toast(t("admin.notes.toResourceFailed"), "error");
    }
  };

  const formatUpdated = (iso: string) =>
    new Date(iso).toLocaleString(language === "pt" ? "pt-PT" : "en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const chips = useMemo(
    () =>
      [
        { id: "all" as const, label: t("admin.notes.filterAll") },
        { id: "PRIVATE" as const, label: t("admin.notes.filterPrivate") },
        { id: "PUBLIC" as const, label: t("admin.notes.filterPublic") },
      ] as const,
    [t]
  );

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.notes.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.notes.subtitle")}
          </p>
        </div>
        <Button
          type="button"
          onClick={() => void createNote()}
          disabled={creating}
          className="bg-brand-black text-white hover:bg-pink-900"
        >
          {creating ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-2 h-4 w-4" />
          )}
          {t("admin.notes.new")}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="space-y-3 p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("admin.notes.searchPlaceholder")}
                className="w-full rounded-lg border border-brand-champagne/25 bg-white py-2 pl-10 pr-3 text-sm text-[#211f1c] placeholder:text-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {chips.map((chip) => {
                const activeChip = visibilityFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setVisibilityFilter(chip.id)}
                    className={
                      activeChip
                        ? "rounded-md border border-pink-900 bg-brand-sweet-bianca/70 px-2.5 py-1 text-[11px] font-medium text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                        : "rounded-md border border-brand-champagne/25 px-2.5 py-1 text-[11px] font-medium text-[#211f1c] dark:border-white/10 dark:text-white/80"
                    }
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {isLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-5 w-5 animate-spin text-brand-champagne" />
              </div>
            ) : notes.length === 0 ? (
              <p className="py-8 text-center text-sm text-brand-champagne">
                {t("admin.notes.empty")}
              </p>
            ) : (
              <ul className="max-h-[min(70vh,640px)] space-y-1 overflow-y-auto">
                {notes.map((note) => {
                  const selected = note.id === selectedId;
                  return (
                    <li key={note.id}>
                      <button
                        type="button"
                        onClick={() => void openNote(note.id)}
                        className={
                          selected
                            ? "w-full rounded-md border border-pink-900/30 bg-brand-sweet-bianca/50 px-3 py-2.5 text-left dark:bg-brand-sweet-bianca/10"
                            : "w-full rounded-md border border-transparent px-3 py-2.5 text-left hover:bg-[#f7f5f2] dark:hover:bg-white/5"
                        }
                      >
                        <div className="flex items-start gap-2">
                          <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-900 dark:text-brand-sweet-bianca" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[#211f1c] dark:text-white">
                              {note.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-brand-champagne">
                              {note.visibility === "PUBLIC"
                                ? t("admin.notes.public")
                                : t("admin.notes.private")}
                              {" · "}
                              {formatUpdated(note.updatedAt)}
                            </p>
                          </div>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-0">
            {!selectedId ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                <StickyNote className="h-8 w-8 text-brand-champagne" />
                <p className="text-sm text-brand-champagne">{t("admin.notes.selectHint")}</p>
              </div>
            ) : loadingNote ? (
              <div className="flex min-h-[420px] items-center justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
              </div>
            ) : (
              <div className="flex flex-col">
                <div className="flex flex-wrap items-center gap-2 border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10 sm:px-5">
                  <select
                    value={visibility}
                    onChange={(e) => {
                      const v = e.target.value as Visibility;
                      setVisibility(v);
                      void persist({ visibility: v });
                    }}
                    className="rounded-md border border-brand-champagne/25 bg-white px-2 py-1.5 text-xs text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                  >
                    <option value="PRIVATE">{t("admin.notes.private")}</option>
                    <option value="PUBLIC">{t("admin.notes.public")}</option>
                  </select>
                  <span className="text-xs text-brand-champagne">
                    {saving ? t("admin.notes.saving") : t("admin.notes.saved")}
                  </span>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {selection ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={todoBusy}
                        onClick={() => void addSelectionToTodo()}
                      >
                        {todoBusy ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ListTodo className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        {t("admin.notes.addSelectionToTodo")}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!selectedId) return;
                        suspendNote(selectedId);
                        toast(t("admin.notes.suspended"), "success");
                      }}
                    >
                      <StickyNote className="mr-1.5 h-3.5 w-3.5" />
                      {t("admin.notes.suspend")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/40"
                      onClick={() => void deleteNote()}
                    >
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      {t("admin.notes.delete")}
                    </Button>
                  </div>
                </div>

                <div className="space-y-4 px-4 py-4 sm:px-5">
                  <input
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      scheduleSave({ title: e.target.value, content });
                    }}
                    className="w-full border-0 border-b border-brand-champagne/15 bg-transparent pb-2 text-xl font-semibold text-[#211f1c] outline-none focus:border-pink-900 dark:border-white/10 dark:text-white"
                    placeholder={t("admin.notes.titlePlaceholder")}
                  />

                  <div ref={editorRootRef}>
                    <RichTextEditor
                      content={content}
                      toolbar="notes"
                      onChange={(html) => {
                        setContent(html);
                        scheduleSave({ title, content: html });
                      }}
                      placeholder={t("admin.notes.contentPlaceholder")}
                      toolbarEnd={
                        <div ref={attachMenuRef} className="relative">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={attachBusy}
                            title={t("admin.notes.attachments")}
                            aria-label={t("admin.notes.attachments")}
                            aria-expanded={attachMenuOpen || linkFormOpen}
                            onClick={() => {
                              setLinkFormOpen(false);
                              setAttachMenuOpen((o) => !o);
                            }}
                            className={
                              attachMenuOpen || linkFormOpen
                                ? "bg-brand-sweet-bianca dark:bg-white/15"
                                : ""
                            }
                          >
                            {attachBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Paperclip className="h-4 w-4" />
                            )}
                            {active?.attachments?.length ? (
                              <span className="ml-1 text-[10px] font-medium text-brand-champagne">
                                {active.attachments.length}
                              </span>
                            ) : null}
                          </Button>

                          {attachMenuOpen ? (
                            <div className="absolute right-0 top-full z-50 mt-1 w-44 overflow-hidden rounded-md border border-brand-champagne/25 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-[#282521]">
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#211f1c] hover:bg-[#f7f5f2] dark:text-white dark:hover:bg-white/5"
                                onClick={() => {
                                  setAttachMenuOpen(false);
                                  setLinkFormOpen(true);
                                }}
                              >
                                <Link2 className="h-3.5 w-3.5 text-brand-champagne" />
                                {t("admin.notes.addLink")}
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#211f1c] hover:bg-[#f7f5f2] dark:text-white dark:hover:bg-white/5"
                                onClick={() => {
                                  setAttachMenuOpen(false);
                                  fileInputRef.current?.click();
                                }}
                              >
                                <FileText className="h-3.5 w-3.5 text-brand-champagne" />
                                {t("admin.notes.addFile")}
                              </button>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs text-[#211f1c] hover:bg-[#f7f5f2] dark:text-white dark:hover:bg-white/5"
                                onClick={() => {
                                  setAttachMenuOpen(false);
                                  mediaInputRef.current?.click();
                                }}
                              >
                                <ImageIcon className="h-3.5 w-3.5 text-brand-champagne" />
                                {t("admin.notes.addMedia")}
                              </button>
                            </div>
                          ) : null}

                          {linkFormOpen ? (
                            <div className="absolute right-0 top-full z-50 mt-1 w-[min(calc(100vw-2rem),18rem)] space-y-2 rounded-md border border-brand-champagne/25 bg-white p-3 shadow-lg dark:border-white/10 dark:bg-[#282521]">
                              <input
                                value={linkName}
                                onChange={(e) => setLinkName(e.target.value)}
                                placeholder={t("admin.notes.linkName")}
                                className="w-full rounded-md border border-brand-champagne/25 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                              />
                              <input
                                value={linkUrl}
                                onChange={(e) => setLinkUrl(e.target.value)}
                                placeholder={t("admin.notes.linkUrl")}
                                autoFocus
                                className="w-full rounded-md border border-brand-champagne/25 bg-white px-2 py-1.5 text-xs dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && linkUrl.trim()) {
                                    e.preventDefault();
                                    void uploadAttachment("LINK", {
                                      url: linkUrl.trim(),
                                      name: linkName.trim() || linkUrl.trim(),
                                    }).then(() => {
                                      setLinkUrl("");
                                      setLinkName("");
                                      setLinkFormOpen(false);
                                    });
                                  }
                                }}
                              />
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setLinkFormOpen(false);
                                    setLinkUrl("");
                                    setLinkName("");
                                  }}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={attachBusy || !linkUrl.trim()}
                                  className="bg-pink-900 text-white hover:bg-pink-950"
                                  onClick={() => {
                                    void uploadAttachment("LINK", {
                                      url: linkUrl.trim(),
                                      name: linkName.trim() || linkUrl.trim(),
                                    }).then(() => {
                                      setLinkUrl("");
                                      setLinkName("");
                                      setLinkFormOpen(false);
                                    });
                                  }}
                                >
                                  {t("admin.notes.addLink")}
                                </Button>
                              </div>
                            </div>
                          ) : null}

                          <input
                            ref={fileInputRef}
                            type="file"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) void uploadAttachment("FILE", { file });
                            }}
                          />
                          <input
                            ref={mediaInputRef}
                            type="file"
                            accept="image/*,video/*,audio/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) void uploadAttachment("MEDIA", { file });
                            }}
                          />
                        </div>
                      }
                    />
                  </div>

                  {attachBusy ? (
                    <div className="flex items-center gap-2 text-[11px] text-brand-champagne">
                      <Upload className="h-3.5 w-3.5" />
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      {t("admin.notes.uploading")}
                    </div>
                  ) : null}

                  {active?.attachments?.length ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {active.attachments.map((att) => (
                        <li
                          key={att.id}
                          className="group inline-flex max-w-full items-center gap-1.5 rounded-md bg-[#f7f5f2] px-2 py-1 text-xs text-[#211f1c] dark:bg-white/5 dark:text-white"
                        >
                          {att.type === "LINK" ? (
                            <Link2 className="h-3 w-3 shrink-0 text-brand-champagne" />
                          ) : att.type === "MEDIA" ? (
                            <ImageIcon className="h-3 w-3 shrink-0 text-brand-champagne" />
                          ) : (
                            <FileText className="h-3 w-3 shrink-0 text-brand-champagne" />
                          )}
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="min-w-0 truncate hover:underline"
                            title={att.name}
                          >
                            {att.name}
                          </a>
                          {att.type !== "LINK" && att.size != null ? (
                            <span className="shrink-0 text-[10px] text-brand-champagne">
                              {formatBytes(att.size)}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            title={t("admin.notes.sendToResources")}
                            onClick={() => void pushToResources(att.id)}
                            className="shrink-0 rounded p-0.5 text-brand-champagne opacity-70 hover:bg-white hover:opacity-100 dark:hover:bg-white/10"
                          >
                            <Library className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title={t("common.delete")}
                            onClick={() => void deleteAttachment(att.id)}
                            className="shrink-0 rounded p-0.5 text-brand-champagne opacity-70 hover:bg-red-50 hover:text-red-600 hover:opacity-100 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function AdminNotesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      }
    >
      <AdminNotesPageContent />
    </Suspense>
  );
}
