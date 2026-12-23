"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Eye, RefreshCw, Save, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { useLanguage } from "@/contexts/language-context";
import { HOME_HERO_IMAGE_SPECS } from "@/lib/home-hero-shared";
import { cn } from "@/lib/utils";

type Campaign = {
  id: string;
  name: string;
  status: "DRAFT" | "PUBLISHED";
  previewToken: string;
  showEyebrow: boolean;
  starsMode: "STARS" | "NONE" | "HIDDEN";
  eyebrowEn: string;
  eyebrowPt: string;
  eyebrowMobileEn: string;
  eyebrowMobilePt: string;
  titleLine1En: string;
  titleLine1Pt: string;
  titleLine2En: string;
  titleLine2Pt: string;
  subtitleEn: string;
  subtitlePt: string;
  ctaLabelEn: string;
  ctaLabelPt: string;
  ctaHref: string;
  imageAltEn: string;
  imageAltPt: string;
  imageMobileUrl: string | null;
  imageTabletUrl: string | null;
  imageDesktopUrl: string | null;
  showBadge: boolean;
  badgeImageUrl: string | null;
  badgeAltEn: string;
  badgeAltPt: string;
};

type PreviewDevice = "desktop" | "tablet" | "mobile";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium uppercase tracking-wider text-brand-black/50">
        {label}
      </span>
      {children}
    </label>
  );
}

