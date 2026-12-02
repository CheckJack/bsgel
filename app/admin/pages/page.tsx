"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, ChevronLeft, ChevronRight, Pencil, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";

type SeoPageRow = {
  id: string;
  path: string;
  name: string;
  title: string | null;
  description: string | null;
  permalink: string | null;
  isDynamic: boolean;
  updatedAt: string;
};

const cardClass =
  "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]";

export default function AdminSeoPagesList() {
  const { t } = useLanguage();
  const [pages, setPages] = useState<SeoPageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      const res = await fetch(`/api/admin/site-seo?${params}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setPages(data.pages ?? []);
    } catch {
      toast(t("toasts.pagesLoadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(pages.length / perPage));
  const slice = pages.slice((page - 1) * perPage, page * perPage);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Page SEO
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Title tags, meta descriptions, permalinks, and social images for every storefront page.
        </p>
      </div>

      <Card className={cardClass}>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne dark:text-white/40" />
              <Input
                className="border-brand-champagne/25 pl-9 dark:border-white/10 dark:bg-white/5"
                placeholder="Search by name, path, or title…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 text-sm text-brand-champagne dark:text-white/50">
              <span>{pages.length} pages</span>
              <span className="text-brand-champagne/40">·</span>
              <label className="flex items-center gap-2">
                <span>Per page</span>
                <select
                  className="rounded-md border border-brand-champagne/25 bg-white px-2 py-1.5 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(parseInt(e.target.value, 10));
                    setPage(1);
                  }}
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-pink-900" />
            </div>
          ) : slice.length === 0 ? (
            <p className="py-12 text-center text-brand-champagne dark:text-white/45">
              No pages found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white/80">
                      Page
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white/80">
                      Path
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white/80">
                      SEO title
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white/80">
                      Permalink
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white/80">
                      Updated
                    </th>
                    <th className="w-24 px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {slice.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors"
                    >
                      <td className="px-3 py-3">
                        <div className="font-medium text-[#211f1c] dark:text-white">
                          {row.name}
                        </div>
                        {row.isDynamic && (
                          <span className="text-xs text-amber-700 dark:text-amber-300">
                            Dynamic template
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-brand-champagne dark:text-white/50">
                        {row.path}
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-3 text-[#211f1c] dark:text-white/80">
                        {row.title || "—"}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-[#211f1c] dark:text-white/70">
                        {row.permalink || row.path}
                      </td>
                      <td className="px-3 py-3 text-brand-champagne dark:text-white/45">
                        {new Date(row.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-3 py-3">
                        <Button size="sm" variant="outline" asChild>
                          <Link
                            href={`/admin/pages/edit?path=${encodeURIComponent(row.path)}`}
                          >
                            <Pencil className="mr-1 size-3.5" />
                            Edit
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 border-t border-brand-champagne/15 pt-4 dark:border-white/10">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-brand-champagne/25 p-2 text-[#211f1c] transition hover:bg-brand-sweet-bianca/30 disabled:opacity-40 dark:border-white/10 dark:text-white dark:hover:bg-brand-sweet-bianca/10"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="text-sm text-brand-champagne dark:text-white/50">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-brand-champagne/25 p-2 text-[#211f1c] transition hover:bg-brand-sweet-bianca/30 disabled:opacity-40 dark:border-white/10 dark:text-white dark:hover:bg-brand-sweet-bianca/10"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
