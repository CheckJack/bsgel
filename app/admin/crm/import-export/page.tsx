"use client";

import { useState } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CrmShell } from "@/components/admin/crm/crm-shell";
import { CrmCard } from "@/components/admin/crm/crm-primitives";
import { useLanguage } from "@/contexts/language-context";
import { toast } from "@/components/ui/toast";

const ENTITIES = ["companies", "contacts", "leads", "deals"] as const;

export default function CrmImportExportPage() {
  const { t } = useLanguage();
  const [importing, setImporting] = useState(false);

  const exportEntity = (entity: string) => {
    window.open(`/api/admin/crm/export?entity=${entity}`, "_blank");
  };

  const importCompanies = async (file: File) => {
    setImporting(true);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        toast(t("crm.import.emptyFile"), "error");
        return;
      }
      const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
      const nameIdx = headers.findIndex((h) => h.toLowerCase() === "name");
      if (nameIdx < 0) {
        toast(t("crm.import.needName"), "error");
        return;
      }
      const typeIdx = headers.findIndex((h) => h.toLowerCase() === "type");
      const emailIdx = headers.findIndex((h) => h.toLowerCase() === "email");
      const phoneIdx = headers.findIndex((h) => h.toLowerCase() === "phone");
      const cityIdx = headers.findIndex((h) => h.toLowerCase() === "city");

      let ok = 0;
      let fail = 0;
      for (const line of lines.slice(1)) {
        const cols = line.match(/("([^"]|"")*"|[^,]*)/g) || [];
        const clean = cols.map((c) => c.replace(/^"|"$/g, "").replace(/""/g, '"').trim());
        const name = clean[nameIdx];
        if (!name) continue;
        const res = await fetch("/api/admin/crm/companies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            type: typeIdx >= 0 ? clean[typeIdx] || "OTHER" : "OTHER",
            email: emailIdx >= 0 ? clean[emailIdx] : "",
            phone: phoneIdx >= 0 ? clean[phoneIdx] : "",
            city: cityIdx >= 0 ? clean[cityIdx] : "",
          }),
        });
        if (res.ok) ok += 1;
        else fail += 1;
      }
      toast(
        t("crm.import.result", { ok: String(ok), fail: String(fail) }),
        fail ? "error" : "success"
      );
    } catch {
      toast(t("crm.import.failed"), "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <CrmShell
      title={t("crm.apps.importExport")}
      subtitle={t("crm.appHints.importExport")}
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <CrmCard className="p-5">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-pink-900" />
            <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
              {t("crm.export.title")}
            </h2>
          </div>
          <p className="mt-2 text-xs text-brand-champagne">{t("crm.export.hint")}</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {ENTITIES.map((entity) => (
              <Button
                key={entity}
                variant="outline"
                onClick={() => exportEntity(entity)}
                className="justify-start"
              >
                {t(`crm.export.${entity}` as any)}
              </Button>
            ))}
          </div>
        </CrmCard>

        <CrmCard className="p-5">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-pink-900" />
            <h2 className="text-sm font-semibold text-[#211f1c] dark:text-white">
              {t("crm.import.title")}
            </h2>
          </div>
          <p className="mt-2 text-xs text-brand-champagne">{t("crm.import.hint")}</p>
          <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-brand-champagne/30 bg-[#f7f5f2]/60 px-4 py-10 text-center dark:border-white/15 dark:bg-white/5">
            {importing ? (
              <Loader2 className="h-6 w-6 animate-spin text-brand-champagne" />
            ) : (
              <>
                <Upload className="h-6 w-6 text-brand-champagne" />
                <span className="mt-2 text-sm text-[#211f1c] dark:text-white">
                  {t("crm.import.pickFile")}
                </span>
                <span className="mt-1 text-[11px] text-brand-champagne">
                  name, type, email, phone, city
                </span>
              </>
            )}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              disabled={importing}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importCompanies(file);
                e.target.value = "";
              }}
            />
          </label>
        </CrmCard>
      </div>
    </CrmShell>
  );
}
