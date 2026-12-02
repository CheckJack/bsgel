"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Copy,
  ExternalLink,
  FileText,
  ImageIcon,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

type ResourceType = "LINK" | "FILE" | "MEDIA";

type Category = {
  id: string;
  name: string;
  slug: string;
};

type Resource = {
  id: string;
  name: string;
  description: string | null;
  type: ResourceType;
  url: string | null;
  mimeType: string | null;
  size: number | null;
  createdAt: string;
  categories: Array<{ category: Category }>;
  createdBy?: { id: string; name: string | null; email: string } | null;
};

const emptyForm = () => ({
  name: "",
  description: "",
  type: "LINK" as ResourceType,
  url: "",
  categoryIds: [] as string[],
  file: null as File | null,
});

function formatBytes(n: number | null | undefined) {
  if (n == null) return "—";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageMime(mime: string | null | undefined, url?: string | null) {
  if (mime?.startsWith("image/")) return true;
  return !!url && /\.(png|jpe?g|gif|webp|svg|avif)(\?|$)/i.test(url);
}

function isVideoMime(mime: string | null | undefined, url?: string | null) {
  if (mime?.startsWith("video/")) return true;
  return !!url && /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);
}

function isAudioMime(mime: string | null | undefined, url?: string | null) {
  if (mime?.startsWith("audio/")) return true;
  return !!url && /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(url);
}

function isPdfMime(mime: string | null | undefined, url?: string | null) {
  if (mime === "application/pdf") return true;
  return !!url && /\.pdf(\?|$)/i.test(url);
}

function ResourceHoverShell({
  resource,
  typeLabel,
  t,
  children,
}: {
  resource: Resource;
  typeLabel: Record<ResourceType, string>;
  t: (k: any) => string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLTableRowElement>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const clearTimer = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  const show = () => {
    clearTimer();
    timer.current = setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (!r) return;
      const width = 300;
      const estHeight = 280;
      const left = Math.min(
        Math.max(8, r.left + 48),
        Math.max(8, window.innerWidth - width - 8)
      );
      const top =
        r.bottom + 8 + estHeight > window.innerHeight
          ? Math.max(8, r.top - 8 - estHeight)
          : r.bottom + 8;
      setPos({ top, left });
      setOpen(true);
    }, 180);
  };

  const hide = () => {
    clearTimer();
    timer.current = setTimeout(() => setOpen(false), 120);
  };

  useEffect(() => () => clearTimer(), []);

  return (
    <>
      <tr
        ref={ref}
        className="group transition-colors hover:bg-[#f7f5f2]/70 dark:hover:bg-white/[0.03]"
        onMouseEnter={show}
        onMouseLeave={hide}
      >
        {children}
      </tr>
      {mounted &&
        open &&
        createPortal(
          <div
            className="pointer-events-auto fixed z-[60] w-[300px] overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-xl dark:border-white/10 dark:bg-[#211f1c]"
            style={{ top: pos.top, left: pos.left }}
            onMouseEnter={() => {
              clearTimer();
              setOpen(true);
            }}
            onMouseLeave={hide}
          >
            <ResourcePreviewBody
              resource={resource}
              typeLabel={typeLabel}
              t={t}
            />
          </div>,
          document.body
        )}
    </>
  );
}

function ResourcePreviewBody({
  resource,
  typeLabel,
  t,
}: {
  resource: Resource;
  typeLabel: Record<ResourceType, string>;
  t: (k: any) => string;
}) {
  const url = resource.url;
  const mime = resource.mimeType;

  let media: ReactNode = null;
  if (url && isImageMime(mime, url)) {
    media = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        className="h-40 w-full object-cover"
      />
    );
  } else if (url && isVideoMime(mime, url)) {
    media = (
      <video
        src={url}
        className="h-40 w-full bg-black object-contain"
        controls
        muted
        preload="metadata"
      />
    );
  } else if (url && isAudioMime(mime, url)) {
    media = (
      <div className="bg-[#f7f5f2] px-3 py-4 dark:bg-white/5">
        <audio src={url} controls className="w-full" preload="metadata" />
      </div>
    );
  } else if (url && isPdfMime(mime, url)) {
    media = (
      <iframe
        src={url}
        title={resource.name}
        className="h-44 w-full border-0 bg-[#f7f5f2] dark:bg-white/5"
      />
    );
  }

  return (
    <div>
      {media}
      <div className="space-y-1.5 p-2.5">
        <div>
          <p className="text-[13px] font-semibold leading-snug text-[#211f1c] dark:text-white">
            {resource.name}
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wide text-brand-champagne">
            {typeLabel[resource.type]}
            {resource.type !== "LINK" && resource.size != null
              ? ` · ${formatBytes(resource.size)}`
              : ""}
          </p>
        </div>
        {resource.description ? (
          <p className="line-clamp-3 text-xs leading-relaxed text-[#211f1c]/90 dark:text-white/80">
            {resource.description}
          </p>
        ) : null}
        {resource.type === "LINK" && url ? (
          <p className="truncate text-[11px] text-brand-champagne">{url}</p>
        ) : null}
        {!media && !resource.description && resource.type !== "LINK" ? (
          <p className="text-[11px] italic text-brand-champagne/70">
            {t("admin.resources.noPreview")}
          </p>
        ) : null}
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
            onClick={(e) => e.stopPropagation()}
          >
            {t("admin.resources.openResource")}
            <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <p className="text-[11px] italic text-brand-champagne/70">
            {t("admin.resources.noPreview")}
          </p>
        )}
      </div>
    </div>
  );
}

