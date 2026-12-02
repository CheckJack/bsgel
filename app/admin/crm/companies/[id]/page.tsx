"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import {
  CrmBadge,
  CrmCard,
  contactDisplayName,
  formatCrmMoney,
} from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_COMPANY_TYPES } from "@/lib/crm/constants";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Tab = "overview" | "contacts" | "deals" | "leads" | "activity";

export default function CrmCompanyFichePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { t, language } = useLanguage();
  const [company, setCompany] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [note, setNote] = useState("");
  const [postingNote, setPostingNote] = useState(false);

  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/crm/companies/${id}`);
      if (!res.ok) {
        toast(t("crm.errors.notFound"), "error");
        router.push("/admin/crm/companies");
        return;
      }
      setCompany(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const save = async () => {
    if (!company || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/crm/companies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: company.name,
          legalName: company.legalName,
          type: company.type,
          email: company.email,
          phone: company.phone,
          website: company.website,
          vatNumber: company.vatNumber,
          address: company.address,
          city: company.city,
          postalCode: company.postalCode,
          country: company.country,
          isBioDiamond: company.isBioDiamond,
          notes: company.notes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      setCompany(data);
      toast(t("crm.saved"), "success");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!confirm(t("crm.companies.deleteConfirm"))) return;
    const res = await fetch(`/api/admin/crm/companies/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast(t("crm.errors.delete"), "error");
      return;
    }
    toast(t("crm.companies.deleted"), "success");
    router.push("/admin/crm/companies");
  };

  const addNote = async () => {
    if (!note.trim() || postingNote) return;
    setPostingNote(true);
    try {
      const res = await fetch("/api/admin/crm/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "NOTE",
          title: t("crm.activity.note"),
          body: note.trim(),
          companyId: id,
        }),
      });
      if (!res.ok) {
        toast(t("crm.errors.save"), "error");
        return;
      }
      setNote("");
      await load();
      setTab("activity");
    } finally {
      setPostingNote(false);
    }
  };

  if (loading || !company) {
    return (
      <CrmShell title={t("crm.apps.companies")}>
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      </CrmShell>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: t("crm.tabs.overview") },
    { id: "contacts", label: t("crm.tabs.contacts") },
    { id: "deals", label: t("crm.tabs.deals") },
    { id: "leads", label: t("crm.tabs.leads") },
    { id: "activity", label: t("crm.tabs.activity") },
  ];

  return (
    <CrmShell
      title={company.name}
      subtitle={t(`crm.companyTypes.${company.type}` as any)}
      actions={
        <>
          <Button variant="outline" onClick={() => router.push("/admin/crm/companies")}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            {t("common.back")}
          </Button>
          <Button
            variant="outline"
            onClick={() => void remove()}
            className="text-red-700"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button
            onClick={() => void save()}
            disabled={saving}
            className="bg-pink-900 text-white hover:bg-pink-950"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.save")}
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap gap-1 rounded-md border border-brand-champagne/20 bg-white p-1 dark:border-white/10 dark:bg-[#211f1c]">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={cn(
              "rounded px-3 py-2 text-xs font-medium",
              tab === tb.id
                ? "bg-pink-900 text-white"
                : "text-brand-champagne hover:bg-[#f7f5f2] dark:hover:bg-white/5"
            )}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <CrmCard className="space-y-3 p-4 lg:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("crm.fields.name")}>
                <Input
                  value={company.name || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, name: e.target.value }))
                  }
                />
              </Field>
              <Field label={t("crm.fields.legalName")}>
                <Input
                  value={company.legalName || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, legalName: e.target.value }))
                  }
                />
              </Field>
              <Field label={t("crm.fields.type")}>
                <select
                  value={company.type}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, type: e.target.value }))
                  }
                  className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
                >
                  {CRM_COMPANY_TYPES.map((tp) => (
                    <option key={tp} value={tp}>
                      {t(`crm.companyTypes.${tp}` as any)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("crm.fields.vat")}>
                <Input
                  value={company.vatNumber || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, vatNumber: e.target.value }))
                  }
                />
              </Field>
              <Field label={t("crm.fields.email")}>
                <Input
                  value={company.email || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, email: e.target.value }))
                  }
                />
              </Field>
              <Field label={t("crm.fields.phone")}>
                <Input
                  value={company.phone || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, phone: e.target.value }))
                  }
                />
              </Field>
              <Field label={t("crm.fields.city")}>
                <Input
                  value={company.city || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, city: e.target.value }))
                  }
                />
              </Field>
              <Field label={t("crm.fields.website")}>
                <Input
                  value={company.website || ""}
                  onChange={(e) =>
                    setCompany((c: any) => ({ ...c, website: e.target.value }))
                  }
                />
              </Field>
            </div>
            <Field label={t("crm.fields.address")}>
              <textarea
                value={company.address || ""}
                onChange={(e) =>
                  setCompany((c: any) => ({ ...c, address: e.target.value }))
                }
                rows={3}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              />
            </Field>
            <label className="flex items-center gap-2 text-sm text-[#211f1c] dark:text-white">
              <input
                type="checkbox"
                checked={Boolean(company.isBioDiamond)}
                onChange={(e) =>
                  setCompany((c: any) => ({
                    ...c,
                    isBioDiamond: e.target.checked,
                  }))
                }
              />
              Bio Diamond
            </label>
          </CrmCard>

          <div className="space-y-4">
            <CrmCard className="space-y-2 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                {t("crm.fields.summary")}
              </p>
              <p className="text-sm text-[#211f1c] dark:text-white">
                {company._count?.contacts ?? company.contacts?.length ?? 0}{" "}
                {t("crm.tabs.contacts").toLowerCase()}
              </p>
              <p className="text-sm text-[#211f1c] dark:text-white">
                {company._count?.deals ?? company.deals?.length ?? 0}{" "}
                {t("crm.tabs.deals").toLowerCase()}
              </p>
              <p className="text-sm text-[#211f1c] dark:text-white">
                {company._count?.leads ?? company.leads?.length ?? 0}{" "}
                {t("crm.tabs.leads").toLowerCase()}
              </p>
              {company.salon && (
                <Link
                  href="/admin/salons"
                  className="block text-sm text-pink-900 hover:underline"
                >
                  {t("crm.linkedSalon")}: {company.salon.name}
                </Link>
              )}
            </CrmCard>
            <CrmCard className="space-y-2 p-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                {t("crm.activity.addNote")}
              </p>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={4}
                placeholder={t("crm.activity.notePlaceholder")}
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              />
              <Button
                onClick={() => void addNote()}
                disabled={postingNote || !note.trim()}
                className="w-full gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
              >
                {postingNote ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {t("crm.activity.addNote")}
              </Button>
            </CrmCard>
          </div>
        </div>
      )}

      {tab === "contacts" && (
        <CrmCard>
          <div className="flex items-center justify-between border-b border-brand-champagne/15 px-4 py-3 dark:border-white/10">
            <h2 className="text-sm font-semibold">{t("crm.tabs.contacts")}</h2>
            <Link href={`/admin/crm/contacts?companyId=${id}`}>
              <Button size="sm" className="gap-1 bg-pink-900 text-white hover:bg-pink-950">
                <Plus className="h-3.5 w-3.5" />
                {t("crm.contacts.new")}
              </Button>
            </Link>
          </div>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(company.contacts || []).map((c: any) => (
              <li key={c.id}>
                <Link
                  href={`/admin/crm/contacts/${c.id}`}
                  className="flex items-center justify-between px-4 py-3 hover:bg-[#f7f5f2]/60 dark:hover:bg-white/[0.03]"
                >
                  <div>
                    <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                      {contactDisplayName(c)}
                      {c.isPrimary && (
                        <span className="ml-2">
                          <CrmBadge tone="accent">{t("crm.contacts.primary")}</CrmBadge>
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-brand-champagne">
                      {c.email || c.phone || "—"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
            {!company.contacts?.length && (
              <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                {t("crm.contacts.empty")}
              </p>
            )}
          </ul>
        </CrmCard>
      )}

      {tab === "deals" && (
        <CrmCard>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(company.deals || []).map((d: any) => (
              <li key={d.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                    {d.title}
                  </p>
                  <p className="text-xs text-brand-champagne">
                    {t(`crm.dealStages.${d.stage}` as any)} · {formatCrmMoney(d.value)}
                  </p>
                </div>
                <Link href="/admin/crm/pipeline" className="text-xs text-pink-900">
                  {t("crm.apps.pipeline")}
                </Link>
              </li>
            ))}
            {!company.deals?.length && (
              <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                {t("crm.deals.empty")}
              </p>
            )}
          </ul>
        </CrmCard>
      )}

      {tab === "leads" && (
        <CrmCard>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(company.leads || []).map((l: any) => (
              <li key={l.id} className="px-4 py-3">
                <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                  {l.title}
                </p>
                <p className="text-xs text-brand-champagne">
                  {t(`crm.leadStatuses.${l.status}` as any)}
                </p>
              </li>
            ))}
            {!company.leads?.length && (
              <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                {t("crm.leads.empty")}
              </p>
            )}
          </ul>
        </CrmCard>
      )}

      {tab === "activity" && (
        <CrmCard>
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {(company.activities || []).map((a: any) => (
              <li key={a.id} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                      {a.title || t(`crm.activityTypes.${a.type}` as any)}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-xs text-brand-champagne">
                      {a.body}
                    </p>
                  </div>
                  <time className="shrink-0 text-[11px] text-brand-champagne">
                    {new Date(a.createdAt).toLocaleString(locale)}
                  </time>
                </div>
              </li>
            ))}
            {!company.activities?.length && (
              <p className="px-4 py-8 text-center text-sm text-brand-champagne">
                {t("crm.emptyActivity")}
              </p>
            )}
          </ul>
        </CrmCard>
      )}
    </CrmShell>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
        {label}
      </span>
      {children}
    </label>
  );
}
