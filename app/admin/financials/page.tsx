"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CircleDollarSign,
  GraduationCap,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KPICard } from "@/components/admin/kpi-card";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";
import { EXPENSE_CATEGORIES, GOAL_METRICS } from "@/lib/financials";

type PageTab = "overview" | "analysis" | "expenses" | "goals";

type OverviewData = {
  period: { start: string; end: string; label: string };
  kpis: {
    netSales: number;
    productSales: number;
    trainingSales: number;
    paymentsReceived: number;
    outstanding: number;
    saleOrderCount: number;
    paidOrderCount: number;
    outstandingOrderCount: number;
    expenses: number;
    cogs: number;
    grossProfit: number;
    grossMargin: number | null;
    cogsCoverage: number;
    cogsMissingLines: number;
    productsMissingCost: number;
    estimatedResult: number;
    grossProfitPartial: boolean;
    collectionRate: number;
    trends: Record<string, number>;
  };
  composition: Array<{ key: string; label: string; value: number }>;
  expensesByCategory: Record<string, number>;
  timeSeries: Array<{
    date: string;
    sales: number;
    payments: number;
    expenses: number;
  }>;
};

type AnalysisRow = {
  key: string;
  label: string;
  revenue: number;
  count: number;
  kind?: string;
  email?: string | null;
};

type Expense = {
  id: string;
  category: string;
  amount: string | number;
  description: string | null;
  vendor: string | null;
  notes: string | null;
  incurredAt: string;
};

type Goal = {
  id: string;
  metric: string;
  label: string | null;
  target: number;
  year: number;
  month: number;
  current: number;
  previous: number;
  pct: number | null;
  vsPreviousPct: number | null;
};

type Alert = {
  id: string;
  severity: "info" | "warning" | "critical";
  type: string;
  title: string;
  detail: string;
};

const TABS: PageTab[] = ["overview", "analysis", "expenses", "goals"];

const PIE_COLORS = ["#6B1839", "#857D71", "#211f1c", "#C4A484", "#EED9DE", "#9A8F82", "#4A3F38"];

const selectClass =
  "rounded-md border border-brand-champagne/25 bg-white px-2.5 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white";

const inputClass =
  "w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white";

const cardClass =
  "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]";

function formatEuro(n: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(n);
}

function toDateInput(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function shortDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  });
}

function downsample(values: number[], maxPoints = 24) {
  if (values.length <= maxPoints) return values;
  const step = values.length / maxPoints;
  const out: number[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const start = Math.floor(i * step);
    const end = Math.floor((i + 1) * step);
    const slice = values.slice(start, Math.max(end, start + 1));
    out.push(slice.reduce((a, b) => a + b, 0) / slice.length);
  }
  return out;
}

function FinancialsLoadingFallback() {
  return (
    <div className="flex items-center justify-center py-24 text-brand-champagne">
      <Loader2 className="h-7 w-7 animate-spin" />
    </div>
  );
}

export default function AdminFinancialsPage() {
  return (
    <Suspense fallback={<FinancialsLoadingFallback />}>
      <AdminFinancialsPageContent />
    </Suspense>
  );
}

