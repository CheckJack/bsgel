"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Loader2, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmBadge,
  CrmCard,
  CrmEmpty,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_COMPANY_TYPES } from "@/lib/crm/constants";
import { toast } from "@/components/ui/toast";

type Company = {
  id: string;
  name: string;
  type: string;
  email: string | null;
  city: string | null;
  phone: string | null;
  isBioDiamond: boolean;
  updatedAt: string;
  _count?: { contacts: number; deals: number; leads: number };
};

export default function CrmCompaniesPage() {
  const { t, language } = useLanguage();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    type: "SALON",
    email: "",
    phone: "",
    city: "",
  });

  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (q.trim()) params.set("q", q.trim());
      if (type !== "all") params.set("type", type);
      const res = await fetch(`/api/admin/crm/companies?${params}`);
      if (res.ok) {
        const data = await res.json();
        setCompanies(data.companies || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  const create = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.companies.created"), "success");
      setShowCreate(false);
      setForm({ name: "", type: "SALON", email: "", phone: "", city: "" });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.companies")}
      subtitle={t("crm.appHints.companies")}
      actions={
        <Button
          onClick={() => setShowCreate(true)}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-4 w-4" />
          {t("crm.companies.new")}
        </Button>
      }
    >
      <CrmCard className="p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void load();
              }}
              placeholder={t("crm.companies.search")}
              className="border-brand-champagne/25 pl-9"
            />
          </div>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
          >
            <option value="all">{t("crm.filters.allTypes")}</option>
            {CRM_COMPANY_TYPES.map((tp) => (
              <option key={tp} value={tp}>
                {t(`crm.companyTypes.${tp}` as any)}
              </option>
            ))}
          </select>
          <Button variant="outline" onClick={() => void load()}>
            {t("common.search")}
          </Button>
        </div>
      </CrmCard>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : companies.length === 0 ? (
          <CrmEmpty
            icon={Building2}
            title={t("crm.companies.empty")}
            hint={t("crm.companies.emptyHint")}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-brand-champagne/15 text-[11px] uppercase tracking-wide text-brand-champagne dark:border-white/10">
                <tr>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.name")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.type")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.city")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.contacts")}</th>
                  <th className="px-4 py-3 font-medium">{t("crm.fields.updated")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/5">
                {companies.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f7f5f2]/60 dark:hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/crm/companies/${c.id}`}
                        className="font-medium text-[#211f1c] hover:text-pink-900 dark:text-white"
                      >
                        {c.name}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2">
                        {c.email && (
                          <span className="text-xs text-brand-champagne">{c.email}</span>
                        )}
                        {c.isBioDiamond && (
                          <CrmBadge tone="accent">Bio Diamond</CrmBadge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <CrmBadge>{t(`crm.companyTypes.${c.type}` as any)}</CrmBadge>
                    </td>
                    <td className="px-4 py-3 text-brand-champagne">{c.city || "—"}</td>
                    <td className="px-4 py-3 text-brand-champagne">
                      {c._count?.contacts ?? 0}
                    </td>
                    <td className="px-4 py-3 text-xs text-brand-champagne">
                      {new Date(c.updatedAt).toLocaleString(locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CrmCard>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-md border border-brand-champagne/25 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
            <h2 className="text-base font-semibold text-[#211f1c] dark:text-white">
              {t("crm.companies.new")}
            </h2>
            <div className="mt-4 space-y-3">
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={t("crm.fields.name")}
              />
              <select
                value={form.type}
                onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              >
                {CRM_COMPANY_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {t(`crm.companyTypes.${tp}` as any)}
                  </option>
                ))}
              </select>
              <Input
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder={t("crm.fields.email")}
              />
              <Input
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder={t("crm.fields.phone")}
              />
              <Input
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder={t("crm.fields.city")}
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                onClick={() => void create()}
                disabled={saving || !form.name.trim()}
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
