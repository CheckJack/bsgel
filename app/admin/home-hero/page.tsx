"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Eye, Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";

type CampaignRow = {
  id: string;
  name: string;
  status: "DRAFT" | "PUBLISHED";
  publishedAt: string | null;
  previewToken: string;
  updatedAt: string;
};

export default function AdminHomeHeroListPage() {
  const { t } = useLanguage();
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/home-hero");
      if (!res.ok) throw new Error("Failed to load");
      const data = await res.json();
      setCampaigns(data.campaigns || []);
    } catch {
      setError(t("admin.homeHero.loadFailed") || "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const createCampaign = async (fromLive: boolean) => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/home-hero", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromLive,
          name: fromLive
            ? `Live snapshot ${new Date().toLocaleDateString()}`
            : `Campaign ${campaigns.length + 1}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Create failed");
      window.location.href = `/admin/home-hero/${data.campaign.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-brand-black">
            <Megaphone className="size-6" aria-hidden />
            {t("admin.homeHero.title") || "Homepage hero"}
          </h1>
          <p className="mt-1 text-sm text-brand-black/60">
            {t("admin.homeHero.subtitle") ||
              "Draft, preview, and publish homepage hero campaigns. The live site keeps the current hero until you publish."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={creating}
            onClick={() => createCampaign(true)}
          >
            {t("admin.homeHero.snapshotLive") || "New from live hero"}
          </Button>
          <Button type="button" disabled={creating} onClick={() => createCampaign(false)}>
            <Plus className="mr-1.5 size-4" aria-hidden />
            {t("admin.homeHero.newCampaign") || "New campaign"}
          </Button>
        </div>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      {loading ? (
        <p className="text-sm text-brand-black/50">
          {t("common.loading") || "Loading…"}
        </p>
      ) : campaigns.length === 0 ? (
        <div className="rounded-lg border border-dashed border-brand-black/15 px-6 py-12 text-center text-sm text-brand-black/55">
          {t("admin.homeHero.empty") ||
            "No campaigns yet. Create one from the live hero to start editing safely."}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-brand-black/10">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-brand-black/[0.03] text-xs uppercase tracking-wider text-brand-black/50">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} className="border-t border-brand-black/8">
                  <td className="px-4 py-3 font-medium text-brand-black">{c.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        c.status === "PUBLISHED"
                          ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800"
                          : "rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700"
                      }
                    >
                      {c.status === "PUBLISHED" ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-brand-black/55">
                    {new Date(c.updatedAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link
                        href={`/home-hero/preview/${c.previewToken}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-brand-black/15 px-2.5 py-1.5 text-xs hover:bg-brand-black/5"
                      >
                        <Eye className="size-3.5" aria-hidden />
                        Preview
                      </Link>
                      <Link
                        href={`/admin/home-hero/${c.id}`}
                        className="inline-flex items-center gap-1 rounded bg-brand-black px-2.5 py-1.5 text-xs text-white hover:bg-brand-black/90"
                      >
                        <Pencil className="size-3.5" aria-hidden />
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
