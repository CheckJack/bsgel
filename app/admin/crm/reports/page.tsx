"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmCard,
  CrmStat,
  formatCrmMoney,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";

export default function CrmReportsPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState<any>(null);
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

  return (
    <CrmShell title={t("crm.apps.reports")} subtitle={t("crm.appHints.reports")}>
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <CrmStat
              label={t("crm.stats.companies")}
              value={stats?.counts?.companies ?? 0}
            />
            <CrmStat
              label={t("crm.stats.contacts")}
              value={stats?.counts?.contacts ?? 0}
            />
            <CrmStat
              label={t("crm.stats.leads")}
              value={stats?.counts?.leads ?? 0}
            />
            <CrmStat
              label={t("crm.stats.deals")}
              value={stats?.counts?.deals ?? 0}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <CrmCard className="p-4">
              <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("crm.reports.pipelineByStage")}
              </h2>
              <ul className="mt-3 space-y-2">
                {(stats?.dealsByStage || []).map((row: any) => (
                  <li
                    key={row.stage}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-brand-champagne">
                      {t(`crm.dealStages.${row.stage}` as any)}
                    </span>
                    <span className="font-medium text-[#211f1c] dark:text-white">
                      {row.count} · {formatCrmMoney(row.value)}
                    </span>
                  </li>
                ))}
              </ul>
            </CrmCard>

            <CrmCard className="p-4">
              <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                {t("crm.reports.leadsByStatus")}
              </h2>
              <ul className="mt-3 space-y-2">
                {(stats?.leadsByStatus || []).map((row: any) => (
                  <li
                    key={row.status}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-brand-champagne">
                      {t(`crm.leadStatuses.${row.status}` as any)}
                    </span>
                    <span className="font-medium text-[#211f1c] dark:text-white">
                      {row.count}
                    </span>
                  </li>
                ))}
              </ul>
            </CrmCard>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <CrmStat
              label={t("crm.stats.openPipeline")}
              value={formatCrmMoney(stats?.pipeline?.openValue)}
              hint={t("crm.stats.openDeals", {
                count: String(stats?.pipeline?.openCount ?? 0),
              })}
            />
            <CrmStat
              label={t("crm.stats.won")}
              value={formatCrmMoney(stats?.pipeline?.wonValue)}
              hint={t("crm.stats.wonDeals", {
                count: String(stats?.pipeline?.wonCount ?? 0),
              })}
            />
          </div>
        </>
      )}
    </CrmShell>
  );
}
