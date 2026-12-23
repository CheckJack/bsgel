"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";

type Enrollment = {
  id: string;
  name: string;
  phone: string;
  email: string;
  profession: string;
  status: string;
  notes: string | null;
  createdAt: string;
};

const STATUSES = ["all", "NEW", "CONTACTED", "CREDENTIALS_SENT", "ARCHIVED"] as const;

export default function AdminPortalFormacaoPage() {
  const { t, language } = useLanguage();
  const [rows, setRows] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [total, setTotal] = useState(0);
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100", status });
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/admin/bio-experience?${params}`);
      if (!res.ok) {
        toast(t("admin.portalFormacao.fetchFailed"), "error");
        setRows([]);
        return;
      }
      const data = await res.json();
      setRows(data.enrollments || []);
      setTotal(data.total || 0);
    } catch {
      toast(t("common.errorOccurred"), "error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [q, status, t]);

  useEffect(() => {
    void load();
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateStatus = async (id: string, next: string) => {
    try {
      const res = await fetch("/api/admin/bio-experience", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: next }),
      });
      if (!res.ok) {
        toast(t("admin.portalFormacao.updateFailed"), "error");
        return;
      }
      const updated = await res.json();
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
      toast(t("admin.portalFormacao.updated"), "success");
    } catch {
      toast(t("common.errorOccurred"), "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#211f1c] dark:text-white">
          {t("admin.portalFormacao.title")}
        </h1>
        <p className="mt-1 text-sm text-brand-champagne">
          {t("admin.portalFormacao.subtitle")} · {total}
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void load();
            }}
            placeholder={t("admin.portalFormacao.search")}
            className="pl-9"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`admin.portalFormacao.status.${s}` as "admin.portalFormacao.status.all")}
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" onClick={() => void load()}>
          {t("common.search")}
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
        </div>
      ) : rows.length === 0 ? (
        <p className="py-16 text-center text-sm text-brand-champagne">
          {t("admin.portalFormacao.empty")}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-brand-champagne/20">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-brand-champagne/5 text-[11px] uppercase tracking-wide text-brand-champagne">
              <tr>
                <th className="px-4 py-3 font-medium">{t("admin.portalFormacao.colName")}</th>
                <th className="px-4 py-3 font-medium">{t("admin.portalFormacao.colContact")}</th>
                <th className="px-4 py-3 font-medium">{t("admin.portalFormacao.colProfession")}</th>
                <th className="px-4 py-3 font-medium">{t("admin.portalFormacao.colDate")}</th>
                <th className="px-4 py-3 font-medium">{t("admin.portalFormacao.colStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-t border-brand-champagne/15 text-[#211f1c] dark:text-white"
                >
                  <td className="px-4 py-3 font-medium">{row.name}</td>
                  <td className="px-4 py-3">
                    <a href={`mailto:${row.email}`} className="text-pink-900 hover:underline">
                      {row.email}
                    </a>
                    <div className="text-xs text-brand-champagne">{row.phone}</div>
                  </td>
                  <td className="px-4 py-3">{row.profession}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-brand-champagne">
                    {new Date(row.createdAt).toLocaleString(locale)}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={row.status}
                      onChange={(e) => void updateStatus(row.id, e.target.value)}
                      className={cn(
                        "h-9 rounded-md border border-input bg-background px-2 text-xs",
                        row.status === "NEW" && "border-amber-300"
                      )}
                    >
                      {STATUSES.filter((s) => s !== "all").map((s) => (
                        <option key={s} value={s}>
                          {t(`admin.portalFormacao.status.${s}` as "admin.portalFormacao.status.NEW")}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