function AdminFinancialsPageContent() {
  const { t, language } = useLanguage();
  const locale = language === "pt" ? "pt-PT" : "en-GB";
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get("tab");
  const tab: PageTab = TABS.includes(tabParam as PageTab)
    ? (tabParam as PageTab)
    : "overview";

  const setTab = (next: PageTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "overview") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const [period, setPeriod] = useState(
    () => searchParams.get("period") || "mtd"
  );
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [groupBy, setGroupBy] = useState("type");
  const [analysisRows, setAnalysisRows] = useState<AnalysisRow[]>([]);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expensesLoading, setExpensesLoading] = useState(false);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [goalsLoading, setGoalsLoading] = useState(false);
  const [goalYear, setGoalYear] = useState(new Date().getFullYear());
  const [goalMonth, setGoalMonth] = useState(new Date().getMonth() + 1);
  const [savingExpense, setSavingExpense] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const [expenseForm, setExpenseForm] = useState({
    category: "OTHER",
    amount: "",
    description: "",
    vendor: "",
    incurredAt: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const [goalForm, setGoalForm] = useState({
    metric: "NET_SALES",
    target: "",
    label: "",
  });

  type CustomerProfile = {
    id: string;
    name: string | null;
    email: string;
    phone: string | null;
    role: string;
    isActive: boolean;
    createdAt: string;
    totalSpent: number;
    orderCount: number;
    certification?: { id: string; name: string } | null;
  };

  const [selectedCustomerRow, setSelectedCustomerRow] =
    useState<AnalysisRow | null>(null);
  const [customerProfile, setCustomerProfile] =
    useState<CustomerProfile | null>(null);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const chartColors = useMemo(
    () => ({
      grid: isDark ? "rgba(255,255,255,0.08)" : "#e8e4df",
      axis: isDark ? "rgba(255,255,255,0.35)" : "#857D71",
      axisLine: isDark ? "rgba(255,255,255,0.12)" : "#ddd6ce",
      sales: isDark ? "#EED9DE" : "#6B1839",
      payments: isDark ? "#857D71" : "#211f1c",
      expenses: isDark ? "#C4A484" : "#857D71",
      tooltipBg: isDark ? "#211f1c" : "#fff",
      tooltipBorder: isDark ? "rgba(255,255,255,0.12)" : "#e8e4df",
    }),
    [isDark]
  );

  const tooltipStyle = {
    background: chartColors.tooltipBg,
    border: `1px solid ${chartColors.tooltipBorder}`,
    borderRadius: 8,
    fontSize: 12,
  };

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/financials/overview?period=${period}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.financials.loadFailed"), "error");
        return;
      }
      setOverview(data);
    } catch {
      toast(t("admin.financials.loadFailed"), "error");
    } finally {
      setLoading(false);
    }
  }, [period, t]);

  const loadAnalysis = useCallback(async () => {
    setAnalysisLoading(true);
    try {
      const res = await fetch(
        `/api/admin/financials/analysis?period=${period}&groupBy=${groupBy}`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.financials.loadFailed"), "error");
        return;
      }
      setAnalysisRows(data.rows || []);
      if (groupBy !== "customer") {
        setSelectedCustomerRow(null);
        setCustomerProfile(null);
      }
    } catch {
      toast(t("admin.financials.loadFailed"), "error");
    } finally {
      setAnalysisLoading(false);
    }
  }, [period, groupBy, t]);

  const openCustomerPanel = useCallback(
    async (row: AnalysisRow) => {
      if (groupBy !== "customer") return;
      setSelectedCustomerRow(row);
      setCustomerLoading(true);
      setCustomerProfile(null);
      try {
        const res = await fetch(`/api/users/${row.key}`);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast(data.error || t("admin.financials.loadFailed"), "error");
          return;
        }
        setCustomerProfile(data);
      } catch {
        toast(t("admin.financials.loadFailed"), "error");
      } finally {
        setCustomerLoading(false);
      }
    },
    [groupBy, t]
  );

  const closeCustomerPanel = useCallback(() => {
    setSelectedCustomerRow(null);
    setCustomerProfile(null);
  }, []);

  const loadExpenses = useCallback(async () => {
    setExpensesLoading(true);
    try {
      const res = await fetch(`/api/admin/financials/expenses?period=${period}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.financials.loadFailed"), "error");
        return;
      }
      setExpenses(data.expenses || []);
    } catch {
      toast(t("admin.financials.loadFailed"), "error");
    } finally {
      setExpensesLoading(false);
    }
  }, [period, t]);

  const loadGoals = useCallback(async () => {
    setGoalsLoading(true);
    try {
      const [gRes, aRes] = await Promise.all([
        fetch(`/api/admin/financials/goals?year=${goalYear}&month=${goalMonth}`),
        fetch(`/api/admin/financials/alerts`),
      ]);
      const gData = await gRes.json().catch(() => ({}));
      const aData = await aRes.json().catch(() => ({}));
      if (!gRes.ok) {
        toast(gData.error || t("admin.financials.loadFailed"), "error");
      } else {
        setGoals(gData.goals || []);
      }
      if (aRes.ok) setAlerts(aData.alerts || []);
    } catch {
      toast(t("admin.financials.loadFailed"), "error");
    } finally {
      setGoalsLoading(false);
    }
  }, [goalYear, goalMonth, t]);

  useEffect(() => {
    if (tab === "overview") void loadOverview();
  }, [tab, loadOverview]);

  useEffect(() => {
    if (tab === "analysis") void loadAnalysis();
  }, [tab, loadAnalysis]);

  useEffect(() => {
    if (tab === "expenses") void loadExpenses();
  }, [tab, loadExpenses]);

  useEffect(() => {
    if (tab === "goals") void loadGoals();
  }, [tab, loadGoals]);

  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (period === "mtd") params.delete("period");
    else params.set("period", period);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const tabLabels: Record<PageTab, string> = {
    overview: t("admin.financials.tabOverview"),
    analysis: t("admin.financials.tabAnalysis"),
    expenses: t("admin.financials.tabExpenses"),
    goals: t("admin.financials.tabGoals"),
  };

  const periodOptions = [
    { value: "7", label: t("admin.financials.period7") },
    { value: "30", label: t("admin.financials.period30") },
    { value: "90", label: t("admin.financials.period90") },
    { value: "mtd", label: t("admin.financials.periodMtd") },
    { value: "last_month", label: t("admin.financials.periodLastMonth") },
    { value: "ytd", label: t("admin.financials.periodYtd") },
  ];

  const groupOptions = [
    { value: "type", label: t("admin.financials.groupType") },
    { value: "product", label: t("admin.financials.groupProduct") },
    { value: "category", label: t("admin.financials.groupCategory") },
    { value: "customer", label: t("admin.financials.groupCustomer") },
    { value: "channel", label: t("admin.financials.groupChannel") },
  ];

  function categoryLabel(cat: string) {
    return t(`admin.financials.cat.${cat}` as any) || cat;
  }

  function metricLabel(metric: string) {
    return t(`admin.financials.metric.${metric}` as any) || metric;
  }

  async function createExpense() {
    const amount = parseFloat(expenseForm.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      toast(t("admin.financials.invalidAmount"), "error");
      return;
    }
    setSavingExpense(true);
    try {
      const res = await fetch("/api/admin/financials/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...expenseForm, amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.financials.saveFailed"), "error");
        return;
      }
      toast(t("admin.financials.expenseSaved"), "success");
      setExpenseForm((f) => ({
        ...f,
        amount: "",
        description: "",
        vendor: "",
        notes: "",
      }));
      void loadExpenses();
    } catch {
      toast(t("admin.financials.saveFailed"), "error");
    } finally {
      setSavingExpense(false);
    }
  }

  async function deleteExpense(id: string) {
    if (!confirm(t("admin.financials.deleteExpenseConfirm"))) return;
    try {
      const res = await fetch(`/api/admin/financials/expenses/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast(data.error || t("admin.financials.saveFailed"), "error");
        return;
      }
      toast(t("admin.financials.expenseDeleted"), "success");
      void loadExpenses();
    } catch {
      toast(t("admin.financials.saveFailed"), "error");
    }
  }

  async function importCsv(file: File) {
    setImporting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/financials/expenses/import", {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.financials.importFailed"), "error");
        return;
      }
      toast(
        t("admin.financials.importOk", { count: String(data.imported || 0) }),
        "success"
      );
      void loadExpenses();
    } catch {
      toast(t("admin.financials.importFailed"), "error");
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function saveGoal() {
    const target = parseFloat(goalForm.target);
    if (!Number.isFinite(target) || target < 0) {
      toast(t("admin.financials.invalidAmount"), "error");
      return;
    }
    setSavingGoal(true);
    try {
      const res = await fetch("/api/admin/financials/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metric: goalForm.metric,
          target,
          label: goalForm.label || null,
          year: goalYear,
          month: goalMonth,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || t("admin.financials.saveFailed"), "error");
        return;
      }
      toast(t("admin.financials.goalSaved"), "success");
      setGoalForm((f) => ({ ...f, target: "", label: "" }));
      void loadGoals();
    } catch {
      toast(t("admin.financials.saveFailed"), "error");
    } finally {
      setSavingGoal(false);
    }
  }

  async function deleteGoal(id: string) {
    if (!confirm(t("admin.financials.deleteGoalConfirm"))) return;
    try {
      const res = await fetch(`/api/admin/financials/goals/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast(data.error || t("admin.financials.saveFailed"), "error");
        return;
      }
      toast(t("admin.financials.goalDeleted"), "success");
      void loadGoals();
    } catch {
      toast(t("admin.financials.saveFailed"), "error");
    }
  }

  const kpis = overview?.kpis;
  const salesSpark = downsample(
    overview?.timeSeries.map((d) => d.sales) || [0, 0]
  );
  const paySpark = downsample(
    overview?.timeSeries.map((d) => d.payments) || [0, 0]
  );
  const profitSpark = downsample(
    overview?.timeSeries.map((d) => Math.max(0, d.sales - d.expenses)) || [0, 0]
  );
  const expenseSpark = downsample(
    overview?.timeSeries.map((d) => d.expenses) || [0, 0]
  );

  const chartData =
    overview?.timeSeries.map((row) => ({
      ...row,
      label: shortDate(row.date, locale),
    })) || [];

  const compositionData = (overview?.composition || []).filter((c) => c.value > 0);
  const expensePie = Object.entries(overview?.expensesByCategory || {})
    .map(([key, value]) => ({
      key,
      name: categoryLabel(key),
      value,
    }))
    .sort((a, b) => b.value - a.value);

  const analysisTotal = analysisRows.reduce((s, r) => s + r.revenue, 0);
  const analysisChartRows = analysisRows.slice(0, 8).map((r) => ({
    ...r,
    shortLabel:
      r.label.length > 18 ? `${r.label.slice(0, 16)}…` : r.label,
    share: analysisTotal > 0 ? Math.round((r.revenue / analysisTotal) * 100) : 0,
  }));

  const cashMax = Math.max(
    kpis?.netSales || 0,
    kpis?.paymentsReceived || 0,
    kpis?.outstanding || 0,
    1
  );

  const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount), 0);

  const periodCompact: Record<string, string> = {
    "7": t("admin.financials.period7Short"),
    "30": t("admin.financials.period30Short"),
    "90": t("admin.financials.period90Short"),
    mtd: t("admin.financials.periodMtdShort"),
    last_month: t("admin.financials.periodLastMonthShort"),
    ytd: t("admin.financials.periodYtdShort"),
  };

  return (
    <div className="space-y-5 pb-10 sm:space-y-6">
      <div className="border-b border-brand-champagne/15 pb-4 dark:border-white/10">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.financials.title")}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.financials.subtitle")}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-end gap-2">
          {tab === "goals" ? (
            <button
              type="button"
              onClick={() => void loadGoals()}
              title={t("admin.financials.refresh")}
              className="inline-flex items-center gap-1.5 rounded-md border border-brand-champagne/20 bg-white px-2 py-1 text-[11px] font-medium text-brand-champagne transition-colors hover:text-[#211f1c] dark:border-white/10 dark:bg-[#211f1c] dark:text-white/45 dark:hover:text-white"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", goalsLoading && "animate-spin")}
              />
              {t("admin.financials.refresh")}
            </button>
          ) : (
            <div className="inline-flex items-center gap-0.5 rounded-md border border-brand-champagne/20 bg-white p-0.5 dark:border-white/10 dark:bg-[#211f1c]">
              {periodOptions.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  title={o.label}
                  onClick={() => setPeriod(o.value)}
                  className={cn(
                    "rounded px-2 py-1 text-[11px] font-medium leading-none transition-colors",
                    period === o.value
                      ? "bg-pink-900 text-white dark:bg-brand-sweet-bianca dark:text-pink-900"
                      : "text-brand-champagne hover:text-[#211f1c] dark:text-white/45 dark:hover:text-white"
                  )}
                >
                  {periodCompact[o.value] || o.label}
                </button>
              ))}
              <span
                className="mx-0.5 h-4 w-px shrink-0 bg-brand-champagne/20 dark:bg-white/10"
                aria-hidden
              />
              <button
                type="button"
                onClick={() => {
                  if (tab === "overview") void loadOverview();
                  if (tab === "analysis") void loadAnalysis();
                  if (tab === "expenses") void loadExpenses();
                }}
                title={t("admin.financials.refresh")}
                className="rounded p-1.5 text-brand-champagne transition-colors hover:bg-brand-champagne/10 hover:text-[#211f1c] dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    (loading ||
                      analysisLoading ||
                      expensesLoading ||
                      goalsLoading) &&
                      "animate-spin"
                  )}
                />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <div
          role="tablist"
          className="inline-flex min-w-full gap-1 border-b border-brand-champagne/15 dark:border-white/10 sm:min-w-0"
        >
          {TABS.map((id) => {
            const selected = tab === id;
            const badge = id === "goals" ? alerts.length : 0;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(id)}
                className={cn(
                  "relative shrink-0 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4",
                  selected
                    ? "text-pink-900 dark:text-brand-sweet-bianca"
                    : "text-brand-champagne hover:text-[#211f1c] dark:text-white/45 dark:hover:text-white"
                )}
              >
                <span className="inline-flex items-center gap-2">
                  {tabLabels[id]}
                  {badge && badge > 0 ? (
                    <span className="rounded-full bg-pink-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white dark:bg-brand-sweet-bianca dark:text-pink-900">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  ) : null}
                </span>
                {selected ? (
                  <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-pink-900 dark:bg-brand-sweet-bianca" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {tab === "overview" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          {loading || !kpis ? (
            <div className="flex items-center justify-center py-24 text-brand-champagne">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
          ) : (
            <>
              <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="h-full">
                  <KPICard
                    title={t("admin.financials.netSales")}
                    value={formatEuro(kpis.netSales, locale)}
                    trend={kpis.trends.netSales}
                    trendLabel={t("admin.financials.vsPrevPeriod")}
                    subtitle={t("admin.financials.ordersCount", {
                      count: String(kpis.saleOrderCount),
                    })}
                    icon={<TrendingUp className="h-5 w-5" />}
                    accent="pink"
                    graphData={salesSpark}
                  />
                </div>
                <div className="h-full">
                  <KPICard
                    title={t("admin.financials.paymentsReceived")}
                    value={formatEuro(kpis.paymentsReceived, locale)}
                    trend={kpis.trends.paymentsReceived}
                    trendLabel={t("admin.financials.vsPrevPeriod")}
                    subtitle={t("admin.financials.collectionRate", {
                      pct: String(kpis.collectionRate),
                    })}
                    icon={<Banknote className="h-5 w-5" />}
                    accent="black"
                    graphData={paySpark}
                    href="/admin/orders"
                  />
                </div>
                <div className="h-full">
                  <KPICard
                    title={t("admin.financials.grossProfit")}
                    value={formatEuro(kpis.grossProfit, locale)}
                    trend={kpis.trends.grossProfit}
                    trendLabel={t("admin.financials.vsPrevPeriod")}
                    subtitle={
                      kpis.grossMargin != null
                        ? t("admin.financials.grossMarginValue", {
                            pct: String(kpis.grossMargin),
                          })
                        : t("admin.financials.grossProfitPartial", {
                            pct: String(kpis.cogsCoverage),
                          })
                    }
                    icon={<CircleDollarSign className="h-5 w-5" />}
                    accent="champagne"
                    graphData={profitSpark}
                  />
                </div>
                <div className="h-full">
                  <KPICard
                    title={t("admin.financials.estimatedResult")}
                    value={formatEuro(kpis.estimatedResult, locale)}
                    trend={kpis.trends.estimatedResult}
                    trendLabel={t("admin.financials.vsPrevPeriod")}
                    subtitle={t("admin.financials.estimatedHint")}
                    icon={<Wallet className="h-5 w-5" />}
                    accent="bianca"
                    graphData={expenseSpark}
                  />
                </div>
              </div>

              {/* Cash journey */}
              <Card className={cardClass}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-semibold">
                    {t("admin.financials.cashJourney")}
                  </CardTitle>
                  <p className="text-sm text-brand-champagne dark:text-white/45">
                    {t("admin.financials.cashJourneyHint")}
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-3">
                    {[
                      {
                        label: t("admin.financials.netSales"),
                        value: kpis.netSales,
                        count: kpis.saleOrderCount,
                        color: "bg-pink-900 dark:bg-brand-sweet-bianca",
                      },
                      {
                        label: t("admin.financials.outstanding"),
                        value: kpis.outstanding,
                        count: kpis.outstandingOrderCount,
                        color: "bg-amber-600 dark:bg-amber-400",
                      },
                      {
                        label: t("admin.financials.paymentsReceived"),
                        value: kpis.paymentsReceived,
                        count: kpis.paidOrderCount,
                        color: "bg-[#211f1c] dark:bg-white",
                      },
                    ].map((step, i) => (
                      <div key={step.label} className="relative space-y-2">
                        {i < 2 && (
                          <ArrowRight className="absolute -right-3 top-6 hidden h-4 w-4 text-brand-champagne/50 md:block" />
                        )}
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">
                            {step.label}
                          </p>
                          <p className="text-xs text-brand-champagne/80">
                            {t("admin.financials.ordersCount", {
                              count: String(step.count),
                            })}
                          </p>
                        </div>
                        <p className="text-xl font-semibold text-[#211f1c] dark:text-white">
                          {formatEuro(step.value, locale)}
                        </p>
                        <div className="h-2 overflow-hidden rounded-full bg-brand-champagne/15 dark:bg-white/10">
                          <div
                            className={cn("h-full rounded-full transition-all duration-700", step.color)}
                            style={{
                              width: `${Math.min(100, (step.value / cashMax) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {kpis.productsMissingCost > 0 && (
                <div className="flex items-start gap-3 rounded-md border border-amber-500/30 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium">
                      {t("admin.financials.missingCostsBanner", {
                        count: String(kpis.productsMissingCost),
                      })}
                    </p>
                    <Link
                      href="/admin/products"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2"
                    >
                      {t("admin.financials.openProducts")}
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: t("admin.financials.productSales"),
                    value: formatEuro(kpis.productSales, locale),
                    icon: Package,
                    trend: kpis.trends.productSales,
                  },
                  {
                    label: t("admin.financials.trainingSales"),
                    value: formatEuro(kpis.trainingSales, locale),
                    icon: GraduationCap,
                    trend: kpis.trends.trainingSales,
                  },
                  {
                    label: t("admin.financials.expenses"),
                    value: formatEuro(kpis.expenses, locale),
                    icon: Wallet,
                    trend: kpis.trends.expenses,
                  },
                  {
                    label: t("admin.financials.outstanding"),
                    value: formatEuro(kpis.outstanding, locale),
                    icon: AlertTriangle,
                    trend: kpis.trends.outstanding,
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-champagne/15 text-brand-champagne dark:bg-white/10 dark:text-brand-sweet-bianca">
                        <m.icon className="h-4 w-4" />
                      </div>
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          m.trend > 0 && "text-emerald-700 dark:text-emerald-300",
                          m.trend < 0 && "text-red-700 dark:text-red-300",
                          m.trend === 0 && "text-brand-champagne"
                        )}
                      >
                        {m.trend > 0 ? "+" : ""}
                        {m.trend}%
                      </span>
                    </div>
                    <p className="text-[11px] uppercase tracking-[0.12em] text-brand-champagne">
                      {m.label}
                    </p>
                    <p className="mt-1 text-lg font-semibold text-[#211f1c] dark:text-white">
                      {m.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-5">
                <Card className={cn(cardClass, "lg:col-span-3")}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">
                      {t("admin.financials.salesVsPayments")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData}>
                        <defs>
                          <linearGradient id="finSalesFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={chartColors.sales} stopOpacity={0.35} />
                            <stop offset="100%" stopColor={chartColors.sales} stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="finPayFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={chartColors.payments} stopOpacity={0.22} />
                            <stop offset="100%" stopColor={chartColors.payments} stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: chartColors.axis }}
                          axisLine={{ stroke: chartColors.axisLine }}
                          tickLine={{ stroke: chartColors.axisLine }}
                          minTickGap={28}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: chartColors.axis }}
                          tickFormatter={(v) => `€${v}`}
                          axisLine={{ stroke: chartColors.axisLine }}
                          tickLine={{ stroke: chartColors.axisLine }}
                          width={52}
                        />
                        <Tooltip
                          formatter={(v: number, name: string) => [
                            formatEuro(v, locale),
                            name === "sales"
                              ? t("admin.financials.netSales")
                              : name === "payments"
                                ? t("admin.financials.paymentsReceived")
                                : t("admin.financials.expenses"),
                          ]}
                          contentStyle={tooltipStyle}
                        />
                        <Legend
                          formatter={(value) =>
                            value === "sales"
                              ? t("admin.financials.netSales")
                              : value === "payments"
                                ? t("admin.financials.paymentsReceived")
                                : t("admin.financials.expenses")
                          }
                        />
                        <Area
                          type="monotone"
                          dataKey="sales"
                          stroke={chartColors.sales}
                          fill="url(#finSalesFill)"
                          strokeWidth={2.25}
                          dot={false}
                          activeDot={{ r: 4 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="payments"
                          stroke={chartColors.payments}
                          fill="url(#finPayFill)"
                          strokeWidth={2.25}
                          dot={false}
                          activeDot={{ r: 4 }}
                        />
                        <Area
                          type="monotone"
                          dataKey="expenses"
                          stroke={chartColors.expenses}
                          fill="transparent"
                          strokeWidth={1.75}
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <div className="space-y-6 lg:col-span-2">
                  <Card className={cardClass}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base font-semibold">
                        {t("admin.financials.revenueMix")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[200px]">
                      {compositionData.length === 0 ? (
                        <p className="flex h-full items-center justify-center text-sm text-brand-champagne">
                          {t("admin.financials.empty")}
                        </p>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={compositionData}
                              dataKey="value"
                              nameKey="label"
                              innerRadius={48}
                              outerRadius={72}
                              paddingAngle={3}
                              strokeWidth={0}
                            >
                              {compositionData.map((_, i) => (
                                <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(v: number) => formatEuro(v, locale)}
                              contentStyle={tooltipStyle}
                            />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>

                  <Card className={cardClass}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-base font-semibold">
                        {t("admin.financials.expenseMix")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="h-[160px]">
                      {expensePie.length === 0 ? (
                        <p className="flex h-full items-center justify-center text-sm text-brand-champagne">
                          {t("admin.financials.noExpenses")}
                        </p>
                      ) : (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={expensePie}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={36}
                              outerRadius={58}
                              paddingAngle={2}
                              strokeWidth={0}
                            >
                              {expensePie.map((_, i) => (
                                <Cell
                                  key={i}
                                  fill={PIE_COLORS[(i + 2) % PIE_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(v: number) => formatEuro(v, locale)}
                              contentStyle={tooltipStyle}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "analysis" && (
        <div className="space-y-5" role="tabpanel">
          <div className="flex flex-wrap gap-1 rounded-md border border-brand-champagne/20 bg-white p-1 dark:border-white/10 dark:bg-[#211f1c]">
            {groupOptions.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setGroupBy(o.value)}
                className={cn(
                  "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                  groupBy === o.value
                    ? "bg-pink-900 text-white dark:bg-brand-sweet-bianca dark:text-pink-900"
                    : "text-brand-champagne hover:text-[#211f1c] dark:text-white/45 dark:hover:text-white"
                )}
              >
                {o.label}
              </button>
            ))}
          </div>

          {groupBy === "customer" ? (
            <p className="text-xs text-brand-champagne">
              {t("admin.financials.customerClickHint")}
            </p>
          ) : null}

          {analysisLoading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-5">
              <Card className={cn(cardClass, "lg:col-span-3")}>
                <CardHeader className="pb-2">
                  <div className="flex items-end justify-between gap-3">
                    <CardTitle className="text-base font-semibold">
                      {t("admin.financials.revenueBreakdown")}
                    </CardTitle>
                    <p className="text-sm text-brand-champagne">
                      {formatEuro(analysisTotal, locale)}
                    </p>
                  </div>
                </CardHeader>
                <CardContent className="h-[340px]">
                  {analysisChartRows.length === 0 ? (
                    <p className="flex h-full items-center justify-center text-sm text-brand-champagne">
                      {t("admin.financials.empty")}
                    </p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analysisChartRows}
                        layout="vertical"
                        margin={{ left: 8, right: 12 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke={chartColors.grid}
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          tick={{ fontSize: 11, fill: chartColors.axis }}
                          tickFormatter={(v) => `€${v}`}
                          axisLine={{ stroke: chartColors.axisLine }}
                        />
                        <YAxis
                          type="category"
                          dataKey="shortLabel"
                          width={120}
                          tick={{ fontSize: 11, fill: chartColors.axis }}
                          axisLine={{ stroke: chartColors.axisLine }}
                        />
                        <Tooltip
                          formatter={(v: number, _n, props: any) => [
                            `${formatEuro(v, locale)} · ${props.payload.share}%`,
                            t("admin.financials.colRevenue"),
                          ]}
                          contentStyle={tooltipStyle}
                        />
                        <Bar
                          dataKey="revenue"
                          radius={[0, 4, 4, 0]}
                          barSize={18}
                          cursor={groupBy === "customer" ? "pointer" : "default"}
                          onClick={(data: any) => {
                            if (groupBy !== "customer") return;
                            const key = data?.key || data?.payload?.key;
                            if (!key) return;
                            const row = analysisRows.find((r) => r.key === key);
                            if (row) void openCustomerPanel(row);
                          }}
                        >
                          {analysisChartRows.map((_, i) => (
                            <Cell
                              key={i}
                              fill={i === 0 ? "#6B1839" : isDark ? "#EED9DE" : "#857D71"}
                              fillOpacity={i === 0 ? 1 : 0.85 - i * 0.06}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card className={cn(cardClass, "lg:col-span-2")}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base font-semibold">
                    {t("admin.financials.detailTable")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="max-h-[340px] overflow-auto p-0">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white text-left text-[11px] uppercase tracking-wide text-brand-champagne dark:bg-[#211f1c]">
                      <tr>
                        <th className="px-4 py-3 font-medium">
                          {t("admin.financials.colName")}
                        </th>
                        <th className="px-4 py-3 font-medium">
                          {t("admin.financials.colRevenue")}
                        </th>
                        <th className="px-4 py-3 font-medium">%</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analysisRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={3}
                            className="px-4 py-12 text-center text-brand-champagne"
                          >
                            {t("admin.financials.empty")}
                          </td>
                        </tr>
                      ) : (
                        analysisRows.map((row, i) => {
                          const share =
                            analysisTotal > 0
                              ? Math.round((row.revenue / analysisTotal) * 100)
                              : 0;
                          const selected =
                            groupBy === "customer" &&
                            selectedCustomerRow?.key === row.key;
                          return (
                            <tr
                              key={row.key}
                              onClick={() => {
                                if (groupBy === "customer") {
                                  void openCustomerPanel(row);
                                }
                              }}
                              className={cn(
                                "border-t border-brand-champagne/10 dark:border-white/5",
                                groupBy === "customer" &&
                                  "cursor-pointer transition-colors hover:bg-brand-sweet-bianca/25 dark:hover:bg-white/[0.04]",
                                selected &&
                                  "bg-brand-sweet-bianca/40 dark:bg-white/[0.06]"
                              )}
                            >
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                  {i < 3 && (
                                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-900/10 text-[10px] font-semibold text-pink-900 dark:bg-brand-sweet-bianca/20 dark:text-brand-sweet-bianca">
                                      {i + 1}
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-medium text-[#211f1c] dark:text-white">
                                      {row.label}
                                    </p>
                                    {row.email ? (
                                      <p className="truncate text-[10px] text-brand-champagne">
                                        {row.email}
                                      </p>
                                    ) : null}
                                    {row.kind && (
                                      <p className="text-[10px] uppercase tracking-wide text-brand-champagne">
                                        {row.kind}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-2.5 whitespace-nowrap">
                                {formatEuro(row.revenue, locale)}
                              </td>
                              <td className="px-4 py-2.5 text-brand-champagne">
                                {share}%
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Customer profile slide-over — portaled so it covers the full viewport incl. header */}
      {portalReady &&
        createPortal(
          <div
            className={cn(
              "fixed inset-0 z-[100] transition-opacity duration-300",
              selectedCustomerRow
                ? "pointer-events-auto opacity-100"
                : "pointer-events-none opacity-0"
            )}
            aria-hidden={!selectedCustomerRow}
          >
            <button
              type="button"
              className="absolute inset-0 bg-black/30 backdrop-blur-[1px]"
              onClick={closeCustomerPanel}
              aria-label={t("admin.financials.customerClose")}
            />
            <aside
              className={cn(
                "absolute inset-y-0 right-0 flex h-full w-full max-w-md flex-col border-l border-brand-champagne/20 bg-white shadow-2xl transition-transform duration-300 ease-out dark:border-white/10 dark:bg-[#211f1c]",
                selectedCustomerRow ? "translate-x-0" : "translate-x-full"
              )}
              role="dialog"
              aria-modal="true"
              aria-label={t("admin.financials.customerPanelTitle")}
            >
              <div className="flex items-center justify-between border-b border-brand-champagne/15 px-5 py-4 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 text-brand-champagne" />
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-champagne">
                    {t("admin.financials.customerPanelTitle")}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closeCustomerPanel}
                  className="rounded p-1.5 text-brand-champagne hover:bg-brand-champagne/10 hover:text-[#211f1c] dark:hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-5">
                {customerLoading ? (
                  <div className="flex items-center justify-center gap-2 py-16 text-sm text-brand-champagne">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {t("admin.financials.customerLoading")}
                  </div>
                ) : customerProfile ? (
                  <div className="space-y-5">
                    <div>
                      <p className="text-xl font-semibold text-[#211f1c] dark:text-white">
                        {customerProfile.name ||
                          customerProfile.email.split("@")[0]}
                      </p>
                      <p className="mt-1 text-sm text-brand-champagne">
                        {customerProfile.email}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-md border border-brand-champagne/20 p-3 dark:border-white/10">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-champagne">
                          {t("admin.financials.customerPeriodRevenue")}
                        </p>
                        <p className="mt-1 text-lg font-semibold text-pink-900 dark:text-brand-sweet-bianca">
                          {formatEuro(
                            selectedCustomerRow?.revenue || 0,
                            locale
                          )}
                        </p>
                      </div>
                      <div className="rounded-md border border-brand-champagne/20 p-3 dark:border-white/10">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-champagne">
                          {t("admin.financials.customerPeriodOrders")}
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#211f1c] dark:text-white">
                          {selectedCustomerRow?.count ?? 0}
                        </p>
                      </div>
                    </div>
                    <dl className="space-y-3 text-sm">
                      {[
                        {
                          k: t("admin.financials.customerPhone"),
                          v: customerProfile.phone || "—",
                        },
                        {
                          k: t("admin.financials.customerRole"),
                          v: customerProfile.role,
                        },
                        {
                          k: t("admin.financials.customerCertification"),
                          v: customerProfile.certification?.name || "—",
                        },
                        {
                          k: t("admin.financials.customerTotalSpent"),
                          v: formatEuro(
                            customerProfile.totalSpent || 0,
                            locale
                          ),
                        },
                        {
                          k: t("admin.financials.customerAllOrders"),
                          v: String(customerProfile.orderCount ?? 0),
                        },
                        {
                          k: t("admin.financials.customerSince"),
                          v: new Date(
                            customerProfile.createdAt
                          ).toLocaleDateString(locale, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          }),
                        },
                      ].map((row) => (
                        <div
                          key={row.k}
                          className="flex items-start justify-between gap-3 border-b border-brand-champagne/10 pb-2 dark:border-white/5"
                        >
                          <dt className="text-brand-champagne">{row.k}</dt>
                          <dd className="text-right font-medium text-[#211f1c] dark:text-white">
                            {row.v}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <Link
                      href={`/admin/customers?highlight=${customerProfile.id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-pink-900 underline-offset-2 hover:underline dark:text-brand-sweet-bianca"
                    >
                      {t("admin.financials.customerOpenFull")}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : selectedCustomerRow ? (
                  <p className="py-12 text-center text-sm text-brand-champagne">
                    {selectedCustomerRow.label}
                  </p>
                ) : null}
              </div>
            </aside>
          </div>,
          document.body
        )}

      {tab === "expenses" && (
        <div className="grid gap-6 lg:grid-cols-5" role="tabpanel">
          <Card className={cn(cardClass, "lg:col-span-2 h-fit")}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">
                {t("admin.financials.addExpense")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-brand-champagne">
                  {t("admin.financials.colCategory")}
                </label>
                <select
                  className={cn(selectClass, "w-full")}
                  value={expenseForm.category}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, category: e.target.value })
                  }
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {categoryLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-brand-champagne">
                    {t("admin.financials.colAmount")}
                  </label>
                  <input
                    className={inputClass}
                    type="number"
                    step="0.01"
                    min="0"
                    value={expenseForm.amount}
                    onChange={(e) =>
                      setExpenseForm({ ...expenseForm, amount: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-brand-champagne">
                    {t("admin.financials.colDate")}
                  </label>
                  <input
                    className={inputClass}
                    type="date"
                    value={expenseForm.incurredAt}
                    onChange={(e) =>
                      setExpenseForm({
                        ...expenseForm,
                        incurredAt: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs text-brand-champagne">
                  {t("admin.financials.colDescription")}
                </label>
                <input
                  className={inputClass}
                  value={expenseForm.description}
                  onChange={(e) =>
                    setExpenseForm({
                      ...expenseForm,
                      description: e.target.value,
                    })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-brand-champagne">
                  {t("admin.financials.colVendor")}
                </label>
                <input
                  className={inputClass}
                  value={expenseForm.vendor}
                  onChange={(e) =>
                    setExpenseForm({ ...expenseForm, vendor: e.target.value })
                  }
                />
              </div>
              <Button
                type="button"
                onClick={() => void createExpense()}
                disabled={savingExpense}
                className="w-full gap-1.5"
              >
                {savingExpense ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {t("admin.financials.saveExpense")}
              </Button>
              <div className="border-t border-brand-champagne/15 pt-3 dark:border-white/10">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void importCsv(f);
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={importing}
                  onClick={() => fileRef.current?.click()}
                  className="w-full gap-1.5"
                >
                  {importing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {t("admin.financials.importCsv")}
                </Button>
                <p className="mt-2 text-[11px] leading-relaxed text-brand-champagne">
                  {t("admin.financials.importHint")}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className={cn(cardClass, "lg:col-span-3")}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-base font-semibold">
                {t("admin.financials.tabExpenses")}
              </CardTitle>
              {!expensesLoading && expenses.length > 0 && (
                <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                  {formatEuro(expenseTotal, locale)}
                </p>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {expensesLoading ? (
                <div className="flex justify-center py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-champagne" />
                </div>
              ) : expenses.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
                  <Wallet className="h-8 w-8 text-brand-champagne/60" />
                  <p className="font-medium text-[#211f1c] dark:text-white">
                    {t("admin.financials.noExpenses")}
                  </p>
                  <p className="max-w-sm text-sm text-brand-champagne">
                    {t("admin.financials.importHint")}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-[11px] uppercase tracking-wide text-brand-champagne">
                      <tr>
                        <th className="px-4 py-3 font-medium">
                          {t("admin.financials.colDate")}
                        </th>
                        <th className="px-4 py-3 font-medium">
                          {t("admin.financials.colCategory")}
                        </th>
                        <th className="px-4 py-3 font-medium">
                          {t("admin.financials.colDescription")}
                        </th>
                        <th className="px-4 py-3 font-medium">
                          {t("admin.financials.colAmount")}
                        </th>
                        <th className="px-4 py-3 font-medium" />
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((e) => (
                        <tr
                          key={e.id}
                          className="border-t border-brand-champagne/10 transition-colors hover:bg-brand-sweet-bianca/20 dark:border-white/5 dark:hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-3 whitespace-nowrap text-brand-champagne">
                            {shortDate(e.incurredAt, locale)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex rounded-full bg-brand-champagne/10 px-2 py-0.5 text-[11px] font-medium text-[#211f1c] dark:bg-white/10 dark:text-white">
                              {categoryLabel(e.category)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#211f1c] dark:text-white">
                              {e.description || "—"}
                            </p>
                            {e.vendor && (
                              <p className="text-xs text-brand-champagne">
                                {e.vendor}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap font-semibold text-[#211f1c] dark:text-white">
                            {formatEuro(Number(e.amount), locale)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void deleteExpense(e.id)}
                              className="rounded p-1.5 text-brand-champagne transition-colors hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/10"
                              aria-label={t("common.delete")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "goals" && (
        <div className="space-y-6" role="tabpanel">
          {alerts.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-champagne">
                {t("admin.financials.alerts")}
              </h2>
              <div className="grid gap-2 md:grid-cols-2">
                {alerts.map((a) => (
                  <div
                    key={a.id}
                    className={cn(
                      "flex gap-3 rounded-md border px-4 py-3",
                      a.severity === "critical"
                        ? "border-red-500/30 bg-red-50 text-red-950 dark:border-red-400/20 dark:bg-red-500/10 dark:text-red-100"
                        : "border-amber-500/30 bg-amber-50 text-amber-950 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-100"
                    )}
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="text-sm font-semibold">{a.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                        {a.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-brand-champagne">
                {t("admin.financials.year")}
              </label>
              <input
                className={cn(inputClass, "w-24")}
                type="number"
                value={goalYear}
                onChange={(e) =>
                  setGoalYear(parseInt(e.target.value, 10) || goalYear)
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-brand-champagne">
                {t("admin.financials.month")}
              </label>
              <select
                className={selectClass}
                value={goalMonth}
                onChange={(e) => setGoalMonth(parseInt(e.target.value, 10))}
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {new Date(2000, m - 1, 1).toLocaleString(locale, {
                      month: "long",
                    })}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Card className={cardClass}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">
                {t("admin.financials.addGoal")}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-brand-champagne">
                  {t("admin.financials.colMetric")}
                </label>
                <select
                  className={cn(selectClass, "w-full")}
                  value={goalForm.metric}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, metric: e.target.value })
                  }
                >
                  {GOAL_METRICS.map((m) => (
                    <option key={m} value={m}>
                      {metricLabel(m)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-brand-champagne">
                  {t("admin.financials.colTarget")}
                </label>
                <input
                  className={inputClass}
                  type="number"
                  step="0.01"
                  min="0"
                  value={goalForm.target}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, target: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-brand-champagne">
                  {t("admin.financials.colLabel")}
                </label>
                <input
                  className={inputClass}
                  value={goalForm.label}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, label: e.target.value })
                  }
                  placeholder={t("admin.financials.labelOptional")}
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  onClick={() => void saveGoal()}
                  disabled={savingGoal}
                  className="w-full gap-1.5 sm:w-auto"
                >
                  {savingGoal ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {t("admin.financials.saveGoal")}
                </Button>
              </div>
            </CardContent>
          </Card>

          {goalsLoading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-7 w-7 animate-spin text-brand-champagne" />
            </div>
          ) : goals.length === 0 ? (
            <Card className={cardClass}>
              <CardContent className="flex flex-col items-center gap-2 px-6 py-16 text-center">
                <Target className="h-8 w-8 text-brand-champagne/60" />
                <p className="font-medium text-[#211f1c] dark:text-white">
                  {t("admin.financials.noGoals")}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {goals.map((g) => {
                const pct = Math.min(100, Math.max(0, g.pct || 0));
                const ahead = (g.pct || 0) >= 100;
                return (
                  <Card key={g.id} className={cardClass}>
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
                            {metricLabel(g.metric)}
                          </p>
                          <p className="mt-1 truncate text-base font-semibold text-[#211f1c] dark:text-white">
                            {g.label || metricLabel(g.metric)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <div
                            className={cn(
                              "relative flex h-14 w-14 items-center justify-center rounded-full",
                              ahead
                                ? "bg-emerald-50 dark:bg-emerald-950/40"
                                : "bg-brand-champagne/10 dark:bg-white/10"
                            )}
                            style={{
                              background: `conic-gradient(${
                                ahead ? "#059669" : "#6B1839"
                              } ${pct * 3.6}deg, ${
                                isDark ? "rgba(255,255,255,0.08)" : "#eee8e2"
                              } 0)`,
                            }}
                          >
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#211f1c] dark:bg-[#211f1c] dark:text-white">
                              {Math.round(pct)}%
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void deleteGoal(g.id)}
                            className="rounded p-1.5 text-brand-champagne hover:bg-red-50 hover:text-red-700"
                            aria-label={t("common.delete")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-4 flex justify-between text-sm">
                        <span className="text-brand-champagne">
                          {t("admin.financials.progress")}
                        </span>
                        <span className="font-semibold text-[#211f1c] dark:text-white">
                          {formatEuro(g.current, locale)}
                          <span className="font-normal text-brand-champagne">
                            {" "}
                            / {formatEuro(g.target, locale)}
                          </span>
                        </span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand-champagne/15 dark:bg-white/10">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-700",
                            ahead ? "bg-emerald-600" : "bg-pink-900 dark:bg-brand-sweet-bianca"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {g.vsPreviousPct != null && (
                        <p className="mt-3 text-xs text-brand-champagne">
                          {t("admin.financials.vsLastMonth", {
                            pct: `${g.vsPreviousPct > 0 ? "+" : ""}${g.vsPreviousPct}`,
                          })}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
