"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  BarChart3,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Loader2,
  Megaphone,
  Package,
  Plus,
  RefreshCw,
  Share2,
  ShoppingBag,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { KPICard } from "@/components/admin/kpi-card";
import { useLanguage } from "@/contexts/language-context";
import { cn, handleApiError, toast } from "@/lib/utils";
import {
  PERFORMANCE_DATA_SOURCES,
  PERFORMANCE_GOAL_CATEGORIES,
  PERFORMANCE_METRIC_KEYS,
  PERFORMANCE_SOCIAL_CHANNELS,
  PERFORMANCE_ADS_CHANNELS,
  PERFORMANCE_UNITS,
} from "@/lib/performance/constants";
import {
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  formatTrend,
  statusTone,
  toInputDate,
} from "@/components/admin/performance/performance-utils";

type TabId =
  | "overview"
  | "sales"
  | "traffic"
  | "ads"
  | "content"
  | "social"
  | "goals";

type OverviewData = {
  period: { start: string; end: string; label: string };
  kpis: {
    productSales: number;
    trainingSales: number;
    netSales: number;
    paymentsReceived: number;
    aov: number;
    saleOrderCount: number;
    paidOrderCount: number;
    conversionRate: number | null;
    websiteVisits: number | null;
    websiteUsers?: number | null;
    pageViews?: number | null;
    organicClicks?: number | null;
    adSpend: number;
    adSpendSource?: string;
    publishedBlogs: number;
    blogViews: number | null;
    goalsOnTrack: number;
    goalsTotal: number;
    trends: Record<string, number>;
  };
  goals: Array<{
    id: string;
    name: string;
    category: string;
    percent: number;
    status: string;
    currentValue: number;
    targetValue: number;
    unit: string;
    endDate: string;
    owner: { id: string; name: string | null; email: string } | null;
  }>;
  integrations: Array<{
    id: string;
    name: string;
    status: string;
    feeds: readonly string[] | string[];
    missing?: string[];
  }>;
  timeSeries: Array<{ date: string; sales: number; orders: number }>;
  trafficTimeSeries?: Array<{
    date: string;
    sessions: number;
    users: number;
    pageViews: number;
  }>;
  socialMetricCount: number;
  adMetricCount: number;
  errors?: Record<string, string | null>;
};

type TrafficData = {
  ga4: {
    connected: boolean;
    sessions: number;
    users: number;
    pageViews: number;
    bounceRate: number | null;
    topPages: Array<{ path: string; pageViews: number; sessions: number }>;
    timeSeries: Array<{ date: string; sessions: number; users: number }>;
    error?: string;
  };
  searchConsole: {
    connected: boolean;
    clicks: number;
    impressions: number;
    ctr: number | null;
    position: number | null;
    topQueries: Array<{
      query: string;
      clicks: number;
      impressions: number;
      ctr: number;
      position: number;
    }>;
    topPages: Array<{
      page: string;
      clicks: number;
      impressions: number;
      position: number;
    }>;
    error?: string;
  };
  integrations: Array<{
    id: string;
    name: string;
    status: string;
    missing: string[];
  }>;
};

type AdsApiData = {
  googleAds: {
    connected: boolean;
    spend: number;
    clicks: number;
    impressions: number;
    conversions: number;
    campaigns: Array<{
      name: string;
      spend: number;
      clicks: number;
      impressions: number;
      conversions: number;
    }>;
    error?: string;
  };
  metaAds: {
    connected: boolean;
    spend: number;
    clicks: number;
    impressions: number;
    campaigns: Array<{
      name: string;
      spend: number;
      clicks: number;
      impressions: number;
    }>;
    error?: string;
  };
  totals: { spend: number; clicks: number; impressions: number };
  manualSpend: Record<string, number>;
  integrations: Array<{
    id: string;
    name: string;
    status: string;
    missing: string[];
  }>;
};

type SalesData = {
  productSales: number;
  trainingSales: number;
  netSales: number;
  paymentsReceived: number;
  aov: number;
  saleOrderCount: number;
  paidOrderCount: number;
  topProducts: Array<{
    id: string;
    name: string;
    slug: string | null;
    revenue: number;
    qty: number;
    sparkline?: number[];
  }>;
  topTrainings: Array<{
    id: string;
    title: string;
    revenue: number;
    qty: number;
    sparkline?: number[];
  }>;
  timeSeries: Array<{
    date: string;
    sales: number;
    orders: number;
    productSales?: number;
    trainingSales?: number;
    aov?: number;
  }>;
  kpiSeries?: {
    productSales: number[];
    trainingSales: number[];
    orders: number[];
    aov: number[];
  };
  trends: Record<string, number>;
};

type Goal = {
  id: string;
  name: string;
  category: string;
  startDate: string;
  endDate: string;
  ownerId: string | null;
  owner: { id: string; name: string | null; email: string } | null;
  targetValue: number;
  currentValue: number;
  storedCurrentValue?: number;
  currentSource?: "auto" | "manual";
  autoFrom?: string[];
  unit: string;
  connectedSources: string[];
  statusOverride: string | null;
  status: string;
  percent: number;
  notes: string | null;
};

type SocialApiData = {
  channels: Record<
    string,
    {
      followers: number | null;
      reach: number | null;
      impressions: number | null;
      engagements: number | null;
      views: number | null;
      source: "api" | "manual" | "none";
    }
  >;
  integrations: Array<{
    id: string;
    name: string;
    status: string;
    missing: string[];
  }>;
  manualOnly: string[];
  csvHint: string;
  errors?: Record<string, string | null>;
  instagram?: { connected: boolean; username?: string | null; error?: string };
  facebook?: { connected: boolean; username?: string | null; error?: string };
  linkedin?: { connected: boolean; error?: string };
  tiktok?: { connected: boolean; username?: string | null; error?: string };
};