export default function AdminHomeHeroEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useLanguage();
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("mobile");
  const [uploading, setUploading] = useState<string | null>(null);
  const [iframeKey, setIframeKey] = useState(0);
  const [previewReady, setPreviewReady] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/home-hero/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setCampaign(data.campaign);
      setPreviewReady(true);
      setIframeKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const patchField = <K extends keyof Campaign>(key: K, value: Campaign[K]) => {
    setCampaign((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  /** Persist draft to DB. Returns true on success so preview can reload saved data. */
  const save = async (opts?: { quiet?: boolean }): Promise<boolean> => {
    if (!campaign) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(`/api/admin/home-hero/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(campaign),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setCampaign(data.campaign);
      if (!opts?.quiet) setMessage("Draft saved");
      setPreviewReady(true);
      setIframeKey((k) => k + 1);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const openPreview = async () => {
    if (!campaign) return;
    const ok = await save({ quiet: true });
    if (!ok) return;
    setMessage("Draft saved — opening preview");
    window.open(
      `/home-hero/preview/${campaign.previewToken}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const selectDevice = async (device: PreviewDevice) => {
    setPreviewDevice(device);
    await save({ quiet: true });
  };

  const publish = async (unpublish = false) => {
    if (!campaign) return;
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await fetch(`/api/admin/home-hero/${campaign.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(campaign),
      });
      const res = await fetch(`/api/admin/home-hero/${campaign.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unpublish }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publish failed");
      setCampaign(data.campaign);
      setMessage(unpublish ? "Unpublished — homepage uses hardcoded hero again" : "Published live");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setSaving(false);
    }
  };

  const uploadSlot = async (slot: "mobile" | "tablet" | "desktop" | "badge", file: File) => {
    if (!campaign) return;
    setUploading(slot);
    setError(null);
    setMessage(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("slot", slot);
      const res = await fetch(`/api/admin/home-hero/${campaign.id}/upload`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setCampaign(data.campaign);
      setMessage(data.dimensionWarning || `${slot} image uploaded`);
      setPreviewReady(true);
      setIframeKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(null);
    }
  };

  const remove = async () => {
    if (!campaign || campaign.status === "PUBLISHED") return;
    if (!window.confirm("Delete this draft campaign?")) return;
    const res = await fetch(`/api/admin/home-hero/${campaign.id}`, { method: "DELETE" });
    if (res.ok) router.push("/admin/home-hero");
    else {
      const data = await res.json();
      setError(data.error || "Delete failed");
    }
  };

  if (loading) {
    return <p className="text-sm text-brand-black/50">Loading…</p>;
  }
  if (!campaign) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-red-600">{error || "Not found"}</p>
        <Link href="/admin/home-hero" className="text-sm underline">
          Back
        </Link>
      </div>
    );
  }

  const previewFrameWidth =
    previewDevice === "desktop" ? "100%" : previewDevice === "tablet" ? 768 : 390;
  const previewSrc = previewReady
    ? `/home-hero/preview/${campaign.previewToken}?embed=1&v=${iframeKey}`
    : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href="/admin/home-hero"
            className="mb-2 inline-flex items-center gap-1 text-xs text-brand-black/50 hover:text-brand-black"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            All campaigns
          </Link>
          <h1 className="text-2xl font-semibold text-brand-black">{campaign.name}</h1>
          <p className="mt-1 text-sm text-brand-black/55">
            Status:{" "}
            <strong>{campaign.status === "PUBLISHED" ? "Published" : "Draft"}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={openPreview}
          >
            <Eye className="mr-1.5 size-4" aria-hidden />
            Open preview
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => save()}
          >
            <Save className="mr-1.5 size-4" aria-hidden />
            Save draft
          </Button>
          {campaign.status === "PUBLISHED" ? (
            <Button type="button" variant="outline" disabled={saving} onClick={() => publish(true)}>
              Unpublish
            </Button>
          ) : (
            <Button type="button" disabled={saving} onClick={() => publish(false)}>
              Publish live
            </Button>
          )}
          {campaign.status !== "PUBLISHED" ? (
            <Button type="button" variant="outline" onClick={remove}>
              Delete
            </Button>
          ) : null}
        </div>
      </div>

      {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="space-y-6">
          <Field label="Campaign name">
            <Input
              value={campaign.name}
              onChange={(e) => patchField("name", e.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Eyebrow row">
              <Select
                value={campaign.showEyebrow ? "show" : "hide"}
                onChange={(e) => patchField("showEyebrow", e.target.value === "show")}
              >
                <option value="show">Show</option>
                <option value="hide">Hide entirely</option>
              </Select>
            </Field>
            <Field label="Stars">
              <Select
                value={campaign.starsMode}
                onChange={(e) =>
                  patchField("starsMode", e.target.value as Campaign["starsMode"])
                }
              >
                <option value="STARS">Stars + text</option>
                <option value="NONE">Text only (no stars)</option>
                <option value="HIDDEN">Hide stars & eyebrow text</option>
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Eyebrow EN (desktop)">
              <Input
                value={campaign.eyebrowEn}
                onChange={(e) => patchField("eyebrowEn", e.target.value)}
              />
            </Field>
            <Field label="Eyebrow PT (desktop)">
              <Input
                value={campaign.eyebrowPt}
                onChange={(e) => patchField("eyebrowPt", e.target.value)}
              />
            </Field>
            <Field label="Eyebrow EN (mobile)">
              <Input
                value={campaign.eyebrowMobileEn}
                onChange={(e) => patchField("eyebrowMobileEn", e.target.value)}
              />
            </Field>
            <Field label="Eyebrow PT (mobile)">
              <Input
                value={campaign.eyebrowMobilePt}
                onChange={(e) => patchField("eyebrowMobilePt", e.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title line 1 EN">
              <Input
                value={campaign.titleLine1En}
                onChange={(e) => patchField("titleLine1En", e.target.value)}
              />
            </Field>
            <Field label="Title line 1 PT">
              <Input
                value={campaign.titleLine1Pt}
                onChange={(e) => patchField("titleLine1Pt", e.target.value)}
              />
            </Field>
            <Field label="Title line 2 EN (optional)">
              <Input
                value={campaign.titleLine2En}
                onChange={(e) => patchField("titleLine2En", e.target.value)}
                placeholder="Leave blank to hide"
              />
            </Field>
            <Field label="Title line 2 PT (optional)">
              <Input
                value={campaign.titleLine2Pt}
                onChange={(e) => patchField("titleLine2Pt", e.target.value)}
                placeholder="Leave blank to hide"
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Subtitle EN">
              <Textarea
                value={campaign.subtitleEn}
                onChange={(e) => patchField("subtitleEn", e.target.value)}
                rows={2}
              />
            </Field>
            <Field label="Subtitle PT">
              <Textarea
                value={campaign.subtitlePt}
                onChange={(e) => patchField("subtitlePt", e.target.value)}
                rows={2}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="CTA EN">
              <Input
                value={campaign.ctaLabelEn}
                onChange={(e) => patchField("ctaLabelEn", e.target.value)}
              />
            </Field>
            <Field label="CTA PT">
              <Input
                value={campaign.ctaLabelPt}
                onChange={(e) => patchField("ctaLabelPt", e.target.value)}
              />
            </Field>
            <Field label="CTA link">
              <Input
                value={campaign.ctaHref}
                onChange={(e) => patchField("ctaHref", e.target.value)}
                placeholder="/colours"
              />
            </Field>
          </div>

          <div className="space-y-3 rounded-lg border border-brand-black/10 p-4">
            <h2 className="text-sm font-semibold text-brand-black">Hero images</h2>
            <p className="text-xs text-brand-black/50">
              Upload three crops. Recommended sizes are shown — uploads with other sizes are
              allowed with a warning.
            </p>
            {(
              [
                ["mobile", campaign.imageMobileUrl],
                ["tablet", campaign.imageTabletUrl],
                ["desktop", campaign.imageDesktopUrl],
              ] as const
            ).map(([slot, url]) => {
              const spec = HOME_HERO_IMAGE_SPECS[slot];
              return (
                <div
                  key={slot}
                  className="flex flex-col gap-3 border-t border-brand-black/8 pt-3 sm:flex-row sm:items-center"
                >
                  <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded bg-gray-100">
                    {url ? (
                      <Image src={url} alt="" fill className="object-cover" unoptimized />
                    ) : (
                      <span className="flex h-full items-center justify-center text-[10px] text-gray-400">
                        No image
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium capitalize">{slot}</p>
                    <p className="text-xs text-brand-black/50">
                      {spec.width}×{spec.height}px
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-brand-black/15 px-3 py-2 text-xs hover:bg-brand-black/5">
                    <Upload className="size-3.5" aria-hidden />
                    {uploading === slot ? "Uploading…" : "Upload"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={!!uploading}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadSlot(slot, file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              );
            })}
            <div className="grid gap-4 border-t border-brand-black/8 pt-3 sm:grid-cols-2">
              <Field label="Image alt EN">
                <Input
                  value={campaign.imageAltEn}
                  onChange={(e) => patchField("imageAltEn", e.target.value)}
                />
              </Field>
              <Field label="Image alt PT">
                <Input
                  value={campaign.imageAltPt}
                  onChange={(e) => patchField("imageAltPt", e.target.value)}
                />
              </Field>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-brand-black/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-brand-black">Award badge</h2>
              <Select
                value={campaign.showBadge ? "show" : "hide"}
                onChange={(e) => patchField("showBadge", e.target.value === "show")}
              >
                <option value="show">Show</option>
                <option value="hide">Hide</option>
              </Select>
            </div>
            <div className="flex items-center gap-3">
              <div className="relative h-16 w-16 overflow-hidden rounded bg-gray-100">
                {campaign.badgeImageUrl ? (
                  <Image
                    src={campaign.badgeImageUrl}
                    alt=""
                    fill
                    className="object-contain p-1"
                    unoptimized
                  />
                ) : null}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-brand-black/15 px-3 py-2 text-xs hover:bg-brand-black/5">
                <Upload className="size-3.5" aria-hidden />
                {uploading === "badge" ? "Uploading…" : "Upload badge"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={!!uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadSlot("badge", file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Badge alt EN">
                <Input
                  value={campaign.badgeAltEn}
                  onChange={(e) => patchField("badgeAltEn", e.target.value)}
                />
              </Field>
              <Field label="Badge alt PT">
                <Input
                  value={campaign.badgeAltPt}
                  onChange={(e) => patchField("badgeAltPt", e.target.value)}
                />
              </Field>
            </div>
          </div>
        </div>

        <div className="space-y-3 xl:sticky xl:top-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-brand-black/50">
              Live preview
            </span>
            {(["mobile", "tablet", "desktop"] as const).map((device) => (
              <button
                key={device}
                type="button"
                disabled={saving}
                onClick={() => selectDevice(device)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs capitalize disabled:opacity-50",
                  previewDevice === device
                    ? "bg-brand-black text-white"
                    : "bg-brand-black/5 text-brand-black/70 hover:bg-brand-black/10"
                )}
              >
                {device}
              </button>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => save({ quiet: true })}
              className="ml-auto"
            >
              <RefreshCw className="mr-1.5 size-3.5" aria-hidden />
              Refresh
            </Button>
          </div>
          <div className="overflow-auto rounded-lg border border-brand-black/10 bg-gray-50 p-3">
            <div
              className="mx-auto overflow-hidden rounded-md border border-brand-black/15 bg-white shadow-sm"
              style={{
                width: previewFrameWidth,
                maxWidth: "100%",
              }}
            >
              {previewSrc ? (
                <iframe
                  key={`${previewDevice}-${iframeKey}`}
                  title={`Hero preview (${previewDevice})`}
                  src={previewSrc}
                  className="block w-full border-0 bg-white"
                  style={{
                    height:
                      previewDevice === "mobile"
                        ? 720
                        : previewDevice === "tablet"
                          ? 900
                          : 780,
                  }}
                />
              ) : (
                <div className="flex h-64 items-center justify-center text-xs text-brand-black/45">
                  Save draft to load preview
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-brand-black/45">
              Real layout via iframe (true mobile/tablet breakpoints). Switching device or
              Refresh saves the draft first so you see your latest edits.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
