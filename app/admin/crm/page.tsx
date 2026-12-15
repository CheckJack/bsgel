"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Contact,
  Filter,
  KanbanSquare,
  Loader2,
  Mail,
  PhoneCall,
  RefreshCw,
  Tags,
  UserPlus,
} from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmCard, CrmStat } from "@/components/admin/crm/crm-primitives";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

const APP_CARDS = [
  { id: "people", href: "/admin/crm/people", icon: Contact },
  { id: "leads", href: "/admin/crm/leads", icon: UserPlus },
  { id: "pipeline", href: "/admin/crm/pipeline", icon: KanbanSquare },
  { id: "followUps", href: "/admin/crm/follow-ups", icon: PhoneCall },
  { id: "calendar", href: "/admin/crm/calendar", icon: CalendarDays },
  { id: "segments", href: "/admin/crm/segments", icon: Filter },
  { id: "campaigns", href: "/admin/crm/campaigns", icon: Mail },
  { id: "tags", href: "/admin/crm/tags", icon: Tags },
] as const;

type Stats = {
  counts: {
    totalPeople: number;
    finalClients: number;
    professionals: number;
    leads: number;
    newThisMonth: number;
    inactive: number;
    needFollowUp: number;
    leadsNotContacted: number;
    leadsNurturing: number;
    followUpsToday: number;
    followUpsOverdue: number;
    tasksWeek: number;
  };
  todayQueue: {
    overdue: Array<{
      id: string;
      description: string;
      scheduledAt: string;
      person?: { id: string; fullName: string } | null;
    }>;
    today: Array<{
      id: string;
      description: string;
      scheduledAt: string;
      person?: { id: string; fullName: string } | null;
    }>;
  };
  recentPeople: Array<{
    id: string;
    fullName: string;
    clientType: string;
    commercialStatus: string;
    city: string | null;
    createdAt: string;
  }>;
  recentEvents: Array<{
    id: string;
    type: string;
    title: string | null;
    body: string;
    createdAt: string;
    person?: { id: string; fullName: string } | null;
  }>;
};

