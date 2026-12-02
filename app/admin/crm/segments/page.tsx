"use client";

import { useEffect, useState } from "react";
import { Filter, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmBadge, CrmCard, CrmEmpty } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { CRM_SEGMENT_ENTITIES } from "@/lib/crm/constants";
import { toast } from "@/components/ui/toast";

export default function CrmSegmentsPage() {
  const { t, language } = useLanguage();
  const [segments, setSegments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    entityType: "COMPANY",
    city: "",
  });
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/crm/segments");
      if (res.ok) {
        const data = await res.json();
        setSegments(data.segments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const create = async () => {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    try {
      const rules = form.city.trim()
        ? [{ field: "city", op: "contains", value: form.city.trim() }]
        : [];
      const res = await fetch("/api/admin/crm/segments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          entityType: form.entityType,
          rules,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.segments.created"), "success");
      setShowCreate(false);
      setForm({ name: "", description: "", entityType: "COMPANY", city: "" });
      await load();
    } finally {
      setSaving(false);
    }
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

  return (
    <CrmShell
      title={t("crm.apps.segments")}
      subtitle={t("crm.appHints.segments")}
      actions={
        <Button
          onClick={() => setShowCreate(true)}
          className="gap-1.5 bg-pink-900 text-white hover:bg-pink-950"
        >
          <Plus className="h-4 w-4" />
          {t("crm.segments.new")}
        </Button>
      }
    >
      <CrmCard>
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
          </div>
        ) : segments.length === 0 ? (
          <CrmEmpty
            icon={Filter}
            title={t("crm.segments.empty")}
            hint={t("crm.segments.emptyHint")}
          />
        ) : (
          <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
            {segments.map((s) => (
              <li
                key={s.id}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                      {s.name}
                    </p>
                    <CrmBadge>
                      {t(`crm.segmentEntities.${s.entityType}` as any)}
                    </CrmBadge>
                  </div>
                  {s.description && (
                    <p className="mt-1 text-xs text-brand-champagne">{s.description}</p>
                  )}
                  <p className="mt-1 text-[11px] text-brand-champagne">
                    {Array.isArray(s.rules) ? s.rules.length : 0}{" "}
                    {t("crm.segments.rules")} ·{" "}
                    {new Date(s.updatedAt).toLocaleString(locale)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void remove(s.id)}
                  className="rounded p-1.5 text-brand-champagne hover:text-red-700"
                  aria-label={t("common.delete")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </CrmCard>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-md border border-brand-champagne/25 bg-white p-5 shadow-xl dark:border-white/10 dark:bg-[#211f1c]">
            <h2 className="text-base font-semibold">{t("crm.segments.new")}</h2>
            <div className="mt-4 space-y-3">
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder={t("crm.fields.name")}
              />
              <Input
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder={t("crm.fields.description")}
              />
              <select
                value={form.entityType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, entityType: e.target.value }))
                }
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-[#211f1c]"
              >
                {CRM_SEGMENT_ENTITIES.map((e) => (
                  <option key={e} value={e}>
                    {t(`crm.segmentEntities.${e}` as any)}
                  </option>
                ))}
              </select>
              <Input
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                placeholder={t("crm.segments.cityRule")}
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