type Metric = {
  id: string;
  channel: string;
  metricKey: string;
  value: number;
  periodStart: string;
  periodEnd: string;
  notes: string | null;
};

type AdminOption = { id: string; name: string | null; email: string };

const TABS: TabId[] = [
  "overview",
  "sales",
  "traffic",
  "ads",
  "content",
  "social",
  "goals",
];

function emptyGoalForm() {
  const today = new Date();
  const end = new Date();
  end.setDate(end.getDate() + 30);
  return {
    name: "",
    category: "SALES",
    startDate: toInputDate(today),
    endDate: toInputDate(end),
    ownerId: "",
    targetValue: "",
    currentValue: "0",
    unit: "EUR",
    connectedSources: ["orders"] as string[],
    notes: "",
  };
}

function emptyMetricForm(channel: string) {
  const today = toInputDate(new Date());
  return {
    channel,
    metricKey: channel.includes("ADS") ? "spend" : "followers",
    value: "",
    periodStart: today,
    periodEnd: today,
    notes: "",
  };
}

export default function AdminPerformancePage() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabId>("overview");
  const [period, setPeriod] = useState("30");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [sales, setSales] = useState<SalesData | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [admins, setAdmins] = useState<AdminOption[]>([]);
  const [socialMetrics, setSocialMetrics] = useState<Metric[]>([]);
  const [adMetrics, setAdMetrics] = useState<Metric[]>([]);
  const [adTotals, setAdTotals] = useState<Record<string, Record<string, number>>>(
    {}
  );
  const [socialTotals, setSocialTotals] = useState<
    Record<string, Record<string, number>>
  >({});
  const [posts, setPosts] = useState<
    Array<{
      id: string;
      title: string;
      slug: string;
      publishedAt: string | null;
      views: number | null;
      url: string;
    }>
  >([]);
  const [contentConnected, setContentConnected] = useState(false);
  const [contentTotalViews, setContentTotalViews] = useState<number | null>(null);
  const [traffic, setTraffic] = useState<TrafficData | null>(null);
  const [adsApi, setAdsApi] = useState<AdsApiData | null>(null);
  const [socialApi, setSocialApi] = useState<SocialApiData | null>(null);
  const [goalForm, setGoalForm] = useState(emptyGoalForm);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);
  const [syncingGoals, setSyncingGoals] = useState(false);
  const [metricForm, setMetricForm] = useState(emptyMetricForm("INSTAGRAM"));
  const [savingMetric, setSavingMetric] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (period === "custom" && customFrom && customTo) {
      p.set("from", customFrom);
      p.set("to", customTo);
    } else {
      p.set("period", period === "custom" ? "30" : period);
    }
    return p.toString();
  }, [period, customFrom, customTo]);

  const loadOverview = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/overview?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setOverview(data);
  }, [query]);

  const loadSales = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/sales?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setSales(data);
  }, [query]);

  const loadGoals = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/goals?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setGoals(data.goals || []);
    setAdmins(data.admins || []);
  }, [query]);

  const loadMetrics = useCallback(async () => {
    const [socialRes, adsRes] = await Promise.all([
      fetch(`/api/admin/performance/metrics?group=social&${query}`),
      fetch(`/api/admin/performance/metrics?group=ads&${query}`),
    ]);
    const socialData = await socialRes.json();
    const adsData = await adsRes.json();
    if (!socialRes.ok) throw { response: socialRes, error: socialData.error };
    if (!adsRes.ok) throw { response: adsRes, error: adsData.error };
    setSocialMetrics(socialData.metrics || []);
    setSocialTotals(socialData.totalsByChannel || {});
    setAdMetrics(adsData.metrics || []);
    setAdTotals(adsData.totalsByChannel || {});
  }, [query]);

  const loadContent = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/content?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setPosts(data.posts || []);
    setContentConnected(Boolean(data.connected));
    setContentTotalViews(
      typeof data.totalBlogViews === "number" ? data.totalBlogViews : null
    );
  }, [query]);

  const loadTraffic = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/traffic?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setTraffic(data);
  }, [query]);

  const loadAdsApi = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/ads?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setAdsApi(data);
  }, [query]);

  const loadSocialApi = useCallback(async () => {
    const res = await fetch(`/api/admin/performance/social?${query}`);
    const data = await res.json();
    if (!res.ok) throw { response: res, error: data.error };
    setSocialApi(data);
  }, [query]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadOverview(),
        loadSales(),
        loadGoals(),
        loadMetrics(),
        loadContent(),
        loadTraffic(),
        loadAdsApi(),
        loadSocialApi(),
      ]);
    } catch (err) {
      handleApiError(err, "load performance");
    } finally {
      setLoading(false);
    }
  }, [
    loadOverview,
    loadSales,
    loadGoals,
    loadMetrics,
    loadContent,
    loadTraffic,
    loadAdsApi,
    loadSocialApi,
  ]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const label = (key: string) => t(`admin.performance.${key}` as any);

  async function saveGoal(e: React.FormEvent) {
    e.preventDefault();
    setSavingGoal(true);
    try {
      const payload = {
        name: goalForm.name.trim(),
        category: goalForm.category,
        startDate: goalForm.startDate,
        endDate: goalForm.endDate,
        ownerId: goalForm.ownerId || null,
        targetValue: Number(goalForm.targetValue),
        currentValue: Number(goalForm.currentValue || 0),
        unit: goalForm.unit,
        connectedSources: goalForm.connectedSources,
        notes: goalForm.notes.trim() || null,
      };
      const res = await fetch(
        editingGoalId
          ? `/api/admin/performance/goals/${editingGoalId}`
          : `/api/admin/performance/goals`,
        {
          method: editingGoalId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) throw { response: res, error: data.error };
      toast(label("goalSaved"), "success");
      setGoalForm(emptyGoalForm());
      setEditingGoalId(null);
      await Promise.all([loadGoals(), loadOverview()]);
    } catch (err) {
      handleApiError(err, "save goal");
    } finally {
      setSavingGoal(false);
    }
  }

  async function deleteGoal(id: string) {
    if (!confirm(label("goalDeleteConfirm"))) return;
    try {
      const res = await fetch(`/api/admin/performance/goals/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw { response: res, error: data.error };
      }
      toast(label("goalDeleted"), "success");
      await Promise.all([loadGoals(), loadOverview()]);
    } catch (err) {
      handleApiError(err, "delete goal");
    }
  }

  function startEditGoal(g: Goal) {
    setEditingGoalId(g.id);
    setGoalForm({
      name: g.name,
      category: g.category,
      startDate: toInputDate(g.startDate),
      endDate: toInputDate(g.endDate),
      ownerId: g.ownerId || "",
      targetValue: String(g.targetValue),
      currentValue: String(
        g.storedCurrentValue != null ? g.storedCurrentValue : g.currentValue
      ),
      unit: g.unit,
      connectedSources: g.connectedSources || [],
      notes: g.notes || "",
    });
    setTab("goals");
  }

  async function saveMetric(e: React.FormEvent) {
    e.preventDefault();
    setSavingMetric(true);
    try {
      const res = await fetch(`/api/admin/performance/metrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: metricForm.channel,
          metricKey: metricForm.metricKey,
          value: Number(metricForm.value),
          periodStart: metricForm.periodStart,
          periodEnd: metricForm.periodEnd,
          notes: metricForm.notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw { response: res, error: data.error };
      toast(label("metricSaved"), "success");
      setMetricForm(emptyMetricForm(metricForm.channel));
      await Promise.all([loadMetrics(), loadOverview(), loadSocialApi()]);
    } catch (err) {
      handleApiError(err, "save metric");
    } finally {
      setSavingMetric(false);
    }
  }

  async function deleteMetric(id: string) {
    if (!confirm(label("metricDeleteConfirm"))) return;
    try {
      const res = await fetch(`/api/admin/performance/metrics/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw { response: res, error: data.error };
      }
      toast(label("metricDeleted"), "success");
      await Promise.all([loadMetrics(), loadOverview(), loadSocialApi()]);
    } catch (err) {
      handleApiError(err, "delete metric");
    }
  }

  async function importCsv(file: File) {
    setImportingCsv(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/admin/performance/metrics/import`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw { response: res, error: data.error };
      toast(
        `${label("csvImported")}: ${data.imported}${
          data.skippedErrors?.length
            ? ` (${data.skippedErrors.length} ${label("csvSkipped")})`
            : ""
        }`,
        "success"
      );
      await Promise.all([loadMetrics(), loadSocialApi(), loadOverview()]);
    } catch (err) {
      handleApiError(err, "import csv");
    } finally {
      setImportingCsv(false);
    }
  }

  async function syncGoalsFromSources() {
    setSyncingGoals(true);
    try {
      const res = await fetch(`/api/admin/performance/goals/sync?${query}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw { response: res, error: data.error };
      toast(
        `${label("goalsSynced")}: ${data.synced}`,
        "success"
      );
      if (data.goals) setGoals(data.goals);
      await loadOverview();
    } catch (err) {
      handleApiError(err, "sync goals");
    } finally {
      setSyncingGoals(false);
    }
  }

  const kpis = overview?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
            {label("title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne">{label("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5"
          >
            <option value="7">{label("period7")}</option>
            <option value="30">{label("period30")}</option>
            <option value="90">{label("period90")}</option>
            <option value="custom">{label("periodCustom")}</option>
          </select>
          {period === "custom" && (
            <>
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-auto"
              />
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-auto"
              />
            </>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => void refresh()}
            className="border-brand-champagne/30"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />
            {label("refresh")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-brand-champagne/15 pb-px">
        {TABS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "rounded-t-md px-3 py-2 text-sm font-medium transition-colors",
              tab === id
                ? "bg-pink-900 text-white"
                : "text-brand-champagne hover:bg-brand-sweet-bianca/40 hover:text-[#211f1c]"
            )}
          >
            {label(`tab.${id}`)}
          </button>
        ))}
      </div>

      {loading && !overview ? (
        <div className="flex items-center justify-center gap-2 py-20 text-brand-champagne">
          <Loader2 className="h-5 w-5 animate-spin" />
          {label("loading")}
        </div>
      ) : null}

      {tab === "overview" && kpis && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label={label("kpi.productSales")}
              value={formatMoney(kpis.productSales)}
              trend={formatTrend(kpis.trends.productSales)}
            />
            <Kpi
              label={label("kpi.trainingSales")}
              value={formatMoney(kpis.trainingSales)}
              trend={formatTrend(kpis.trends.trainingSales)}
            />
            <Kpi
              label={label("kpi.netSales")}
              value={formatMoney(kpis.netSales)}
              trend={formatTrend(kpis.trends.netSales)}
            />
            <Kpi
              label={label("kpi.adSpend")}
              value={formatMoney(kpis.adSpend)}
              hint={
                kpis.adSpendSource === "api"
                  ? label("apiHint")
                  : kpis.adSpendSource === "manual"
                    ? label("manualHint")
                    : label("connectAds")
              }
            />
            <Kpi
              label={label("kpi.websiteVisits")}
              value={
                kpis.websiteVisits != null
                  ? formatNumber(kpis.websiteVisits)
                  : "—"
              }
              hint={
                kpis.websiteVisits != null
                  ? label("apiHint")
                  : label("connectGa4")
              }
            />
            <Kpi
              label={label("kpi.conversionRate")}
              value={
                kpis.conversionRate != null
                  ? formatPercent(kpis.conversionRate)
                  : "—"
              }
              hint={
                kpis.conversionRate != null
                  ? label("conversionHint")
                  : label("connectGa4")
              }
            />
            <Kpi
              label={label("kpi.blogViews")}
              value={
                kpis.blogViews != null ? formatNumber(kpis.blogViews) : "—"
              }
              hint={
                kpis.blogViews != null ? label("apiHint") : label("connectGa4")
              }
            />
            <Kpi
              label={label("kpi.goalsOnTrack")}
              value={`${kpis.goalsOnTrack}/${kpis.goalsTotal}`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <div className="rounded-md border border-brand-champagne/20 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#211f1c] lg:col-span-3">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-brand-champagne">
                {label("salesTrend")}
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={overview?.timeSeries || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e8e2db" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="sales"
                      stroke="#6B1839"
                      fill="#EED9DE"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-3 rounded-md border border-brand-champagne/20 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#211f1c] lg:col-span-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-champagne">
                {label("integrations")}
              </h2>
              {(overview?.integrations || []).map((item) => {
                const connected = item.status === "connected";
                return (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-start gap-3 rounded-md border px-3 py-3",
                    connected
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-dashed border-brand-champagne/30"
                  )}
                >
                  <AlertCircle
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      connected ? "text-emerald-700" : "text-brand-champagne"
                    )}
                  />
                  <div>
                    <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                      {item.name}
                    </p>
                    <p className="text-xs text-brand-champagne">
                      {connected ? label("connected") : label("notConnected")}
                      {" · "}
                      {item.feeds.join(", ")}
                    </p>
                    {!connected && item.missing && item.missing.length > 0 ? (
                      <p className="mt-1 text-[10px] text-brand-champagne/80">
                        {label("missingEnv")}: {item.missing.join(", ")}
                      </p>
                    ) : null}
                  </div>
                </div>
                );
              })}
              <p className="text-xs text-brand-champagne">{label("connectLater")}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <Link
                  href="/admin/analytics"
                  className="inline-flex items-center gap-1 text-xs font-medium text-pink-900 underline-offset-2 hover:underline"
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  {label("linkAnalytics")}
                </Link>
                <Link
                  href="/admin/financials"
                  className="inline-flex items-center gap-1 text-xs font-medium text-pink-900 underline-offset-2 hover:underline"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  {label("linkFinancials")}
                </Link>
              </div>
            </div>
          </div>

          <div className="rounded-md border border-brand-champagne/20 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#211f1c]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-champagne">
                {label("goalsStrip")}
              </h2>
              <button
                type="button"
                className="text-xs font-medium text-pink-900"
                onClick={() => setTab("goals")}
              >
                {label("viewAllGoals")}
              </button>
            </div>
            {(overview?.goals || []).length === 0 ? (
              <p className="text-sm text-brand-champagne">{label("noGoals")}</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {overview!.goals.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-md border border-brand-champagne/15 p-3"
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <p className="font-medium text-[#211f1c] dark:text-white">
                        {g.name}
                      </p>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          statusTone(g.status)
                        )}
                      >
                        {label(`status.${g.status}`)}
                      </span>
                    </div>
                    <div className="mb-1 h-2 overflow-hidden rounded-full bg-[#f4f0eb]">
                      <div
                        className="h-full rounded-full bg-pink-900"
                        style={{ width: `${Math.min(g.percent, 100)}%` }}
                      />
                    </div>
                    <p className="text-xs text-brand-champagne">
                      {formatPercent(g.percent)} · {g.currentValue} / {g.targetValue}{" "}
                      {g.unit}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "sales" && sales && (
        <div className="space-y-6">
          <div className="grid items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KPICard
              title={label("kpi.productSales")}
              value={formatMoney(sales.productSales)}
              trend={sales.trends.productSales ?? null}
              trendLabel={formatTrend(sales.trends.productSales)}
              icon={<Package className="h-5 w-5" />}
              accent="pink"
              graphData={
                sales.kpiSeries?.productSales?.length
                  ? sales.kpiSeries.productSales
                  : sales.timeSeries.map((d) => d.productSales ?? d.sales)
              }
            />
            <KPICard
              title={label("kpi.trainingSales")}
              value={formatMoney(sales.trainingSales)}
              trend={sales.trends.trainingSales ?? null}
              trendLabel={formatTrend(sales.trends.trainingSales)}
              icon={<GraduationCap className="h-5 w-5" />}
              accent="champagne"
              graphData={
                sales.kpiSeries?.trainingSales?.length
                  ? sales.kpiSeries.trainingSales
                  : sales.timeSeries.map((d) => d.trainingSales ?? 0)
              }
            />
            <KPICard
              title={label("kpi.orders")}
              value={formatNumber(sales.saleOrderCount)}
              trend={sales.trends.orders ?? null}
              trendLabel={formatTrend(sales.trends.orders)}
              icon={<ShoppingBag className="h-5 w-5" />}
              accent="black"
              graphData={
                sales.kpiSeries?.orders?.length
                  ? sales.kpiSeries.orders
                  : sales.timeSeries.map((d) => d.orders)
              }
            />
            <KPICard
              title={label("kpi.aov")}
              value={formatMoney(sales.aov)}
              trend={sales.trends.aov ?? null}
              trendLabel={formatTrend(sales.trends.aov)}
              icon={<Wallet className="h-5 w-5" />}
              accent="bianca"
              graphData={
                sales.kpiSeries?.aov?.length
                  ? sales.kpiSeries.aov
                  : sales.timeSeries.map((d) => d.aov ?? 0)
              }
            />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title={label("topProducts")}>
              {sales.topProducts.length === 0 ? (
                <Empty text={label("noSales")} />
              ) : (
                <ul className="divide-y divide-brand-champagne/10">
                  {sales.topProducts.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[#211f1c] dark:text-white">
                          {p.name}
                        </p>
                        <p className="text-xs text-brand-champagne">
                          {formatMoney(p.revenue)} · {p.qty}
                        </p>
                      </div>
                      <MiniSpark data={p.sparkline || [0, 0]} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title={label("topTrainings")}>
              {sales.topTrainings.length === 0 ? (
                <Empty text={label("noSales")} />
              ) : (
                <ul className="divide-y divide-brand-champagne/10">
                  {sales.topTrainings.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-[#211f1c] dark:text-white">
                          {p.title}
                        </p>
                        <p className="text-xs text-brand-champagne">
                          {formatMoney(p.revenue)} · {p.qty}
                        </p>
                      </div>
                      <MiniSpark data={p.sparkline || [0, 0]} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}

      {tab === "traffic" && (
        <div className="space-y-6">
          {!traffic?.ga4.connected && !traffic?.searchConsole.connected ? (
            <ConnectPlaceholder
              icon={Activity}
              title={label("trafficTitle")}
              body={label("trafficBody")}
              sources={["GA4", "Search Console"]}
            />
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label={label("kpi.websiteVisits")}
              value={
                traffic?.ga4.connected
                  ? formatNumber(traffic.ga4.sessions)
                  : "—"
              }
            />
            <Kpi
              label={label("kpi.users")}
              value={
                traffic?.ga4.connected ? formatNumber(traffic.ga4.users) : "—"
              }
            />
            <Kpi
              label={label("kpi.organicClicks")}
              value={
                traffic?.searchConsole.connected
                  ? formatNumber(traffic.searchConsole.clicks)
                  : "—"
              }
            />
            <Kpi
              label={label("kpi.avgPosition")}
              value={
                traffic?.searchConsole.connected &&
                traffic.searchConsole.position != null
                  ? String(traffic.searchConsole.position)
                  : "—"
              }
            />
          </div>
          {(traffic?.ga4.error || traffic?.searchConsole.error) && (
            <p className="text-sm text-amber-800">
              {traffic.ga4.error || traffic.searchConsole.error}
            </p>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title={label("topPages")}>
              {(traffic?.ga4.topPages || []).length === 0 ? (
                <Empty text={label("noTrafficData")} />
              ) : (
                <ul className="divide-y divide-brand-champagne/10">
                  {traffic!.ga4.topPages.map((p) => (
                    <li
                      key={p.path}
                      className="flex justify-between gap-3 py-2 text-sm"
                    >
                      <span className="truncate">{p.path}</span>
                      <span className="shrink-0 text-brand-champagne">
                        {formatNumber(p.pageViews)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title={label("topQueries")}>
              {(traffic?.searchConsole.topQueries || []).length === 0 ? (
                <Empty text={label("noTrafficData")} />
              ) : (
                <ul className="divide-y divide-brand-champagne/10">
                  {traffic!.searchConsole.topQueries.map((q) => (
                    <li
                      key={q.query}
                      className="flex justify-between gap-3 py-2 text-sm"
                    >
                      <span className="truncate">{q.query}</span>
                      <span className="shrink-0 text-brand-champagne">
                        {formatNumber(q.clicks)} · pos {q.position}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
          {(traffic?.integrations || []).map((item) =>
            item.status !== "connected" ? (
              <p key={item.id} className="text-xs text-brand-champagne">
                {item.name}: {label("missingEnv")} {item.missing.join(", ")}
              </p>
            ) : null
          )}
        </div>
      )}

      {tab === "ads" && (
        <div className="space-y-6">
          {!adsApi?.googleAds.connected && !adsApi?.metaAds.connected ? (
            <ConnectPlaceholder
              icon={Megaphone}
              title={label("adsTitle")}
              body={label("adsBody")}
              sources={["Google Ads", "Meta Ads"]}
              compact
            />
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi
              label={label("kpi.adSpend")}
              value={formatMoney(adsApi?.totals.spend ?? 0)}
            />
            <Kpi
              label={label("metric.clicks")}
              value={formatNumber(adsApi?.totals.clicks ?? 0)}
            />
            <Kpi
              label={label("metric.impressions")}
              value={formatNumber(adsApi?.totals.impressions ?? 0)}
            />
            <Kpi
              label={label("channel.GOOGLE_ADS")}
              value={formatMoney(
                adsApi?.googleAds.connected
                  ? adsApi.googleAds.spend
                  : adsApi?.manualSpend.GOOGLE_ADS || adTotals.GOOGLE_ADS?.spend || 0
              )}
            />
          </div>
          {(adsApi?.googleAds.error || adsApi?.metaAds.error) && (
            <p className="text-sm text-amber-800">
              {adsApi.googleAds.error || adsApi.metaAds.error}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {PERFORMANCE_ADS_CHANNELS.map((ch) => {
              const live =
                ch === "GOOGLE_ADS"
                  ? adsApi?.googleAds
                  : adsApi?.metaAds;
              const spend = live?.connected
                ? live.spend
                : adsApi?.manualSpend?.[ch] || adTotals[ch]?.spend || 0;
              return (
                <div
                  key={ch}
                  className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]"
                >
                  <p className="text-sm font-semibold text-[#211f1c] dark:text-white">
                    {label(`channel.${ch}`)}
                    <span className="ml-2 text-[10px] font-normal text-brand-champagne">
                      {live?.connected ? label("connected") : label("manualHint")}
                    </span>
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-pink-900">
                    {formatMoney(spend)}
                  </p>
                  <p className="text-xs text-brand-champagne">{label("kpi.adSpend")}</p>
                </div>
              );
            })}
          </div>
          {(adsApi?.googleAds.campaigns?.length || 0) > 0 && (
            <Panel title={label("googleCampaigns")}>
              <ul className="divide-y divide-brand-champagne/10">
                {adsApi!.googleAds.campaigns.slice(0, 10).map((c) => (
                  <li
                    key={c.name}
                    className="flex justify-between gap-3 py-2 text-sm"
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="text-brand-champagne">
                      {formatMoney(c.spend)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {(adsApi?.metaAds.campaigns?.length || 0) > 0 && (
            <Panel title={label("metaCampaigns")}>
              <ul className="divide-y divide-brand-champagne/10">
                {adsApi!.metaAds.campaigns.slice(0, 10).map((c) => (
                  <li
                    key={c.name}
                    className="flex justify-between gap-3 py-2 text-sm"
                  >
                    <span className="truncate">{c.name}</span>
                    <span className="text-brand-champagne">
                      {formatMoney(c.spend)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <MetricForm
            form={metricForm}
            setForm={setMetricForm}
            channels={[...PERFORMANCE_ADS_CHANNELS]}
            onSubmit={saveMetric}
            saving={savingMetric}
            label={label}
          />
          <MetricTable
            metrics={adMetrics}
            onDelete={deleteMetric}
            label={label}
          />
        </div>
      )}

      {tab === "content" && (
        <div className="space-y-4">
          {!contentConnected ? (
            <ConnectPlaceholder
              icon={BookOpen}
              title={label("contentTitle")}
              body={label("contentBody")}
              sources={["GA4"]}
              compact
            />
          ) : (
            <Kpi
              label={label("kpi.blogViews")}
              value={formatNumber(contentTotalViews)}
              hint={label("apiHint")}
            />
          )}
          <Panel title={label("publishedPosts")}>
            {posts.length === 0 ? (
              <Empty text={label("noPosts")} />
            ) : (
              <ul className="divide-y divide-brand-champagne/10">
                {posts.map((p) => (
                  <li
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#211f1c] dark:text-white">
                        {p.title}
                      </p>
                      <p className="text-xs text-brand-champagne">
                        {formatDate(p.publishedAt)} ·{" "}
                        {p.views != null
                          ? `${formatNumber(p.views)} ${label("metric.views").toLowerCase()}`
                          : label("viewsPending")}
                      </p>
                    </div>
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-pink-900"
                    >
                      {label("openPost")}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {tab === "social" && (
        <div className="space-y-6">
          {!(
            socialApi?.instagram?.connected ||
            socialApi?.facebook?.connected ||
            socialApi?.linkedin?.connected ||
            socialApi?.tiktok?.connected
          ) ? (
            <ConnectPlaceholder
              icon={Share2}
              title={label("socialTitle")}
              body={label("socialBody")}
              sources={["Instagram", "Facebook", "LinkedIn", "TikTok"]}
              compact
            />
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PERFORMANCE_SOCIAL_CHANNELS.map((ch) => {
              const live = socialApi?.channels?.[ch];
              const followers =
                live?.followers ?? socialTotals[ch]?.followers ?? null;
              const reach = live?.reach ?? socialTotals[ch]?.reach ?? null;
              const source = live?.source || (socialTotals[ch] ? "manual" : "none");
              return (
                <div
                  key={ch}
                  className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]"
                >
                  <div className="mb-2 flex items-center justify-between gap-2 text-brand-champagne">
                    <div className="flex items-center gap-2">
                      <Share2 className="h-4 w-4" />
                      <span className="text-xs font-semibold uppercase tracking-wide">
                        {label(`channel.${ch}`)}
                      </span>
                    </div>
                    <span className="text-[10px]">
                      {source === "api"
                        ? label("connected")
                        : source === "manual"
                          ? label("manualHint")
                          : label("notConnected")}
                    </span>
                  </div>
                  <p className="text-xl font-semibold text-[#211f1c] dark:text-white">
                    {formatNumber(followers)}
                  </p>
                  <p className="text-xs text-brand-champagne">
                    {label("metric.followers")}
                  </p>
                  <p className="mt-2 text-sm text-brand-champagne">
                    {label("metric.reach")}: {formatNumber(reach)}
                  </p>
                </div>
              );
            })}
          </div>
          {(socialApi?.errors &&
            Object.values(socialApi.errors).some(Boolean)) && (
            <p className="text-sm text-amber-800">
              {Object.values(socialApi.errors || {})
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {(socialApi?.integrations || []).map((item) =>
            item.status !== "connected" ? (
              <p key={item.id} className="text-xs text-brand-champagne">
                {item.name}: {label("missingEnv")} {item.missing.join(", ")}
              </p>
            ) : null
          )}
          <Panel title={label("csvImportTitle")}>
            <p className="mb-3 text-sm text-brand-champagne">
              {label("csvImportBody")}
            </p>
            <p className="mb-3 font-mono text-[11px] text-brand-champagne/80">
              {socialApi?.csvHint ||
                "channel,metricKey,value,periodStart,periodEnd,notes"}
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                disabled={importingCsv}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void importCsv(file);
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                disabled={importingCsv}
                className="bg-pink-900 text-white hover:bg-pink-950"
                onClick={(e) => {
                  const input = (e.currentTarget.parentElement?.querySelector(
                    'input[type="file"]'
                  ) as HTMLInputElement | null);
                  input?.click();
                }}
              >
                {importingCsv ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                {label("csvUpload")}
              </Button>
            </label>
          </Panel>
          <MetricForm
            form={metricForm}
            setForm={setMetricForm}
            channels={[...PERFORMANCE_SOCIAL_CHANNELS]}
            onSubmit={saveMetric}
            saving={savingMetric}
            label={label}
          />
          <MetricTable
            metrics={socialMetrics}
            onDelete={deleteMetric}
            label={label}
          />
        </div>
      )}

      {tab === "goals" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <form
            onSubmit={saveGoal}
            className="space-y-3 rounded-md border border-brand-champagne/20 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#211f1c] lg:col-span-2"
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-champagne">
              <Target className="h-4 w-4" />
              {editingGoalId ? label("editGoal") : label("newGoal")}
            </h2>
            <Field label={label("goalName")}>
              <Input
                required
                value={goalForm.name}
                onChange={(e) =>
                  setGoalForm((f) => ({ ...f, name: e.target.value }))
                }
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={label("goalCategory")}>
                <select
                  className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:bg-white/5"
                  value={goalForm.category}
                  onChange={(e) =>
                    setGoalForm((f) => ({ ...f, category: e.target.value }))
                  }
                >
                  {PERFORMANCE_GOAL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {label(`category.${c}`)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={label("goalUnit")}>
                <select
                  className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:bg-white/5"
                  value={goalForm.unit}
                  onChange={(e) =>
                    setGoalForm((f) => ({ ...f, unit: e.target.value }))
                  }
                >
                  {PERFORMANCE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Field label={label("startDate")}>
                <Input
                  type="date"
                  required
                  value={goalForm.startDate}
                  onChange={(e) =>
                    setGoalForm((f) => ({ ...f, startDate: e.target.value }))
                  }
                />
              </Field>
              <Field label={label("endDate")}>
                <Input
                  type="date"
                  required
                  value={goalForm.endDate}
                  onChange={(e) =>
                    setGoalForm((f) => ({ ...f, endDate: e.target.value }))
                  }
                />
              </Field>
            </div>
            <Field label={label("owner")}>
              <select
                className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:bg-white/5"
                value={goalForm.ownerId}
                onChange={(e) =>
                  setGoalForm((f) => ({ ...f, ownerId: e.target.value }))
                }
              >
                <option value="">{label("noOwner")}</option>
                {admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name || a.email}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label={label("target")}>
                <Input
                  type="number"
                  required
                  min={0}
                  step="any"
                  value={goalForm.targetValue}
                  onChange={(e) =>
                    setGoalForm((f) => ({ ...f, targetValue: e.target.value }))
                  }
                />
              </Field>
              <Field label={label("current")}>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={goalForm.currentValue}
                  onChange={(e) =>
                    setGoalForm((f) => ({ ...f, currentValue: e.target.value }))
                  }
                />
              </Field>
            </div>
            <Field label={label("connectedSources")}>
              <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto rounded-md border border-brand-champagne/20 p-2">
                {PERFORMANCE_DATA_SOURCES.map((s) => {
                  const on = goalForm.connectedSources.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        setGoalForm((f) => ({
                          ...f,
                          connectedSources: on
                            ? f.connectedSources.filter((x) => x !== s)
                            : [...f.connectedSources, s],
                        }))
                      }
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px]",
                        on
                          ? "bg-pink-900 text-white"
                          : "bg-[#f4f0eb] text-brand-champagne"
                      )}
                    >
                      {label(`source.${s}`)}
                    </button>
                  );
                })}
              </div>
            </Field>
            <Field label={label("notes")}>
              <Textarea
                rows={3}
                value={goalForm.notes}
                onChange={(e) =>
                  setGoalForm((f) => ({ ...f, notes: e.target.value }))
                }
              />
            </Field>
            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={savingGoal}
                className="bg-pink-900 text-white hover:bg-pink-950"
              >
                {savingGoal ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                {editingGoalId ? label("saveGoal") : label("createGoal")}
              </Button>
              {editingGoalId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingGoalId(null);
                    setGoalForm(emptyGoalForm());
                  }}
                >
                  {label("cancel")}
                </Button>
              )}
            </div>
          </form>

          <div className="space-y-3 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-brand-champagne">{label("goalAutoHint")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={syncingGoals || goals.length === 0}
                onClick={() => void syncGoalsFromSources()}
              >
                {syncingGoals ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-3.5 w-3.5" />
                )}
                {label("syncGoals")}
              </Button>
            </div>
            {goals.length === 0 ? (
              <Empty text={label("noGoals")} />
            ) : (
              goals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-md border border-brand-champagne/20 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#211f1c]"
                >
                  <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-[#211f1c] dark:text-white">
                        {g.name}
                      </h3>
                      <p className="text-xs text-brand-champagne">
                        {label(`category.${g.category}`)} · {formatDate(g.startDate)} →{" "}
                        {formatDate(g.endDate)}
                        {g.owner
                          ? ` · ${g.owner.name || g.owner.email}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                          statusTone(g.status)
                        )}
                      >
                        {label(`status.${g.status}`)}
                      </span>
                      {g.currentSource === "auto" ? (
                        <span className="text-[10px] text-pink-900">
                          {label("autoCurrent")}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="mb-2 h-2 overflow-hidden rounded-full bg-[#f4f0eb]">
                    <div
                      className="h-full rounded-full bg-pink-900"
                      style={{ width: `${Math.min(g.percent, 100)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-brand-champagne">
                      {formatPercent(g.percent)} · {g.currentValue} / {g.targetValue}{" "}
                      {g.unit}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startEditGoal(g)}
                      >
                        {label("edit")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void deleteGoal(g.id)}
                        className="text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {g.connectedSources?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {g.connectedSources.map((s) => (
                        <span
                          key={s}
                          className="rounded-full bg-[#f4f0eb] px-2 py-0.5 text-[10px] text-brand-champagne"
                        >
                          {label(`source.${s}`)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MiniSpark({ data }: { data: number[] }) {
  const series = data.length > 1 ? data : [data[0] || 0, data[0] || 0];
  const max = Math.max(...series, 0);
  const min = Math.min(...series, 0);
  const range = max - min || 1;
  const w = 72;
  const h = 28;
  const pts = series
    .map((v, i) => {
      const x = series.length === 1 ? w / 2 : (i / (series.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 text-pink-900 dark:text-brand-sweet-bianca"
      aria-hidden
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
      />
    </svg>
  );
}

function Kpi({
  label,
  value,
  trend,
  hint,
}: {
  label: string;
  value: string;
  trend?: string;
  hint?: string;
}) {
  return (
    <div className="rounded-md border border-brand-champagne/20 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#211f1c]">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-champagne">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-[#211f1c] dark:text-white">
        {value}
      </p>
      {trend ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-brand-champagne">
          <TrendingUp className="h-3 w-3" />
          {trend}
        </p>
      ) : null}
      {hint ? <p className="mt-1 text-[11px] text-brand-champagne/80">{hint}</p> : null}
    </div>
  );
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-brand-champagne/20 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#211f1c]">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-champagne">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-6 text-center text-sm text-brand-champagne">{text}</p>;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-brand-champagne">{label}</span>
      {children}
    </label>
  );
}

function ConnectPlaceholder({
  icon: Icon,
  title,
  body,
  sources,
  compact,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  sources: string[];
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-md border border-dashed border-brand-champagne/40 bg-[#faf8f6] p-6 dark:bg-white/[0.03]",
        !compact && "py-12 text-center"
      )}
    >
      <div
        className={cn(
          "flex gap-3",
          compact ? "items-start" : "flex-col items-center"
        )}
      >
        <Icon className="h-8 w-8 text-brand-champagne" />
        <div className={cn(!compact && "max-w-lg")}>
          <h2 className="text-lg font-semibold text-[#211f1c] dark:text-white">
            {title}
          </h2>
          <p className="mt-1 text-sm text-brand-champagne">{body}</p>
          <p className="mt-3 text-xs font-medium uppercase tracking-wide text-pink-900">
            {sources.join(" · ")}
          </p>
        </div>
      </div>
    </div>
  );
}

function MetricForm({
  form,
  setForm,
  channels,
  onSubmit,
  saving,
  label,
}: {
  form: ReturnType<typeof emptyMetricForm>;
  setForm: React.Dispatch<React.SetStateAction<ReturnType<typeof emptyMetricForm>>>;
  channels: string[];
  onSubmit: (e: React.FormEvent) => void;
  saving: boolean;
  label: (k: string) => string;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="grid gap-3 rounded-md border border-brand-champagne/20 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-white/10 dark:bg-[#211f1c]"
    >
      <Field label={label("channelLabel")}>
        <select
          className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:bg-white/5"
          value={form.channel}
          onChange={(e) => setForm((f) => ({ ...f, channel: e.target.value }))}
        >
          {channels.map((c) => (
            <option key={c} value={c}>
              {label(`channel.${c}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={label("metricKey")}>
        <select
          className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm dark:bg-white/5"
          value={form.metricKey}
          onChange={(e) => setForm((f) => ({ ...f, metricKey: e.target.value }))}
        >
          {PERFORMANCE_METRIC_KEYS.map((k) => (
            <option key={k} value={k}>
              {label(`metric.${k}`)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={label("value")}>
        <Input
          type="number"
          required
          step="any"
          value={form.value}
          onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
        />
      </Field>
      <Field label={label("startDate")}>
        <Input
          type="date"
          required
          value={form.periodStart}
          onChange={(e) =>
            setForm((f) => ({ ...f, periodStart: e.target.value }))
          }
        />
      </Field>
      <Field label={label("endDate")}>
        <Input
          type="date"
          required
          value={form.periodEnd}
          onChange={(e) => setForm((f) => ({ ...f, periodEnd: e.target.value }))}
        />
      </Field>
      <div className="flex items-end">
        <Button
          type="submit"
          disabled={saving}
          className="w-full bg-pink-900 text-white hover:bg-pink-950"
        >
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Plus className="mr-2 h-4 w-4" />
          )}
          {label("addMetric")}
        </Button>
      </div>
    </form>
  );
}

function MetricTable({
  metrics,
  onDelete,
  label,
}: {
  metrics: Metric[];
  onDelete: (id: string) => void;
  label: (k: string) => string;
}) {
  if (metrics.length === 0) {
    return <Empty text={label("noMetrics")} />;
  }
  return (
    <div className="overflow-x-auto rounded-md border border-brand-champagne/20 bg-white dark:border-white/10 dark:bg-[#211f1c]">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-[#f7f5f2] text-xs uppercase tracking-wide text-brand-champagne dark:bg-white/[0.03]">
          <tr>
            <th className="px-3 py-2">{label("channelLabel")}</th>
            <th className="px-3 py-2">{label("metricKey")}</th>
            <th className="px-3 py-2">{label("value")}</th>
            <th className="px-3 py-2">{label("period")}</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {metrics.map((m) => (
            <tr key={m.id} className="border-t border-brand-champagne/10">
              <td className="px-3 py-2">{label(`channel.${m.channel}`)}</td>
              <td className="px-3 py-2">{label(`metric.${m.metricKey}`)}</td>
              <td className="px-3 py-2">{formatNumber(m.value)}</td>
              <td className="px-3 py-2 text-brand-champagne">
                {formatDate(m.periodStart)} → {formatDate(m.periodEnd)}
              </td>
              <td className="px-3 py-2 text-right">
                <button
                  type="button"
                  onClick={() => onDelete(m.id)}
                  className="text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
