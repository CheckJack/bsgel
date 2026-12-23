"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Download,
  Loader2,
  Package,
  Save,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";
import {
  CONTENT_PLATFORMS,
  PLATFORM_FIELD_SPECS,
  platformLabel,
  type ContentPlatformValue,
  type ContentPostStatusValue,
} from "@/lib/admin-content/constants";
import {
  formatsForPlatform,
  type ContentPostFormatValue,
} from "@/lib/admin-content/formats";
import {
  ContentPlatformPreview,
  type PreviewMedia,
} from "@/components/admin/content/platform-preview";
import { PlatformIcon } from "@/components/admin/content/platform-icons";
import { CopyFieldButton } from "@/components/admin/content/copy-field-button";

type AdminUser = { id: string; name: string | null; email: string };

type PlatformRow = {
  platform: ContentPlatformValue;
  format: ContentPostFormatValue | null;
  headline: string | null;
  caption: string | null;
  enabled: boolean;
};

type PlatformState = {
  enabled: boolean;
  format: ContentPostFormatValue | null;
  headline: string;
  caption: string;
};

type ContentPost = {
  id: string;
  title: string;
  caption: string | null;
  internalNotes: string | null;
  status: ContentPostStatusValue;
  plannedAt: string | null;
  publishedAt: string | null;
  assignee: AdminUser | null;
  reviewer: AdminUser | null;
  platforms: PlatformRow[];
  media: PreviewMedia[];
  reviews: Array<{
    id: string;
    action: string;
    comment: string | null;
    createdAt: string;
    actor: AdminUser | null;
  }>;
};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function emptyPlatformState(): Record<ContentPlatformValue, PlatformState> {
  const init = {} as Record<ContentPlatformValue, PlatformState>;
  for (const p of CONTENT_PLATFORMS) {
    init[p] = { enabled: false, format: null, headline: "", caption: "" };
  }
  return init;
}

async function triggerDownload(url: string) {
  const res = await fetch(url);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "download");
  }
  const blob = await res.blob();
  const cd = res.headers.get("Content-Disposition") || "";
  const match = /filename="([^"]+)"/.exec(cd);
  const name = match?.[1] || "download";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

