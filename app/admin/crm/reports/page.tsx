"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/crm/reports");
        if (res.ok && !cancelled) setData(await res.json());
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
              label={t("crm.reports.newThisMonth")}
              value={data?.newThisMonth ?? 0}
              hint={`${t("crm.reports.prevMonth")}: ${data?.newPrevMonth ?? 0}`}
            />
            <CrmStat
              label={t("crm.reports.conversionRate")}
              value={`${data?.conversionRate ?? 0}%`}
              hint={`${data?.convertedLeads ?? 0} / ${data?.totalLeadsEver ?? 0}`}
            />
            <CrmStat
              label={t("crm.reports.avgDaysToFirstOrder")}
              value={
                data?.avgDaysToFirstOrder != null
                  ? String(data.avgDaysToFirstOrder)
                  : "—"
              }
            />
            <CrmStat
              label={t("crm.reports.followUpsOpen")}
              value={data?.followUps?.open ?? 0}
              hint={`${t("crm.reports.followUpsDone")}: ${data?.followUps?.done ?? 0}`}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <CrmCard className="p-4">
              <h2 className="text-sm font-semibold">
                {t("crm.reports.byClientType")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {(data?.byClientType || []).map((row: any) => (
                  <li key={row.clientType} className="flex justify-between">
                    <span className="text-brand-champagne">
                      {t(`crm.clientTypes.${row.clientType}` as any)}
                    </span>
                    <span className="font-medium">{row.count}</span>
                  </li>
                ))}
              </ul>
            </CrmCard>

            <CrmCard className="p-4">
              <h2 className="text-sm font-semibold">
                {t("crm.reports.byStatus")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {(data?.byStatus || []).map((row: any) => (
                  <li key={row.commercialStatus} className="flex justify-between">
                    <span className="text-brand-champagne">
                      {t(`crm.commercialStatuses.${row.commercialStatus}` as any)}
                    </span>
                    <span className="font-medium">{row.count}</span>
                  </li>
                ))}
              </ul>
            </CrmCard>

            <CrmCard className="p-4">
              <h2 className="text-sm font-semibold">
                {t("crm.reports.byOrigin")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {(data?.byOrigin || []).length === 0 ? (
                  <li className="text-brand-champagne text-xs">—</li>
                ) : (
                  (data?.byOrigin || []).map((row: any) => (
                    <li key={row.origin} className="flex justify-between">
                      <span className="text-brand-champagne">
                        {t(`crm.origins.${row.origin}` as any)}
                      </span>
                      <span className="font-medium">{row.count}</span>
                    </li>
                  ))
                )}
              </ul>
            </CrmCard>

            <CrmCard className="p-4">
              <h2 className="text-sm font-semibold">
                {t("crm.reports.byDistrict")}
              </h2>
              <ul className="mt-3 space-y-2 text-sm">
                {(data?.byDistrict || []).map((row: any) => (
                  <li key={row.district || "x"} className="flex justify-between">
                    <span className="text-brand-champagne">
                      {row.district || "—"}
                    </span>
                    <span className="font-medium">{row.count}</span>
                  </li>
                ))}
              </ul>
            </CrmCard>

            <CrmCard className="p-4 lg:col-span-2">
              <h2 className="text-sm font-semibold">
                {t("crm.reports.topSpenders")}
              </h2>
              <ul className="mt-3 divide-y divide-brand-champagne/10 dark:divide-white/5">
                {(data?.topSpenders || []).map((p: any) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between py-2 text-sm"
                  >
                    <div>
                      <Link
                        href={`/admin/crm/people/${p.id}`}
                        className="font-medium hover:text-pink-900"
                      >
                        {p.fullName}
                      </Link>
                      <p className="text-[11px] text-brand-champagne">
                        {t(`crm.clientTypes.${p.clientType}` as any)} ·{" "}
                        {p.city || "—"} · {p.orderCount}{" "}
                        {t("crm.people.orderCount").toLowerCase()}
                      </p>
                    </div>
                    <span className="font-semibold">
                      {formatCrmMoney(p.totalSpent)}
                    </span>
                  </li>
                ))}
              </ul>
            </CrmCard>
          </div>
        </>
      )}
    </CrmShell>
  );
}
