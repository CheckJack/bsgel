"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { invalidateNailTryOnEnabledCache } from "@/hooks/use-nail-tryon-enabled";
import { cn } from "@/lib/utils";

type UsagePayload = {
  limits: { globalPerDay: number; perClientPerDay?: number; costPerGenEur: number };
  today: {
    used: number;
    remaining: number;
    costEur: number;
    day: string;
  };
  range: {
    days: number;
    from: string;
    to: string;
    generations: number;
    costEur: number;
  };
  daily: Array<{ day: string; count: number; costEur: number }>;
  byUser: Array<{
    userId: string | null;
    name: string | null;
    email: string | null;
    count: number;
    costEur: number;
  }>;
  recent: Array<{
    id: string;
    createdAt: string;
    productSlug: string | null;
    productName: string | null;
    model: string | null;
    costEur: number;
    user: { id: string; name: string | null; email: string } | null;
  }>;
};

type SettingsPayload = {
  enabled: boolean;
  envEnabled: boolean;
  limits: { globalPerDay: number; perClientPerDay: number };
};

function eur(n: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export default function AdminNailTryOnUsagePage() {
  const { t, language } = useLanguage();
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const [data, setData] = useState<UsagePayload | null>(null);
  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [days, setDays] = useState(30);

  const loadSettings = useCallback(async () => {
    const res = await fetch("/api/admin/nail-tryon/settings", { cache: "no-store" });
    if (!res.ok) throw new Error("settings");
    setSettings(await res.json());
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [usageRes] = await Promise.all([
        fetch(`/api/admin/nail-tryon/usage?days=${days}`),
        loadSettings().catch(() => {
          /* settings failure surfaced below if null */
        }),
      ]);
      if (!usageRes.ok) throw new Error("load");
      setData(await usageRes.json());
    } catch {
      toast(t("admin.nailTryOn.errors.load"), "error");
    } finally {
      setLoading(false);
    }
  }, [days, loadSettings, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleEnabled = async () => {
    if (!settings || !settings.envEnabled || toggling) return;
    setToggling(true);
    try {
      const res = await fetch("/api/admin/nail-tryon/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: !settings.enabled }),
      });
      if (!res.ok) throw new Error("toggle");
      const next = (await res.json()) as SettingsPayload;
      setSettings(next);
      invalidateNailTryOnEnabledCache();
    } catch {
      toast(t("admin.nailTryOn.errors.toggle"), "error");
    } finally {
      setToggling(false);
    }
  };

  const maxDaily = Math.max(1, ...(data?.daily.map((d) => d.count) || [1]));
  const perClient =
    data?.limits.perClientPerDay ?? settings?.limits.perClientPerDay ?? 5;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
          {t("admin.nailTryOn.eyebrow")}
        </p>
        <h1 className="text-2xl font-semibold text-[#211f1c] dark:text-white">
          {t("admin.nailTryOn.title")}
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-brand-champagne">
          {t("admin.nailTryOn.subtitle")}
        </p>
      </div>

      <section className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
              {t("admin.nailTryOn.toggleLabel")}
            </p>
            <p className="mt-1 text-xs text-brand-champagne">
              {t("admin.nailTryOn.toggleHint")}
            </p>
            <p className="mt-1 text-xs text-brand-champagne">
              {t("admin.nailTryOn.perClientHint", { n: String(perClient) })}
            </p>
            {settings && !settings.envEnabled ? (
              <p className="mt-2 text-xs text-red-700 dark:text-red-300">
                {t("admin.nailTryOn.toggleEnvBlocked")}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings?.enabled ?? false}
            disabled={!settings || !settings.envEnabled || toggling}
            onClick={() => void toggleEnabled()}
            className={cn(
              "relative inline-flex h-9 w-[4.5rem] shrink-0 items-center rounded-full border transition-colors",
              settings?.enabled
                ? "border-pink-900/30 bg-pink-900"
                : "border-brand-champagne/30 bg-[#f7f5f2] dark:bg-white/10",
              (!settings || !settings.envEnabled || toggling) && "opacity-60"
            )}
          >
            <span
              className={cn(
                "absolute left-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[10px] font-semibold text-[#211f1c] shadow transition-transform",
                settings?.enabled && "translate-x-8"
              )}
            >
              {toggling ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : settings?.enabled ? (
                t("admin.nailTryOn.toggleOn").slice(0, 2)
              ) : (
                t("admin.nailTryOn.toggleOff").slice(0, 3)
              )}
            </span>
          </button>
        </div>
      </section>

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-brand-champagne">
          <Loader2 className="h-5 w-5 animate-spin" />
          {t("common.loading")}
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label={t("admin.nailTryOn.todayUsed")}
              value={`${data.today.used} / ${data.limits.globalPerDay}`}
              hint={t("admin.nailTryOn.sharedPool")}
            />
            <StatCard
              label={t("admin.nailTryOn.todayRemaining")}
              value={String(data.today.remaining)}
            />
            <StatCard
              label={t("admin.nailTryOn.todayCost")}
              value={eur(data.today.costEur, locale)}
              hint={`${eur(data.limits.costPerGenEur, locale)} × ${t("admin.nailTryOn.perGen")}`}
            />
            <StatCard
              label={t("admin.nailTryOn.rangeCost", { days: String(days) })}
              value={eur(data.range.costEur, locale)}
              hint={`${data.range.generations} ${t("admin.nailTryOn.generations")}`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={cn(
                  "rounded border px-2.5 py-1 text-xs",
                  days === d
                    ? "border-pink-900/30 bg-brand-sweet-bianca/40 text-[#211f1c] dark:border-brand-sweet-bianca/30 dark:bg-white/10 dark:text-white"
                    : "border-brand-champagne/20 text-brand-champagne"
                )}
              >
                {d}d
              </button>
            ))}
            <button
              type="button"
              onClick={() => void load()}
              className="ml-auto text-xs font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
            >
              {t("common.refresh")}
            </button>
          </div>

          <section className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
            <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
              {t("admin.nailTryOn.dailyTitle")}
            </h2>
            <div className="mt-4 flex items-end gap-1 overflow-x-auto pb-1">
              {data.daily.map((d) => (
                <div
                  key={d.day}
                  className="flex w-8 shrink-0 flex-col items-center gap-1"
                  title={`${d.day}: ${d.count} · ${eur(d.costEur, locale)}`}
                >
                  <span className="text-[9px] text-brand-champagne">
                    {d.count || ""}
                  </span>
                  <div className="flex h-24 w-full items-end rounded-sm bg-[#f7f5f2] dark:bg-white/5">
                    <div
                      className="w-full rounded-sm bg-pink-900/80"
                      style={{
                        height: `${Math.max(d.count ? 8 : 0, (d.count / maxDaily) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="text-[8px] text-brand-champagne">
                    {d.day.slice(8)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]">
              <div className="border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10">
                <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                  {t("admin.nailTryOn.byUser")}
                </h2>
              </div>
              {data.byUser.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                  {t("admin.nailTryOn.empty")}
                </p>
              ) : (
                <ul className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {data.byUser.map((u) => (
                    <li
                      key={u.userId || "anon"}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#211f1c] dark:text-white">
                          {u.name || u.email || t("admin.nailTryOn.unknownUser")}
                        </p>
                        {u.email && u.name ? (
                          <p className="truncate text-xs text-brand-champagne">
                            {u.email}
                          </p>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right text-xs text-brand-champagne">
                        <p className="font-semibold text-[#211f1c] dark:text-white">
                          {u.count}
                        </p>
                        <p>{eur(u.costEur, locale)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]">
              <div className="border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10">
                <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                  {t("admin.nailTryOn.recent")}
                </h2>
              </div>
              {data.recent.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                  {t("admin.nailTryOn.empty")}
                </p>
              ) : (
                <ul className="max-h-[28rem] divide-y divide-brand-champagne/10 overflow-y-auto dark:divide-white/10">
                  {data.recent.map((r) => (
                    <li key={r.id} className="px-4 py-2.5 text-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#211f1c] dark:text-white">
                            {r.productName || r.productSlug || "—"}
                          </p>
                          <p className="truncate text-xs text-brand-champagne">
                            {r.user?.name ||
                              r.user?.email ||
                              t("admin.nailTryOn.unknownUser")}
                            {r.model ? ` · ${r.model}` : ""}
                          </p>
                        </div>
                        <div className="shrink-0 text-right text-xs text-brand-champagne">
                          <p>{eur(r.costEur, locale)}</p>
                          <p>
                            {new Date(r.createdAt).toLocaleString(locale, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
      <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
        {label}
      </p>
      <p className="mt-1 text-xl font-semibold text-[#211f1c] dark:text-white">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-[11px] text-brand-champagne">{hint}</p>
      ) : null}
    </div>
  );
}