export default function CrmHomePage() {
  const { t, language } = useLanguage();
  const [stats, setStats] = useState<Stats | null>(null);
  const [alerts, setAlerts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const [statsRes, alertsRes] = await Promise.all([
        fetch("/api/admin/crm/stats"),
        fetch("/api/admin/crm/alerts"),
      ]);
      if (statsRes.ok) setStats(await statsRes.json());
      if (alertsRes.ok) setAlerts(await alertsRes.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/admin/crm/backfill", { method: "POST" });
      if (!res.ok) {
        toast(t("crm.syncFailed"), "error");
        return;
      }
      toast(t("crm.syncDone"), "success");
      await load();
    } finally {
      setSyncing(false);
    }
  };

  const queue = [
    ...(stats?.todayQueue.overdue || []),
    ...(stats?.todayQueue.today || []),
  ];

  return (
    <CrmShell
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void sync()}
          disabled={syncing}
          className="gap-1.5"
        >
          {syncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {t("crm.syncFromShop")}
        </Button>
      }
    >
      {loading ? (
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CrmStat
              label={t("crm.stats.totalPeople")}
              value={stats?.counts.totalPeople ?? 0}
            />
            <CrmStat
              label={t("crm.stats.professionals")}
              value={stats?.counts.professionals ?? 0}
              hint={`${t("crm.stats.finalClients")}: ${stats?.counts.finalClients ?? 0}`}
            />
            <CrmStat
              label={t("crm.stats.leads")}
              value={stats?.counts.leads ?? 0}
              hint={`${t("crm.stats.leadsNotContacted")}: ${stats?.counts.leadsNotContacted ?? 0}`}
            />
            <CrmStat
              label={t("crm.stats.needFollowUp")}
              value={stats?.counts.needFollowUp ?? 0}
              hint={`${t("crm.stats.followUpsOverdue")}: ${stats?.counts.followUpsOverdue ?? 0}`}
            />
            <CrmStat
              label={t("crm.stats.newThisMonth")}
              value={stats?.counts.newThisMonth ?? 0}
            />
            <CrmStat
              label={t("crm.stats.inactive")}
              value={stats?.counts.inactive ?? 0}
            />
            <CrmStat
              label={t("crm.stats.followUpsToday")}
              value={stats?.counts.followUpsToday ?? 0}
            />
            <CrmStat
              label={t("crm.stats.tasksWeek")}
              value={stats?.counts.tasksWeek ?? 0}
            />
          </div>

          {alerts?.counts && (
            <CrmCard className="p-4">
              <h2 className="mb-3 text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("crm.alerts.title")}
              </h2>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                <Link href="/admin/crm/follow-ups?filter=overdue" className="rounded border border-brand-champagne/15 px-3 py-2 hover:border-pink-900/40 dark:border-white/10">
                  {t("crm.alerts.overdue")}: <strong>{alerts.counts.followUpsOverdue}</strong>
                </Link>
                <Link href="/admin/crm/follow-ups?filter=today" className="rounded border border-brand-champagne/15 px-3 py-2 hover:border-pink-900/40 dark:border-white/10">
                  {t("crm.alerts.today")}: <strong>{alerts.counts.followUpsToday}</strong>
                </Link>
                <Link href="/admin/crm/leads" className="rounded border border-brand-champagne/15 px-3 py-2 hover:border-pink-900/40 dark:border-white/10">
                  {t("crm.alerts.staleLeads")}: <strong>{alerts.counts.leadsStale}</strong>
                </Link>
                <Link href="/admin/crm/people?commercialStatus=INACTIVE" className="rounded border border-brand-champagne/15 px-3 py-2 hover:border-pink-900/40 dark:border-white/10">
                  {t("crm.alerts.inactive")}: <strong>{alerts.counts.inactive}</strong>
                </Link>
                <div className="rounded border border-brand-champagne/15 px-3 py-2 dark:border-white/10">
                  {t("crm.alerts.singlePurchase")}: <strong>{alerts.counts.singlePurchase}</strong>
                </div>
                <div className="rounded border border-brand-champagne/15 px-3 py-2 dark:border-white/10">
                  {t("crm.alerts.birthdays")}: <strong>{alerts.counts.birthdays}</strong>
                </div>
              </div>
            </CrmCard>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <CrmCard>
              <div className="border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10">
                <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                  {t("crm.todayQueue")}
                </h2>
              </div>
              {queue.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-brand-champagne">
                  <p className="font-medium text-[#211f1c] dark:text-white">
                    {t("crm.todayQueueEmpty")}
                  </p>
                  <p className="mt-1">{t("crm.todayQueueEmptyHint")}</p>
                </div>
              ) : (
                <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
                  {queue.slice(0, 12).map((item) => (
                    <li key={item.id} className="px-4 py-3">
                      <Link
                        href={`/admin/crm/people/${item.person?.id || ""}`}
                        className="block text-sm font-medium text-[#211f1c] hover:text-pink-900 dark:text-white"
                      >
                        {item.person?.fullName || "—"}
                      </Link>
                      <p className="mt-0.5 text-xs text-brand-champagne line-clamp-2">
                        {item.description}
                      </p>
                      <p className="mt-1 text-[10px] uppercase tracking-wide text-brand-champagne">
                        {new Date(item.scheduledAt).toLocaleString(locale)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CrmCard>

            <CrmCard>
              <div className="border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10">
                <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                  {t("crm.recentActivity")}
                </h2>
              </div>
              {(stats?.recentEvents?.length || 0) === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-brand-champagne">
                  {t("crm.emptyActivity")}
                </div>
              ) : (
                <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
                  {(stats?.recentEvents || []).map((ev) => (
                    <li key={ev.id} className="px-4 py-3">
                      <Link
                        href={`/admin/crm/people/${ev.person?.id || ""}`}
                        className="text-sm font-medium text-[#211f1c] hover:text-pink-900 dark:text-white"
                      >
                        {ev.person?.fullName || ev.title || ev.type}
                      </Link>
                      <p className="mt-0.5 text-xs text-brand-champagne line-clamp-2">
                        {ev.body}
                      </p>
                      <p className="mt-1 text-[10px] text-brand-champagne">
                        {new Date(ev.createdAt).toLocaleString(locale)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CrmCard>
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
        </>
      )}
    </CrmShell>
  );
}
