"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  Contact,
  Filter,
  History,
  KanbanSquare,
  Loader2,
  UserPlus,
} from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmCard,
  CrmStat,
  formatCrmMoney,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";

const APP_CARDS = [
  { id: "companies", href: "/admin/crm/companies", icon: Building2 },
  { id: "contacts", href: "/admin/crm/contacts", icon: Contact },
  { id: "leads", href: "/admin/crm/leads", icon: UserPlus },
  { id: "pipeline", href: "/admin/crm/pipeline", icon: KanbanSquare },
  { id: "activity", href: "/admin/crm/activity", icon: History },
  { id: "segments", href: "/admin/crm/segments", icon: Filter },
  { id: "importExport", href: "/admin/crm/import-export", icon: ArrowLeftRight },
  { id: "reports", href: "/admin/crm/reports", icon: BarChart3 },
] as const;

type Stats = {
  counts: {
    companies: number;
    contacts: number;
    leads: number;
    deals: number;
    activities: number;
    segments: number;
  };
  pipeline: {
    openCount: number;
    openValue: number | string;
    wonCount: number;
    wonValue: number | string;
  };
  recentActivities: Array<{
    id: string;
    type: string;
    title: string | null;
    body: string;
    createdAt: string;
    company?: { id: string; name: string } | null;
    contact?: { id: string; firstName: string; lastName: string | null } | null;
  }>;
};

export default function CrmHomePage() {
  const { t, language } = useLanguage();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/crm/stats");
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setStats(data);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const locale = language === "pt" ? "pt-PT" : "en-GB";

  return (
    <CrmShell>
      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CrmStat
              label={t("crm.stats.companies")}
              value={stats?.counts.companies ?? 0}
            />
            <CrmStat
              label={t("crm.stats.contacts")}
              value={stats?.counts.contacts ?? 0}
            />
            <CrmStat
              label={t("crm.stats.openPipeline")}
              value={formatCrmMoney(stats?.pipeline.openValue)}
              hint={t("crm.stats.openDeals", {
                count: String(stats?.pipeline.openCount ?? 0),
              })}
            />
            <CrmStat
              label={t("crm.stats.won")}
              value={formatCrmMoney(stats?.pipeline.wonValue)}
              hint={t("crm.stats.wonDeals", {
                count: String(stats?.pipeline.wonCount ?? 0),
              })}
            />
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-[#211f1c] dark:text-white">
              {t("crm.appsHeading")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {APP_CARDS.map((app) => {
                const Icon = app.icon;
                return (
                  <Link key={app.id} href={app.href} className="group">
                    <CrmCard className="h-full p-4 transition group-hover:border-pink-900/40">
                      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f7f5f2] text-pink-900 dark:bg-white/5 dark:text-brand-sweet-bianca">
                        <Icon className="h-4 w-4" />
                      </div>
                      <p className="mt-3 text-sm font-semibold text-[#211f1c] dark:text-white">
                        {t(`crm.apps.${app.id}` as any)}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-brand-champagne">
                        {t(`crm.appHints.${app.id}` as any)}
                      </p>
                    </CrmCard>
                  </Link>
                );
              })}
            </div>
          </div>

          <CrmCard>
            <div className="border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10">
              <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("crm.recentActivity")}
              </h2>
            </div>
            {!stats?.recentActivities?.length ? (
              <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                {t("crm.emptyActivity")}
              </p>
            ) : (
              <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
                {stats.recentActivities.map((a) => (
                  <li key={a.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                          {a.title || a.type}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-brand-champagne">
                          {a.body}
                        </p>
                        {(a.company || a.contact) && (
                          <p className="mt-1 text-[11px] text-brand-champagne">
                            {a.company?.name ||
                              [a.contact?.firstName, a.contact?.lastName]
                                .filter(Boolean)
                                .join(" ")}
                          </p>
                        )}
                      </div>
                      <time className="shrink-0 text-[11px] text-brand-champagne">
                        {new Date(a.createdAt).toLocaleString(locale)}
                      </time>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CrmCard>
        </>
      )}
    </CrmShell>
  );
}