export default function AdminContentEditorPage() {
  const { t, language } = useLanguage();
  const params = useParams();
  const router = useRouter();
  const id = String(params.id || "");
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const [post, setPost] = useState<ContentPost | null>(null);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);
  const [previewPlatform, setPreviewPlatform] =
    useState<ContentPlatformValue>("INSTAGRAM");
  const [changeComment, setChangeComment] = useState("");

  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  const [plannedAt, setPlannedAt] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [reviewerId, setReviewerId] = useState("");
  const [platforms, setPlatforms] = useState(emptyPlatformState);

  /** Full hydrate from server (load / save only). */
  const applyPost = useCallback((p: ContentPost) => {
    setPost(p);
    setTitle(p.title);
    setCaption(p.caption || "");
    setInternalNotes(p.internalNotes || "");
    setPlannedAt(toLocalInput(p.plannedAt));
    setAssigneeId(p.assignee?.id || "");
    setReviewerId(p.reviewer?.id || "");
    const next = emptyPlatformState();
    for (const plat of CONTENT_PLATFORMS) {
      const row = p.platforms.find((x) => x.platform === plat);
      next[plat] = {
        enabled: !!row?.enabled,
        format: row?.format ?? null,
        headline: row?.headline || "",
        caption: row?.caption || "",
      };
    }
    setPlatforms(next);
    const enabled = p.platforms.filter((x) => x.enabled).map((x) => x.platform);
    if (enabled.length) {
      setPreviewPlatform((cur) =>
        enabled.includes(cur) ? cur : (enabled[0] as ContentPlatformValue)
      );
    }
  }, []);

  /**
   * Upload/delete must NOT rehydrate draft form state from the server post —
   * platforms/formats/captions may be unsaved locally. Only sync media (+ status).
   */
  const applyMediaOnly = useCallback((p: ContentPost) => {
    setPost((prev) =>
      prev ? { ...prev, media: p.media, status: p.status } : p
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/content/${id}`);
      if (!res.ok) throw new Error("load");
      const data = await res.json();
      applyPost(data.post);
      setAdmins(data.admins || []);
    } catch {
      toast(t("admin.content.errors.load"), "error");
      router.push("/admin/content");
    } finally {
      setLoading(false);
    }
  }, [id, applyPost, router, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const enabledPlatforms = useMemo(
    () => CONTENT_PLATFORMS.filter((p) => platforms[p].enabled),
    [platforms]
  );

  const previewFormat = platforms[previewPlatform]?.format ?? null;

  const previewHeadline = useMemo(() => {
    const override = platforms[previewPlatform]?.headline?.trim();
    if (override) return override;
    if (PLATFORM_FIELD_SPECS[previewPlatform].mode === "title_body") {
      return title;
    }
    return "";
  }, [platforms, previewPlatform, title]);

  const previewCaption = useMemo(() => {
    const override = platforms[previewPlatform]?.caption?.trim();
    return override || caption;
  }, [platforms, previewPlatform, caption]);

  const buildPlatformsPayload = () =>
    CONTENT_PLATFORMS.filter((p) => platforms[p].enabled).map((p) => ({
      platform: p,
      enabled: true,
      format: platforms[p].format,
      headline: platforms[p].headline.trim() || null,
      caption: platforms[p].caption.trim() || null,
    }));

  const save = async (extra?: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/content/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || t("admin.content.untitled"),
          caption,
          internalNotes,
          plannedAt: plannedAt ? new Date(plannedAt).toISOString() : null,
          assigneeId: assigneeId || null,
          reviewerId: reviewerId || null,
          platforms: buildPlatformsPayload(),
          ...extra,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "save");
      }
      applyPost(data.post);
      toast(t("admin.content.saved"), "success");
      return true;
    } catch (e: any) {
      toast(e?.message || t("admin.content.errors.save"), "error");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const uploadFiles = async (files: File[]) => {
    const accepted = files.filter(
      (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
    );
    if (accepted.length === 0) {
      toast(t("admin.content.errors.uploadType"), "error");
      return;
    }
    setUploading(true);
    try {
      let lastPost: ContentPost | null = null;
      for (const file of accepted) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/admin/content/${id}/media`, {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "upload");
        lastPost = data.post;
      }
      if (lastPost) applyMediaOnly(lastPost);
      toast(
        accepted.length > 1
          ? t("admin.content.mediaUploadedCount", {
              count: String(accepted.length),
            })
          : t("admin.content.mediaUploaded"),
        "success"
      );
    } catch (err: any) {
      toast(err?.message || t("admin.content.errors.upload"), "error");
    } finally {
      setUploading(false);
    }
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    if (list.length === 0) return;
    await uploadFiles(list);
  };

  const mediaLocked = post?.status === "PUBLISHED" || uploading;

  const onDragEnter = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (mediaLocked) return;
    dragDepth.current += 1;
    setDragOver(true);
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const onDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setDragOver(false);
    if (post?.status === "PUBLISHED" || uploading) return;
    const list = e.dataTransfer?.files
      ? Array.from(e.dataTransfer.files)
      : [];
    if (list.length === 0) return;
    void uploadFiles(list);
  };

  const removeMedia = async (mediaId: string) => {
    try {
      const res = await fetch(
        `/api/admin/content/${id}/media?mediaId=${encodeURIComponent(mediaId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "delete");
      applyMediaOnly(data.post);
    } catch {
      toast(t("admin.content.errors.save"), "error");
    }
  };

  const download = async (mode: "media" | "package" | "file", mediaId?: string) => {
    const key = mediaId || mode;
    setDownloading(key);
    try {
      const qs = mediaId
        ? `mediaId=${encodeURIComponent(mediaId)}`
        : `mode=${mode}`;
      await triggerDownload(`/api/admin/content/${id}/download?${qs}`);
      toast(t("admin.content.download.started"), "success");
    } catch (e: any) {
      toast(e?.message || t("admin.content.errors.download"), "error");
    } finally {
      setDownloading(null);
    }
  };

  const deletePost = async () => {
    if (!window.confirm(t("admin.content.deleteConfirm"))) return;
    try {
      const res = await fetch(`/api/admin/content/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "delete");
      }
      router.push("/admin/content");
    } catch (e: any) {
      toast(e?.message || t("admin.content.errors.delete"), "error");
    }
  };

  if (loading || !post) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-brand-champagne">
        <Loader2 className="h-4 w-4 animate-spin" />
        {t("common.loading")}
      </div>
    );
  }

  const readOnly = post.status === "PUBLISHED";
  const canSubmit = ["DRAFT", "CHANGES_REQUESTED"].includes(post.status);
  const canReview = post.status === "AWAITING_REVIEW";
  const previewSpec = PLATFORM_FIELD_SPECS[previewPlatform];

  const actionButtons = (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        disabled={!!downloading}
        onClick={() => void download("package")}
      >
        {downloading === "package" ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Package className="mr-2 h-4 w-4" />
        )}
        {t("admin.content.download.package")}
      </Button>
      {post.media.length > 0 ? (
        <Button
          variant="outline"
          disabled={!!downloading}
          onClick={() => void download("media")}
        >
          {downloading === "media" ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          {t("admin.content.download.media")}
        </Button>
      ) : null}
      {!readOnly ? (
        <Button variant="outline" disabled={saving} onClick={() => void save()}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {t("common.save")}
        </Button>
      ) : null}
      {canSubmit ? (
        <Button
          disabled={saving}
          className="bg-brand-black text-white hover:bg-pink-900"
          onClick={() => void save({ action: "submit" })}
        >
          <Send className="mr-2 h-4 w-4" />
          {t("admin.content.actions.submit")}
        </Button>
      ) : null}
      {canReview ? (
        <>
          <Button
            disabled={saving}
            className="bg-[#2F6F5E] text-white hover:bg-[#265a4c]"
            onClick={() => void save({ action: "approve" })}
          >
            <Check className="mr-2 h-4 w-4" />
            {t("admin.content.actions.approve")}
          </Button>
          <Button
            disabled={saving || !changeComment.trim()}
            variant="outline"
            onClick={() =>
              void save({
                action: "request_changes",
                comment: changeComment.trim(),
              })
            }
          >
            <X className="mr-2 h-4 w-4" />
            {t("admin.content.actions.requestChanges")}
          </Button>
        </>
      ) : null}
      {!readOnly ? (
        <Button variant="outline" onClick={() => void deletePost()}>
          <Trash2 className="mr-2 h-4 w-4" />
          {t("common.delete")}
        </Button>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/content"
          className="rounded-full p-1.5 text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
            {t(`admin.content.status.${post.status}` as any)}
          </p>
          <h1 className="text-xl font-semibold text-[#211f1c] dark:text-white">
            {t("admin.content.editorTitle")}
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {actionButtons}
          <div className="space-y-4 rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
          <Field
            label={t("admin.content.fields.internalTitle")}
            copy={{
              value: title,
              label: t("admin.content.copy.title"),
            }}
          >
            <input
              value={title}
              disabled={readOnly}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label={t("admin.content.fields.platforms")}>
            <div className="flex flex-wrap gap-1.5">
              {CONTENT_PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  title={platformLabel(p)}
                  aria-label={platformLabel(p)}
                  disabled={readOnly}
                  onClick={() => {
                    setPlatforms((prev) => ({
                      ...prev,
                      [p]: { ...prev[p], enabled: !prev[p].enabled },
                    }));
                    setPreviewPlatform(p);
                  }}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded border",
                    platforms[p].enabled
                      ? "border-pink-900/40 bg-brand-sweet-bianca/50 text-[#211f1c] dark:bg-white/10 dark:text-white"
                      : "border-brand-champagne/20 text-brand-champagne"
                  )}
                >
                  <PlatformIcon platform={p} />
                </button>
              ))}
            </div>
          </Field>

          <Field
            label={t("admin.content.fields.caption")}
            copy={{
              value: caption,
              label: t("admin.content.copy.caption"),
            }}
          >
            <textarea
              value={caption}
              disabled={readOnly}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              className={cn(inputClass, "resize-y")}
              placeholder={t("admin.content.fields.captionPlaceholder")}
            />
          </Field>

          {enabledPlatforms.length > 0 ? (
            <Field label={t("admin.content.fields.platformCaptions")}>
              <div className="space-y-4">
                {enabledPlatforms.map((p) => {
                  const fieldSpec = PLATFORM_FIELD_SPECS[p];
                  const formatOptions = formatsForPlatform(p);
                  return (
                    <div
                      key={p}
                      className="rounded-md border border-brand-champagne/15 p-3 dark:border-white/10"
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-medium text-[#211f1c] dark:text-white">
                          <PlatformIcon platform={p} />
                          {platformLabel(p)}
                        </div>
                        <CopyFieldButton
                          value={
                            platforms[p].caption.trim() ||
                            caption
                          }
                          label={t("admin.content.copy.effectiveCaption")}
                          enabled={
                            !!(
                              platforms[p].caption.trim() || caption.trim()
                            )
                          }
                          copiedLabel={t("admin.content.copy.copied")}
                          emptyHint={t("admin.content.copy.empty")}
                          failHint={t("admin.content.copy.failed")}
                        />
                      </div>

                      <div className="mb-3">
                        <p className="mb-1 text-[11px] text-brand-champagne">
                          {t("admin.content.fields.format")}
                        </p>
                        <select
                          value={platforms[p].format || ""}
                          disabled={readOnly}
                          onChange={(e) => {
                            const v = e.target.value;
                            setPlatforms((prev) => ({
                              ...prev,
                              [p]: {
                                ...prev[p],
                                format: (v || null) as ContentPostFormatValue | null,
                              },
                            }));
                            setPreviewPlatform(p);
                          }}
                          className={inputClass}
                        >
                          <option value="">
                            {t("admin.content.formats.select")}
                          </option>
                          {formatOptions.map((opt) => (
                            <option key={opt.format} value={opt.format}>
                              {t(`admin.content.formats.${opt.format}` as any)}
                            </option>
                          ))}
                        </select>
                      </div>

                      {fieldSpec.mode === "title_body" ? (
                        <div className="space-y-2">
                          <div>
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <p className="text-[11px] text-brand-champagne">
                                {t(
                                  `admin.content.platformFields.${fieldSpec.headlineKey}` as any
                                )}
                                {fieldSpec.headlineMax
                                  ? ` · ≤${fieldSpec.headlineMax}`
                                  : ""}
                              </p>
                              <CopyFieldButton
                                value={platforms[p].headline}
                                label={t("admin.content.copy.title")}
                                copiedLabel={t("admin.content.copy.copied")}
                                emptyHint={t("admin.content.copy.empty")}
                                failHint={t("admin.content.copy.failed")}
                              />
                            </div>
                            <input
                              value={platforms[p].headline}
                              disabled={readOnly}
                              maxLength={fieldSpec.headlineMax}
                              onChange={(e) =>
                                setPlatforms((prev) => ({
                                  ...prev,
                                  [p]: {
                                    ...prev[p],
                                    headline: e.target.value,
                                  },
                                }))
                              }
                              className={inputClass}
                              placeholder={title || undefined}
                            />
                          </div>
                          <div>
                            <div className="mb-1 flex items-center justify-between gap-2">
                              <p className="text-[11px] text-brand-champagne">
                                {t(
                                  `admin.content.platformFields.${fieldSpec.bodyKey}` as any
                                )}
                                {fieldSpec.bodyMax
                                  ? ` · ≤${fieldSpec.bodyMax}`
                                  : ""}
                              </p>
                              <CopyFieldButton
                                value={platforms[p].caption}
                                label={
                                  fieldSpec.bodyKey === "description"
                                    ? t("admin.content.copy.description")
                                    : fieldSpec.bodyKey === "answer"
                                      ? t("admin.content.copy.answer")
                                      : t("admin.content.copy.body")
                                }
                                copiedLabel={t("admin.content.copy.copied")}
                                emptyHint={t("admin.content.copy.empty")}
                                failHint={t("admin.content.copy.failed")}
                              />
                            </div>
                            <textarea
                              value={platforms[p].caption}
                              disabled={readOnly}
                              maxLength={fieldSpec.bodyMax}
                              onChange={(e) =>
                                setPlatforms((prev) => ({
                                  ...prev,
                                  [p]: {
                                    ...prev[p],
                                    caption: e.target.value,
                                  },
                                }))
                              }
                              rows={3}
                              className={cn(inputClass, "resize-y")}
                              placeholder={caption || undefined}
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <p className="text-[11px] text-brand-champagne">
                              {t("admin.content.platformFields.caption")}
                              {fieldSpec.bodyMax
                                ? ` · ≤${fieldSpec.bodyMax}`
                                : ""}{" "}
                              <span className="opacity-70">
                                ({t("admin.content.fields.overrideOptional")})
                              </span>
                            </p>
                            <CopyFieldButton
                              value={platforms[p].caption}
                              label={t("admin.content.copy.caption")}
                              copiedLabel={t("admin.content.copy.copied")}
                              emptyHint={t("admin.content.copy.empty")}
                              failHint={t("admin.content.copy.failed")}
                            />
                          </div>
                          <textarea
                            value={platforms[p].caption}
                            disabled={readOnly}
                            maxLength={fieldSpec.bodyMax}
                            onChange={(e) =>
                              setPlatforms((prev) => ({
                                ...prev,
                                [p]: {
                                  ...prev[p],
                                  caption: e.target.value,
                                },
                              }))
                            }
                            rows={2}
                            className={cn(inputClass, "resize-y")}
                            placeholder={caption || undefined}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Field>
          ) : null}

          <Field label={t("admin.content.fields.media")}>
            <div className="space-y-3">
              <div
                onDragEnter={onDragEnter}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                className={cn(
                  "rounded-md border border-dashed px-4 py-6 transition-colors",
                  dragOver
                    ? "border-pink-900 bg-brand-sweet-bianca/40 dark:border-brand-sweet-bianca dark:bg-brand-sweet-bianca/10"
                    : "border-brand-champagne/40 bg-[#f7f5f2]/40 dark:border-white/15 dark:bg-white/[0.03]",
                  (readOnly || uploading) && "pointer-events-none opacity-50"
                )}
              >
                <label
                  className={cn(
                    "flex cursor-pointer flex-col items-center gap-2 text-center text-sm text-brand-champagne",
                    (readOnly || uploading) && "pointer-events-none"
                  )}
                >
                  {uploading ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <Upload className="h-6 w-6" />
                  )}
                  <span className="font-medium text-[#211f1c] dark:text-white">
                    {dragOver
                      ? t("admin.content.fields.dropMedia")
                      : t("admin.content.fields.uploadMedia")}
                  </span>
                  <span className="text-[11px] text-brand-champagne/80">
                    {t("admin.content.fields.dropMediaHint")}
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    className="hidden"
                    disabled={readOnly || uploading}
                    onChange={(e) => void onUpload(e)}
                  />
                </label>
              </div>
              <p className="text-[11px] text-brand-champagne/80">
                {t("admin.content.fields.mediaHint")}
              </p>
              {post.media.length > 0 ? (
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {post.media.map((m) => (
                    <li
                      key={m.id}
                      className="relative overflow-hidden rounded border border-brand-champagne/20 dark:border-white/10"
                    >
                      {m.kind === "VIDEO" ? (
                        <video
                          src={m.url}
                          className="aspect-square w-full object-cover"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.url}
                          alt=""
                          className="aspect-square w-full object-cover"
                        />
                      )}
                      <div className="absolute bottom-1 left-1 right-1 flex justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => void download("file", m.id)}
                          className="rounded bg-black/60 p-1 text-white"
                          aria-label={t("admin.content.download.file")}
                          disabled={!!downloading}
                        >
                          {downloading === m.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                        </button>
                        {!readOnly ? (
                          <button
                            type="button"
                            onClick={() => void removeMedia(m.id)}
                            className="rounded bg-black/60 p-1 text-white"
                            aria-label={t("common.delete")}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </Field>

          <Field label={t("admin.content.fields.plannedAt")}>
            <input
              type="datetime-local"
              value={plannedAt}
              disabled={readOnly}
              onChange={(e) => setPlannedAt(e.target.value)}
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label={t("admin.content.fields.assignee")}>
              <select
                value={assigneeId}
                disabled={readOnly}
                onChange={(e) => setAssigneeId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t("admin.content.fields.unassigned")}</option>
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name || a.email}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("admin.content.fields.reviewer")}>
              <select
                value={reviewerId}
                disabled={readOnly}
                onChange={(e) => setReviewerId(e.target.value)}
                className={inputClass}
              >
                <option value="">{t("admin.content.fields.unassigned")}</option>
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name || a.email}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field
            label={t("admin.content.fields.internalNotes")}
            copy={{
              value: internalNotes,
              label: t("admin.content.copy.notes"),
            }}
          >
            <textarea
              value={internalNotes}
              disabled={readOnly}
              onChange={(e) => setInternalNotes(e.target.value)}
              rows={3}
              className={cn(inputClass, "resize-y")}
            />
          </Field>

          {canReview ? (
            <Field label={t("admin.content.fields.changeComment")}>
              <textarea
                value={changeComment}
                onChange={(e) => setChangeComment(e.target.value)}
                rows={2}
                className={cn(inputClass, "resize-y")}
                placeholder={t("admin.content.fields.changeCommentPlaceholder")}
              />
            </Field>
          ) : null}

          {post.reviews.length > 0 ? (
            <div>
              <h3 className="mb-2 text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("admin.content.reviewHistory")}
              </h3>
              <ul className="max-h-48 space-y-2 overflow-y-auto text-xs">
                {post.reviews.map((r) => (
                  <li
                    key={r.id}
                    className="rounded border border-brand-champagne/15 px-2.5 py-2 dark:border-white/10"
                  >
                    <p className="font-medium text-[#211f1c] dark:text-white">
                      {r.action}
                      {r.actor ? ` · ${r.actor.name || r.actor.email}` : ""}
                    </p>
                    <p className="text-brand-champagne">
                      {new Date(r.createdAt).toLocaleString(locale)}
                    </p>
                    {r.comment ? (
                      <p className="mt-1 whitespace-pre-wrap text-[#211f1c] dark:text-white/90">
                        {r.comment}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          </div>
        </div>

        <div className="lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-hidden">
          <div className="flex flex-col rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/50 p-3 dark:border-white/10 dark:bg-black/20 sm:p-4">
            <p className="mb-2 shrink-0 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
              {t("admin.content.preview.label")}
            </p>
            <div className="mb-2 flex shrink-0 flex-wrap items-center gap-1.5">
              {(enabledPlatforms.length
                ? enabledPlatforms
                : (["INSTAGRAM"] as ContentPlatformValue[])
              ).map((p) => (
                <button
                  key={p}
                  type="button"
                  title={platformLabel(p)}
                  aria-label={platformLabel(p)}
                  onClick={() => setPreviewPlatform(p)}
                  className={cn(
                    "inline-flex h-9 w-9 items-center justify-center rounded border",
                    previewPlatform === p
                      ? "border-pink-900/40 bg-white text-[#211f1c] dark:bg-[#211f1c] dark:text-white"
                      : "border-transparent text-brand-champagne"
                  )}
                >
                  <PlatformIcon platform={p} />
                </button>
              ))}
            </div>
            <ContentPlatformPreview
              platform={previewPlatform}
              format={previewFormat}
              headline={
                previewSpec.mode === "title_body" ? previewHeadline : ""
              }
              caption={previewCaption}
              media={post.media}
              disclaimer={t("admin.content.preview.disclaimerPhone")}
              t={t}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white disabled:opacity-60";

function Field({
  label,
  children,
  copy,
}: {
  label: string;
  children: React.ReactNode;
  copy?: { value: string; label: string };
}) {
  const { t } = useLanguage();
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="block text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
          {label}
        </label>
        {copy ? (
          <CopyFieldButton
            value={copy.value}
            label={copy.label}
            copiedLabel={t("admin.content.copy.copied")}
            emptyHint={t("admin.content.copy.empty")}
            failHint={t("admin.content.copy.failed")}
          />
        ) : null}
      </div>
      {children}
    </div>
  );
}
