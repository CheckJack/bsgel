"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmCard } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

export default function CrmSettingsPage() {
  const { t, language } = useLanguage();
  const [settings, setSettings] = useState<any>(null);
  const [fields, setFields] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fieldForm, setFieldForm] = useState({
    label: "",
    fieldType: "TEXT",
    key: "",
  });
  const [rulesText, setRulesText] = useState("{}");

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, fRes] = await Promise.all([
        fetch("/api/admin/crm/automations"),
        fetch("/api/admin/crm/custom-fields"),
      ]);
      if (sRes.ok) {
        const data = await sRes.json();
        setSettings(data.settings);
        setRulesText(
          JSON.stringify(data.settings?.categoryTagRules || {}, null, 2)
        );
      }
      if (fRes.ok) {
        const data = await fRes.json();
        setFields(data.fields || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const saveSettings = async () => {
    let categoryTagRules = {};
    try {
      categoryTagRules = JSON.parse(rulesText || "{}");
    } catch {
      toast(t("crm.settings.invalidJson"), "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/admin/crm/automations", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vipMinOrders: settings.vipMinOrders,
          vipMinTotalSpent: settings.vipMinTotalSpent,
          inactiveAfterDays: settings.inactiveAfterDays,
          recoveryFollowUpDays: settings.recoveryFollowUpDays,
          categoryTagRules,
        }),
      });
      if (!res.ok) {
        toast(t("crm.errors.save"), "error");
        return;
      }
      toast(t("crm.saved"), "success");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const runRecovery = async () => {
    const res = await fetch("/api/admin/crm/automations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "recoverySweep" }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(t("crm.errors.save"), "error");
      return;
    }
    toast(
      t("crm.settings.recoveryDone", {
        created: String(data.result?.created ?? 0),
      }),
      "success"
    );
  };

  const createField = async () => {
    if (!fieldForm.label.trim()) return;
    const res = await fetch("/api/admin/crm/custom-fields", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fieldForm),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast(data.error || t("crm.errors.save"), "error");
      return;
    }
    setFieldForm({ label: "", fieldType: "TEXT", key: "" });
    toast(t("crm.settings.fieldCreated"), "success");
    await load();
  };

  const deleteField = async (id: string) => {
    if (!confirm(t("crm.settings.deleteFieldConfirm"))) return;
    const res = await fetch(`/api/admin/crm/custom-fields/${id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast(t("crm.errors.delete"), "error");
      return;
    }
    await load();
  };

  if (loading || !settings) {
    return (
      <CrmShell title={t("crm.apps.settings")}>
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
        </div>
      </CrmShell>
    );
  }

  return (
    <CrmShell
      title={t("crm.apps.settings")}
      subtitle={t("crm.appHints.settings")}
    >
      <CrmCard className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">{t("crm.settings.automations")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs">
            <span className="mb-1 block text-brand-champagne">
              {t("crm.settings.vipMinOrders")}
            </span>
            <Input
              type="number"
              value={settings.vipMinOrders}
              onChange={(e) =>
                setSettings((s: any) => ({
                  ...s,
                  vipMinOrders: Number(e.target.value),
                }))
              }
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-brand-champagne">
              {t("crm.settings.vipMinTotalSpent")}
            </span>
            <Input
              type="number"
              value={Number(settings.vipMinTotalSpent)}
              onChange={(e) =>
                setSettings((s: any) => ({
                  ...s,
                  vipMinTotalSpent: Number(e.target.value),
                }))
              }
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-brand-champagne">
              {t("crm.settings.inactiveAfterDays")}
            </span>
            <Input
              type="number"
              value={settings.inactiveAfterDays}
              onChange={(e) =>
                setSettings((s: any) => ({
                  ...s,
                  inactiveAfterDays: Number(e.target.value),
                }))
              }
            />
          </label>
          <label className="text-xs">
            <span className="mb-1 block text-brand-champagne">
              {t("crm.settings.recoveryFollowUpDays")}
            </span>
            <Input
              type="number"
              value={settings.recoveryFollowUpDays}
              onChange={(e) =>
                setSettings((s: any) => ({
                  ...s,
                  recoveryFollowUpDays: Number(e.target.value),
                }))
              }
            />
          </label>
        </div>
        <label className="block text-xs">
          <span className="mb-1 block text-brand-champagne">
            {t("crm.settings.categoryTagRules")}
          </span>
          <textarea
            className="min-h-[100px] w-full rounded-md border border-brand-champagne/25 bg-white p-2 font-mono text-xs dark:bg-[#211f1c]"
            value={rulesText}
            onChange={(e) => setRulesText(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => void saveSettings()}
            disabled={saving}
            className="bg-pink-900 text-white"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : language === "pt" ? (
              "Guardar"
            ) : (
              "Save"
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void runRecovery()}
          >
            {t("crm.settings.runRecovery")}
          </Button>
        </div>
      </CrmCard>

      <CrmCard className="space-y-3 p-4">
        <h2 className="text-sm font-semibold">
          {t("crm.settings.customFields")}
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder={t("crm.fields.name")}
            value={fieldForm.label}
            onChange={(e) =>
              setFieldForm((f) => ({ ...f, label: e.target.value }))
            }
          />
          <select
            className="h-10 rounded-md border border-brand-champagne/25 bg-white px-3 text-sm dark:bg-[#211f1c]"
            value={fieldForm.fieldType}
            onChange={(e) =>
              setFieldForm((f) => ({ ...f, fieldType: e.target.value }))
            }
          >
            {["TEXT", "NUMBER", "DATE", "BOOLEAN", "SELECT"].map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            onClick={() => void createField()}
            className="gap-1 bg-pink-900 text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("crm.settings.addField")}
          </Button>
        </div>
        <ul className="divide-y divide-brand-champagne/10 dark:divide-white/5">
          {fields.map((f) => (
            <li
              key={f.id}
              className="flex items-center justify-between py-2 text-sm"
            >
              <div>
                <p className="font-medium">{f.label}</p>
                <p className="text-[11px] text-brand-champagne">
                  {f.key} · {f.fieldType}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void deleteField(f.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      </CrmCard>
    </CrmShell>
  );
}