export default function AdminResourcesPage() {
  const { t } = useLanguage();
  const [resources, setResources] = useState<Resource[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | ResourceType>("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [savingCategory, setSavingCategory] = useState(false);
  const newCategoryInputRef = useRef<HTMLInputElement>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/resource-categories");
      const data = await res.json().catch(() => ({}));
      if (res.ok) setCategories(data.categories || []);
    } catch {
      // ignore
    }
  }, []);

  const loadResources = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (typeFilter !== "all") params.set("type", typeFilter);
      if (categoryFilter) params.set("categoryId", categoryFilter);
      const res = await fetch(`/api/admin/resources?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.resources.loadFailed"), "error");
        setResources([]);
        return;
      }
      setResources(data.resources || []);
    } catch {
      toast(t("admin.resources.loadFailed"), "error");
      setResources([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, typeFilter, categoryFilter, t]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    const timer = setTimeout(() => void loadResources(), 200);
    return () => clearTimeout(timer);
  }, [loadResources]);

  const typeLabel = useMemo(
    () => ({
      LINK: t("admin.resources.typeLink"),
      FILE: t("admin.resources.typeFile"),
      MEDIA: t("admin.resources.typeMedia"),
    }),
    [t]
  );

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setShowForm(false);
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const openEdit = (resource: Resource) => {
    setEditingId(resource.id);
    setForm({
      name: resource.name,
      description: resource.description || "",
      type: resource.type,
      url: resource.type === "LINK" ? resource.url || "" : "",
      categoryIds: resource.categories.map((c) => c.category.id),
      file: null,
    });
    setShowForm(true);
  };

  const toggleCategory = (id: string) => {
    setForm((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(id)
        ? prev.categoryIds.filter((c) => c !== id)
        : [...prev.categoryIds, id],
    }));
  };

  useEffect(() => {
    if (addingCategory) {
      newCategoryInputRef.current?.focus();
    }
  }, [addingCategory]);

  const cancelNewCategory = () => {
    setAddingCategory(false);
    setNewCategoryName("");
  };

  const createCategoryInline = async () => {
    const name = newCategoryName.trim();
    if (!name || savingCategory) return;

    const existing = categories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      setForm((prev) => ({
        ...prev,
        categoryIds: prev.categoryIds.includes(existing.id)
          ? prev.categoryIds
          : [...prev.categoryIds, existing.id],
      }));
      cancelNewCategory();
      return;
    }

    setSavingCategory(true);
    try {
      const res = await fetch("/api/admin/resource-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.resources.categorySaveFailed"), "error");
        return;
      }
      const created = data.category as Category;
      setCategories((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setForm((prev) => ({
        ...prev,
        categoryIds: [...prev.categoryIds, created.id],
      }));
      toast(t("admin.resources.categoryCreated"), "success");
      cancelNewCategory();
    } catch {
      toast(t("admin.resources.categorySaveFailed"), "error");
    } finally {
      setSavingCategory(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast(t("admin.resources.nameRequired"), "error");
      return;
    }
    if (form.type === "LINK" && !form.url.trim()) {
      toast(t("admin.resources.urlRequired"), "error");
      return;
    }
    if (!editingId && form.type !== "LINK" && !form.file) {
      toast(t("admin.resources.fileRequired"), "error");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.set("name", form.name.trim());
      fd.set("description", form.description.trim());
      fd.set("type", form.type);
      fd.set("categoryIds", JSON.stringify(form.categoryIds));
      if (form.type === "LINK") fd.set("url", form.url.trim());
      if (form.file) fd.set("file", form.file);

      const res = await fetch(
        editingId ? `/api/admin/resources/${editingId}` : "/api/admin/resources",
        { method: editingId ? "PATCH" : "POST", body: fd }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.resources.saveFailed"), "error");
        return;
      }
      toast(
        editingId ? t("admin.resources.updated") : t("admin.resources.created"),
        "success"
      );
      resetForm();
      void loadResources();
    } catch {
      toast(t("admin.resources.saveFailed"), "error");
    } finally {
      setSaving(false);
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t("admin.resources.linkCopied"), "success");
    } catch {
      toast(t("admin.resources.copyFailed"), "error");
    }
  };

  const handleDelete = async (resource: Resource) => {
    if (!confirm(t("admin.resources.deleteConfirm", { name: resource.name }))) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/resources/${resource.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.resources.deleteFailed"), "error");
        return;
      }
      toast(t("admin.resources.deleted"), "success");
      void loadResources();
    } catch {
      toast(t("admin.resources.deleteFailed"), "error");
    }
  };

  const TypeIcon = ({ type }: { type: ResourceType }) => {
    if (type === "LINK") return <Link2 className="h-4 w-4" />;
    if (type === "MEDIA") return <ImageIcon className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  return (
    <div>
      <div className="mb-6 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          {t("admin.resources.title")}
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          {t("admin.resources.subtitle")}
        </p>
      </div>

      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne dark:text-white/40" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("admin.resources.searchPlaceholder")}
                  className="w-full rounded-lg border border-brand-champagne/25 bg-white py-2 pl-10 pr-4 text-sm text-[#211f1c] placeholder:text-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white dark:placeholder:text-brand-champagne"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as "all" | ResourceType)
                }
                className="rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
              >
                <option value="all">{t("admin.resources.allTypes")}</option>
                <option value="LINK">{typeLabel.LINK}</option>
                <option value="FILE">{typeLabel.FILE}</option>
                <option value="MEDIA">{typeLabel.MEDIA}</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
              >
                <option value="">{t("admin.resources.allCategories")}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <Button
              onClick={openCreate}
              className="bg-brand-black text-white hover:bg-pink-900"
            >
              <Plus className="mr-2 h-4 w-4" />
              {t("admin.resources.addResource")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {showForm && (
        <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-5">
            <h2 className="mb-4 text-lg font-semibold text-[#211f1c] dark:text-white">
              {editingId
                ? t("admin.resources.editResource")
                : t("admin.resources.newResource")}
            </h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {t("admin.resources.name")}
                  </label>
                  <input
                    value={form.name}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {t("admin.resources.type")}
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        type: e.target.value as ResourceType,
                        file: null,
                      }))
                    }
                    className="w-full rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                  >
                    <option value="LINK">{typeLabel.LINK}</option>
                    <option value="FILE">{typeLabel.FILE}</option>
                    <option value="MEDIA">{typeLabel.MEDIA}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                  {t("admin.resources.description")}
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, description: e.target.value }))
                  }
                  rows={3}
                  className="w-full rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                />
              </div>

              {form.type === "LINK" ? (
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {t("admin.resources.url")}
                  </label>
                  <input
                    type="url"
                    value={form.url}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, url: e.target.value }))
                    }
                    placeholder="https://"
                    className="w-full rounded-lg border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                    required
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {editingId
                      ? t("admin.resources.replaceFile")
                      : t("admin.resources.file")}
                  </label>
                  <input
                    type="file"
                    accept={
                      form.type === "MEDIA"
                        ? "image/*,video/*,audio/*"
                        : ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.csv"
                    }
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        file: e.target.files?.[0] || null,
                      }))
                    }
                    className="w-full text-sm text-[#211f1c] file:mr-3 file:rounded-md file:border-0 file:bg-brand-sweet-bianca/70 file:px-3 file:py-2 file:text-sm file:font-medium file:text-pink-900 dark:text-white"
                    required={!editingId}
                  />
                  <p className="mt-1 text-xs text-brand-champagne">
                    {t("admin.resources.fileHint")}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                  {t("admin.resources.categories")}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {categories.map((c) => {
                    const active = form.categoryIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCategory(c.id)}
                        className={
                          active
                            ? "rounded-md border border-pink-900 bg-brand-sweet-bianca/70 px-3 py-1.5 text-xs font-medium text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                            : "rounded-md border border-brand-champagne/25 px-3 py-1.5 text-xs font-medium text-[#211f1c] dark:border-white/10 dark:text-white/80"
                        }
                      >
                        {c.name}
                      </button>
                    );
                  })}
                  {addingCategory ? (
                    <input
                      ref={newCategoryInputRef}
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void createCategoryInline();
                        }
                        if (e.key === "Escape") {
                          e.preventDefault();
                          cancelNewCategory();
                        }
                      }}
                      onBlur={() => {
                        if (savingCategory) return;
                        if (!newCategoryName.trim()) cancelNewCategory();
                      }}
                      disabled={savingCategory}
                      placeholder={t("admin.resources.newCategoryPlaceholder")}
                      className="h-8 w-40 rounded-md border border-brand-champagne/25 bg-white px-2 text-xs text-[#211f1c] placeholder:text-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingCategory(true)}
                      title={t("admin.resources.addCategory")}
                      aria-label={t("admin.resources.addCategory")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-dashed border-brand-champagne/40 text-brand-champagne transition-colors hover:border-pink-900 hover:text-pink-900 dark:border-white/20 dark:hover:border-brand-sweet-bianca dark:hover:text-brand-sweet-bianca"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  type="submit"
                  disabled={saving}
                  className="bg-brand-black text-white hover:bg-pink-900"
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  {editingId
                    ? t("admin.resources.saveResource")
                    : t("admin.resources.createResource")}
                </Button>
                <Button type="button" variant="outline" onClick={resetForm}>
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {(isLoading || resources.length > 0 || !showForm) && (
      <Card className="overflow-hidden border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex min-h-[320px] items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
            </div>
          ) : resources.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="mb-4 text-sm text-brand-champagne">
                {t("admin.resources.empty")}
              </p>
              <Button
                onClick={openCreate}
                className="bg-brand-black text-white hover:bg-pink-900"
              >
                <Plus className="mr-2 h-4 w-4" />
                {t("admin.resources.addResource")}
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55">
                      {t("admin.resources.name")}
                    </th>
                    <th
                      className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55`}
                    >
                      {t("admin.resources.type")}
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55">
                      {t("admin.resources.categories")}
                    </th>
                    <th
                      className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55`}
                    >
                      {t("admin.resources.size")}
                    </th>
                    <th className="px-4 py-4 text-right text-xs font-semibold uppercase tracking-wider text-brand-champagne dark:text-white/55 sm:px-6">
                      {t("admin.resources.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {resources.map((resource) => (
                    <ResourceHoverShell
                      key={resource.id}
                      resource={resource}
                      typeLabel={typeLabel}
                      t={t}
                    >
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-[#211f1c] dark:text-white">
                          {resource.name}
                        </div>
                        {resource.description ? (
                          <div className="mt-0.5 line-clamp-2 text-xs text-brand-champagne">
                            {resource.description}
                          </div>
                        ) : null}
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-sweet-bianca/50 px-2 py-1 text-xs font-medium text-pink-900 dark:bg-brand-sweet-bianca/10 dark:text-brand-sweet-bianca">
                          <TypeIcon type={resource.type} />
                          {typeLabel[resource.type]}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {resource.categories.length === 0 ? (
                          <span className="text-xs text-brand-champagne">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {resource.categories.map(({ category }) => (
                              <span
                                key={category.id}
                                className="rounded bg-[#f7f5f2] px-2 py-0.5 text-[11px] text-[#514c45] dark:bg-white/10 dark:text-white/70"
                              >
                                {category.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td
                        className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-sm text-[#211f1c] dark:text-white`}
                      >
                        {resource.type === "LINK"
                          ? "—"
                          : formatBytes(resource.size)}
                      </td>
                      <td
                        className={`${ADMIN_COL_ACTIONS} whitespace-nowrap px-4 py-4 text-right sm:px-6`}
                        onMouseEnter={(e) => e.stopPropagation()}
                      >
                        <AdminRowActions
                          menuLabel={t("admin.resources.actions")}
                          actions={[
                            ...(resource.url
                              ? [
                                  {
                                    id: "open",
                                    label: t("admin.resources.open"),
                                    icon: (
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    ),
                                    href: resource.url,
                                    external: true,
                                  },
                                ]
                              : []),
                            ...(resource.type === "LINK" && resource.url
                              ? [
                                  {
                                    id: "copy",
                                    label: t("admin.resources.copyLink"),
                                    icon: <Copy className="h-3.5 w-3.5" />,
                                    onClick: () =>
                                      void copyLink(resource.url as string),
                                  },
                                ]
                              : []),
                            {
                              id: "edit",
                              label: t("common.edit"),
                              icon: <Pencil className="h-3.5 w-3.5" />,
                              onClick: () => openEdit(resource),
                            },
                            {
                              id: "delete",
                              label: t("common.delete"),
                              icon: <Trash2 className="h-3.5 w-3.5" />,
                              variant: "outline" as const,
                              className:
                                "border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/40 dark:text-red-400 dark:hover:bg-red-950/40",
                              onClick: () => handleDelete(resource),
                            },
                          ]}
                        />
                      </td>
                    </ResourceHoverShell>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      )}
    </div>
  );
}
