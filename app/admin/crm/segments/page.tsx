"use client";

import { useEffect, useState } from "react";
import { Download, Filter, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import {
  CRM_CLIENT_TYPES,
  CRM_COMMERCIAL_STATUSES,
  CRM_LEAD_STAGES,
} from "@/lib/crm/person-constants";
import { toast } from "@/components/ui/toast";

type RuleDraft = {
  city: string;
  district: string;
  clientType: string;
  commercialStatus: string;
  leadStage: string;
  tagId: string;
  isLead: string;
  marketingConsent: string;
  daysWithoutPurchase: string;
  boughtCategorySlug: string;
  neverBoughtCategorySlug: string;
  minOrders: string;
};

const emptyRules = (): RuleDraft => ({
  city: "",
  district: "",
  clientType: "",
  commercialStatus: "",
  leadStage: "",
  tagId: "",
  isLead: "",
  marketingConsent: "",
  daysWithoutPurchase: "",
  boughtCategorySlug: "",
  neverBoughtCategorySlug: "",
  minOrders: "",
});

function draftToRules(d: RuleDraft) {
  const rules: Array<{ field: string; op: string; value: string | boolean | number }> = [];
  if (d.city.trim()) rules.push({ field: "city", op: "contains", value: d.city.trim() });
  if (d.district.trim())
    rules.push({ field: "district", op: "contains", value: d.district.trim() });
  if (d.clientType) rules.push({ field: "clientType", op: "eq", value: d.clientType });
  if (d.commercialStatus)
    rules.push({ field: "commercialStatus", op: "eq", value: d.commercialStatus });
  if (d.leadStage) rules.push({ field: "leadStage", op: "eq", value: d.leadStage });
  if (d.tagId) rules.push({ field: "tagId", op: "eq", value: d.tagId });
  if (d.isLead === "true") rules.push({ field: "isLead", op: "eq", value: true });
  if (d.isLead === "false") rules.push({ field: "isLead", op: "eq", value: false });
  if (d.marketingConsent === "true")
    rules.push({ field: "marketingConsent", op: "eq", value: true });
  if (d.daysWithoutPurchase)
    rules.push({
      field: "daysWithoutPurchase",
      op: "gte",
      value: Number(d.daysWithoutPurchase),
    });
  if (d.boughtCategorySlug.trim())
    rules.push({
      field: "boughtCategorySlug",
      op: "eq",
      value: d.boughtCategorySlug.trim(),
    });
  if (d.neverBoughtCategorySlug.trim())
    rules.push({
      field: "neverBoughtCategorySlug",
      op: "eq",
      value: d.neverBoughtCategorySlug.trim(),
    });
  if (d.minOrders)
    rules.push({ field: "minOrders", op: "gte", value: Number(d.minOrders) });
  return rules;
}

export default function CrmSegmentsPage() {
  const { t } = useLanguage();
  const [segments, setSegments] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<RuleDraft>(emptyRules());
  const [preview, setPreview] = useState<{
    total: number;
    marketingEligible: number;
    people: any[];
  } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [segRes, tagRes] = await Promise.all([
        fetch("/api/admin/crm/segments"),
        fetch("/api/admin/crm/tags"),
      ]);
      if (segRes.ok) {
        const data = await segRes.json();
        setSegments((data.segments || []).filter((s: any) => s.entityType === "PERSON"));
      }
      if (tagRes.ok) {
        const data = await tagRes.json();
        setTags(data.tags || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const runPreview = async () => {
    setPreviewing(true);
    try {
      const res = await fetch("/api/admin/crm/segments/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules: draftToRules(draft), limit: 40 }),
      });
      if (!res.ok) {
        toast(t("crm.errors.save"), "error");
        return;
      }
      setPreview(await res.json());
    } finally {
      setPreviewing(false);
    }
  };

  const saveSegment = async () => {
    if (!name.trim()) {
      toast(t("crm.fields.name"), "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/segments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          entityType: "PERSON",
          rules: draftToRules(draft),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.segments.created"), "success");
      setName("");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const exportCsv = async () => {
    const res = await fetch("/api/admin/crm/segments/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rules: draftToRules(draft),
        export: "csv",
        marketingOnly: true,
      }),
    });
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "crm-segment.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const remove = async (id: string) => {
    if (!confirm(t("crm.segments.deleteConfirm"))) return;
    const res = await fetch(`/api/admin/crm/segments/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast(t("crm.errors.delete"), "error");
      return;
    }
    await load();
  };

  const field = (
    label: string,
    children: React.ReactNode
  ) => (
    <label className="block text-xs">
      <span className="mb-1 block text-brand-champagne">{label}</span>
      {children}
    </label>
  );

  return (
    <CrmShell
      title={t("crm.apps.segments")}
      subtitle={t("crm.appHints.segments")}
    >
      <CrmCard className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {field(
            t("crm.fields.city"),
            <Input
              value={draft.city}
              onChange={(e) => setDraft((d) => ({ ...d, city: e.target.value }))}
            />
          )}
          {field(
            t("crm.people.district"),
            <Input
              value={draft.district}
              onChange={(e) =>
                setDraft((d) => ({ ...d, district: e.target.value }))
              }
            />
          )}
          {field(
            t("crm.people.clientType"),
            <select
              className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
              value={draft.clientType}
              onChange={(e) =>
                setDraft((d) => ({ ...d, clientType: e.target.value }))
              }
            >
              <option value="">—</option>
              {CRM_CLIENT_TYPES.map((c) => (
                <option key={c} value={c}>
                  {t(`crm.clientTypes.${c}` as any)}
                </option>
              ))}
            </select>
          )}
          {field(
            t("crm.people.commercialStatus"),
            <select
              className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
              value={draft.commercialStatus}
              onChange={(e) =>
                setDraft((d) => ({ ...d, commercialStatus: e.target.value }))
              }
            >
              <option value="">—</option>
              {CRM_COMMERCIAL_STATUSES.map((c) => (
                <option key={c} value={c}>
                  {t(`crm.commercialStatuses.${c}` as any)}
                </option>
              ))}
            </select>
          )}
          {field(
            t("crm.people.leadStage"),
            <select
              className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
              value={draft.leadStage}
              onChange={(e) =>
                setDraft((d) => ({ ...d, leadStage: e.target.value }))
              }
            >
              <option value="">—</option>
              {CRM_LEAD_STAGES.map((c) => (
                <option key={c} value={c}>
                  {t(`crm.leadStages.${c}` as any)}
                </option>
              ))}
            </select>
          )}
          {field(
            "Tag",
            <select
              className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
              value={draft.tagId}
              onChange={(e) => setDraft((d) => ({ ...d, tagId: e.target.value }))}
            >
              <option value="">—</option>
              {tags.map((tag) => (
                <option key={tag.id} value={tag.id}>
                  {tag.name}
                </option>
              ))}
            </select>
          )}
          {field(
            t("crm.segments.isLead"),
            <select
              className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
              value={draft.isLead}
              onChange={(e) => setDraft((d) => ({ ...d, isLead: e.target.value }))}
            >
              <option value="">—</option>
              <option value="true">{t("common.yes")}</option>
              <option value="false">{t("common.no")}</option>
            </select>
          )}
          {field(
            t("crm.segments.marketingConsent"),
            <select
              className="h-10 w-full rounded-md border border-brand-champagne/25 bg-white px-3 dark:bg-[#211f1c]"
              value={draft.marketingConsent}
              onChange={(e) =>
                setDraft((d) => ({ ...d, marketingConsent: e.target.value }))
              }
            >
              <option value="">—</option>
              <option value="true">{t("common.yes")}</option>
            </select>
          )}
          {field(
            t("crm.segments.daysWithoutPurchase"),
            <Input
              type="number"
              value={draft.daysWithoutPurchase}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  daysWithoutPurchase: e.target.value,
                }))
              }
              placeholder="90"
            />
          )}
          {field(
            t("crm.segments.boughtCategory"),
            <Input
              value={draft.boughtCategorySlug}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  boughtCategorySlug: e.target.value,
                }))
              }
              placeholder="bio-gel"
            />
          )}
          {field(
            t("crm.segments.neverBoughtCategory"),
            <Input
              value={draft.neverBoughtCategorySlug}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  neverBoughtCategorySlug: e.target.value,
                }))
              }
              placeholder="verniz-gel"
            />
          )}
          {field(
            t("crm.segments.minOrders"),
            <Input
              type="number"
              value={draft.minOrders}
              onChange={(e) =>
                setDraft((d) => ({ ...d, minOrders: e.target.value }))
              }
              placeholder="2"
            />
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => void runPreview()}
            disabled={previewing}
            className="bg-pink-900 text-white"
          >
            {previewing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Filter className="mr-1 h-3.5 w-3.5" />
            )}
            {t("crm.segments.preview")}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => void exportCsv()}>
            <Download className="mr-1 h-3.5 w-3.5" />
            CSV
          </Button>
        </div>

        {preview && (
          <div className="rounded border border-brand-champagne/20 p-3 text-sm dark:border-white/10">
            <p>
              {t("crm.segments.previewCount", {
                total: String(preview.total),
                marketing: String(preview.marketingEligible),
              })}
            </p>
            <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto text-xs text-brand-champagne">
              {preview.people.map((p) => (
                <li key={p.id}>
                  {p.fullName} · {p.email || "—"} · {p.city || "—"}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className="flex-1 text-xs">
            <span className="mb-1 block text-brand-champagne">
              {t("crm.segments.saveAs")}
            </span>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button
            type="button"
            size="sm"
            onClick={() => void saveSegment()}
            disabled={saving}
            className="gap-1.5 bg-pink-900 text-white"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {t("crm.segments.new")}
          </Button>
        </div>
      </CrmCard>

      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : segments.length === 0 ? (
          <CrmEmpty icon={Filter} title={t("crm.segments.empty")} hint={t("crm.segments.emptyHint")} />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {segments.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium">{s.name}</p>
                  <div className="mt-1 flex gap-1.5">
                    <CrmBadge>PERSON</CrmBadge>
                    <span className="text-[10px] text-brand-champagne">
                      {Array.isArray(s.rules) ? s.rules.length : 0}{" "}
                      {t("crm.segments.rules")}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void remove(s.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CrmCard>
    </CrmShell>
  );
}
