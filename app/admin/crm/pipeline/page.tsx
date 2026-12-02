"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmCard,
  contactDisplayName,
  formatCrmMoney,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_DEAL_STAGES } from "@/lib/crm/constants";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Deal = {
  id: string;
  title: string;
  stage: string;
  value: number | string;
  currency: string;
  company?: { id: string; name: string } | null;
  contact?: { id: string; firstName: string; lastName: string | null } | null;
};

export default function CrmPipelinePage() {
  const { t } = useLanguage();
  const [columns, setColumns] = useState<Record<string, Deal[]>>({});
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([]);
  const [form, setForm] = useState({
    title: "",
    value: "",
    stage: "NEW",
    companyId: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/crm/deals?board=1");
      if (res.ok) {
        const data = await res.json();
        setColumns(data.columns || {});
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    fetch("/api/admin/crm/companies?limit=100")
      .then((r) => r.json())
      .then((d) => setCompanies(d.companies || []))
      .catch(() => {});
  }, []);

  const move = async (dealId: string, stage: string) => {
    setColumns((prev) => {
      const next: Record<string, Deal[]> = {};
      let moving: Deal | null = null;
      for (const s of CRM_DEAL_STAGES) {
        next[s] = (prev[s] || []).filter((d) => {
          if (d.id === dealId) {
            moving = { ...d, stage };
            return false;
          }
          return true;
        });
      }
      if (moving) next[stage] = [moving, ...(next[stage] || [])];
      return next;
    });

    const res = await fetch(`/api/admin/crm/deals/${dealId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage }),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      await load();
    }
  };

  const create = async () => {
    if (!form.title.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          value: form.value || 0,
          stage: form.stage,
          companyId: form.companyId || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.deals.created"), "success");
      setShowCreate(false);
      setForm({ title: "", value: "", stage: "NEW", companyId: "" });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.pipeline")}
      subtitle={t("crm.appHints.pipeline")}
      actions={
        <Button
          onClick={() => setShowCreate(true)}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-4 w-4" />
          {t("crm.deals.new")}
        </Button>
      }
    >
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {CRM_DEAL_STAGES.map((stage) => {
            const deals = columns[stage] || [];
            const total = deals.reduce((sum, d) => sum + Number(d.value || 0), 0);
            return (
              <div
                key={stage}
                className="w-[280px] shrink-0 rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/70 dark:border-white/10 dark:bg-[#1b1917]"
              >
                <div className="border-b border-brand-champagne/15 px-3 py-3 dark:border-white/10">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#211f1c] dark:text-white">
                    {t(`crm.dealStages.${stage}` as any)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-brand-champagne">
                    {deals.length} · {formatCrmMoney(total)}
                  </p>
                </div>
                <div className="space-y-2 p-2">
                  {deals.map((deal) => (
                    <CrmCard key={deal.id} className="p-3 shadow-sm">
                      <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                        {deal.title}
                      </p>
                      <p className="mt-1 text-xs text-brand-champagne">
                        {formatCrmMoney(deal.value, deal.currency)}
                      </p>
                      {(deal.company || deal.contact) && (
                        <p className="mt-1 text-[11px] text-brand-champagne">
                          {deal.company?.name ||
                            (deal.contact ? contactDisplayName(deal.contact) : "")}
                        </p>
                      )}
                      <select
                        value={deal.stage}
                        onChange={(e) => void move(deal.id, e.target.value)}
                        className={cn(
                          "mt-2 w-full rounded border border-brand-champagne/20 bg-white px-2 py-1 text-[11px] dark:border-white/10 dark:bg-[#211f1c]"
                        )}
                      >
                        {CRM_DEAL_STAGES.map((s) => (
                          <option key={s} value={s}>
                            {t(`crm.dealStages.${s}` as any)}
                          </option>
                        ))}
                      </select>
                    </CrmCard>
                  ))}
                  {!deals.length && (
                    <p className="px-2 py-6 text-center text-[11px] text-brand-champagne">
                      {t("crm.deals.emptyColumn")}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-md border border-brand-champagne/25 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
            <h2 className="text-base font-semibold">{t("crm.deals.new")}</h2>
            <div className="mt-4 space-y-3">
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder={t("crm.fields.title")}
              />
              <Input
                type="number"
                value={form.value}
                onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
                placeholder={t("crm.fields.value")}
              />
              <select
                value={form.stage}
                onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value }))}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              >
                {CRM_DEAL_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {t(`crm.dealStages.${s}` as any)}
                  </option>
                ))}
              </select>
              <select
                value={form.companyId}
                onChange={(e) => setForm((f) => ({ ...f, companyId: e.target.value }))}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              >
                <option value="">{t("crm.filters.noCompany")}</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => void create()}
                disabled={saving || !form.title.trim()}
                className="bg-pink-900 text-white hover:bg-pink-950"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </CrmShell>
  );
}
