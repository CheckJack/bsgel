"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { SitePageMediaItem } from "@/lib/seo/types";
import { useLanguage } from "@/contexts/language-context";

const TITLE_MAX = 65;
const DESC_MAX = 160;

const cardClass =
  "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]";

function SeoEditForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const path = searchParams.get("path") || "";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [isDynamic, setIsDynamic] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [permalink, setPermalink] = useState("");
  const [ogImage, setOgImage] = useState("");
  const [media, setMedia] = useState<SitePageMediaItem[]>([]);

  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/site-seo?path=${encodeURIComponent(path)}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setName(data.name);
      setIsDynamic(data.isDynamic);
      setTitle(data.title || "");
      setDescription(data.description || "");
      setPermalink(data.permalink || data.path);
      setOgImage(data.ogImage || "");
      setMedia(data.media || []);
    } catch {
      toast(t("toasts.pageSeoLoadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [path, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const previewUrl = useMemo(() => {
    const base = typeof window !== "undefined" ? window.location.origin : "";
    return `${base}${permalink || path}`;
  }, [permalink, path]);

  const handleSave = async () => {
    if (title.length > TITLE_MAX) {
      toast(t("toasts.titleMaxChars", { max: String(TITLE_MAX) }), "error");
      return;
    }
    if (description.length > DESC_MAX) {
      toast(t("toasts.metaDescMaxChars", { max: String(DESC_MAX) }), "error");
      return;
    }
    if (permalink && !permalink.startsWith("/")) {
      toast(t("toasts.permalinkMustStartSlash"), "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/site-seo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, title, description, permalink, ogImage, media }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Save failed");
      }
      toast(t("toasts.seoSaved"), "success");
      router.push("/admin/pages");
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : t("toasts.saveFailedShort"), "error");
    } finally {
      setSaving(false);
    }
  };

  const updateMediaAlt = (id: string, alt: string) => {
    setMedia((prev) => prev.map((m) => (m.id === id ? { ...m, alt } : m)));
  };

  const addMediaRow = () => {
    const id = `media-${Date.now()}`;
    setMedia((prev) => [...prev, { id, label: "Image", src: "", alt: "" }]);
  };

  if (!path) {
    return (
      <div className="space-y-4 py-8">
        <p className="text-brand-champagne dark:text-white/45">No page selected.</p>
        <Button asChild variant="outline">
          <Link href="/admin/pages">Back to list</Link>
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-pink-900" />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Button variant="ghost" size="sm" asChild className="-ml-2 mb-2 text-brand-champagne hover:text-[#211f1c] dark:text-white/45 dark:hover:text-white">
            <Link href="/admin/pages">
              <ArrowLeft className="mr-1 size-4" />
              Back
            </Link>
          </Button>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {name}
          </h1>
          <p className="mt-1 font-mono text-sm text-brand-champagne dark:text-white/50">{path}</p>
          {isDynamic && (
            <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
              Dynamic route — placeholders like {"{productName}"} apply to all matching URLs.
            </p>
          )}
        </div>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-brand-black text-white hover:bg-pink-900"
        >
          <Save className="mr-2 size-4" />
          {saving ? "Saving…" : "Save SEO"}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className={cardClass}>
            <CardHeader>
              <CardTitle className="text-base text-[#211f1c] dark:text-white">
                Search engine optimization
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-1 flex justify-between text-sm font-medium text-[#211f1c] dark:text-white/80">
                  <span>Title tag</span>
                  <span
                    className={cn(
                      "text-brand-champagne dark:text-white/45",
                      title.length > TITLE_MAX && "text-red-600 dark:text-red-300"
                    )}
                  >
                    {title.length}/{TITLE_MAX}
                  </span>
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Unique, keyword-focused title under 65 characters"
                  className="border-brand-champagne/25 dark:border-white/10 dark:bg-white/5"
                />
              </div>
              <div>
                <label className="mb-1 flex justify-between text-sm font-medium text-[#211f1c] dark:text-white/80">
                  <span>Meta description</span>
                  <span
                    className={cn(
                      "text-brand-champagne dark:text-white/45",
                      description.length > DESC_MAX && "text-red-600 dark:text-red-300"
                    )}
                  >
                    {description.length}/{DESC_MAX}
                  </span>
                </label>
                <Textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Benefit-driven summary with primary keyword, ~140–160 characters"
                  className="border-brand-champagne/25 dark:border-white/10 dark:bg-white/5"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                  URL / Permalink
                </label>
                <Input
                  value={permalink}
                  onChange={(e) => setPermalink(e.target.value)}
                  placeholder="/short-readable-url"
                  className="border-brand-champagne/25 font-mono dark:border-white/10 dark:bg-white/5"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  Short, readable path with main keyword. Used as canonical URL.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className={cardClass}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base text-[#211f1c] dark:text-white">
                Page media & alt text
              </CardTitle>
              <Button type="button" variant="outline" size="sm" onClick={addMediaRow}>
                Add image
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {media.length === 0 ? (
                <p className="text-sm text-brand-champagne dark:text-white/45">
                  No media registered for this page. Add images used on this page and set alt
                  text for accessibility and image SEO.
                </p>
              ) : (
                media.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-4 rounded-lg border border-brand-champagne/15 p-4 dark:border-white/10"
                  >
                    <div className="relative size-20 shrink-0 overflow-hidden rounded bg-[#f7f5f2] dark:bg-white/10">
                      {item.src && (item.src.startsWith("/") || item.src.startsWith("http")) ? (
                        <Image src={item.src} alt="" fill className="object-cover" sizes="80px" />
                      ) : (
                        <div className="flex size-full items-center justify-center text-xs text-brand-champagne dark:text-white/40">
                          No preview
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <Input
                        value={item.label}
                        onChange={(e) =>
                          setMedia((prev) =>
                            prev.map((m) =>
                              m.id === item.id ? { ...m, label: e.target.value } : m
                            )
                          )
                        }
                        placeholder="Label (e.g. Hero image)"
                        className="border-brand-champagne/25 dark:border-white/10 dark:bg-white/5"
                      />
                      <Input
                        value={item.src}
                        onChange={(e) =>
                          setMedia((prev) =>
                            prev.map((m) =>
                              m.id === item.id ? { ...m, src: e.target.value } : m
                            )
                          )
                        }
                        placeholder="/path/to/image.png"
                        className="border-brand-champagne/25 font-mono text-xs dark:border-white/10 dark:bg-white/5"
                      />
                      <Input
                        value={item.alt}
                        onChange={(e) => updateMediaAlt(item.id, e.target.value)}
                        placeholder="Alt text — describe image naturally with relevant keywords"
                        className="border-brand-champagne/25 dark:border-white/10 dark:bg-white/5"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setOgImage(item.src)}
                          disabled={!item.src}
                        >
                          Use as social image
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setMedia((prev) => prev.filter((m) => m.id !== item.id))
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className={cardClass}>
            <CardHeader>
              <CardTitle className="text-base text-[#211f1c] dark:text-white">
                Google preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="truncate text-sm text-pink-900 dark:text-brand-sweet-bianca">
                {title || name}
              </p>
              <p className="truncate text-xs text-brand-champagne dark:text-white/50">
                {previewUrl}
              </p>
              <p className="mt-1 line-clamp-2 text-sm text-[#211f1c]/80 dark:text-white/70">
                {description || "Add a meta description to control your search snippet."}
              </p>
            </CardContent>
          </Card>

          <Card className={cardClass}>
            <CardHeader>
              <CardTitle className="text-base text-[#211f1c] dark:text-white">
                Social image (Open Graph)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-brand-champagne dark:text-white/45">
                Image shown when this page is shared on social networks or in rich search
                results.
              </p>
              <Input
                value={ogImage}
                onChange={(e) => setOgImage(e.target.value)}
                placeholder="/path/to/og-image.png"
                className="border-brand-champagne/25 font-mono text-xs dark:border-white/10 dark:bg-white/5"
              />
              {ogImage && (ogImage.startsWith("/") || ogImage.startsWith("http")) && (
                <div className="relative aspect-[1.91/1] w-full overflow-hidden rounded-lg border border-brand-champagne/15 bg-[#f7f5f2] dark:border-white/10 dark:bg-white/[0.04]">
                  <Image
                    src={ogImage}
                    alt="Social preview"
                    fill
                    className="object-cover"
                    unoptimized={ogImage.startsWith("data:")}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function AdminSeoEditPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-pink-900" />
        </div>
      }
    >
      <SeoEditForm />
    </Suspense>
  );
}
