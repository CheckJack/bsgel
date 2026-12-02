"use client";

export const dynamic = "force-dynamic";

import {
  Fragment,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  DollarSign,
  Download,
  Loader2,
  Package,
  RefreshCw,
  ShoppingCart,
  Users,
  Bell,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { KPICard } from "@/components/admin/kpi-card";
import { useLanguage } from "@/contexts/language-context";
import { handleApiError, toast } from "@/lib/utils";
import { cn } from "@/lib/utils";

type AnalyticsData = {
  dateRange: { start: string; end: string };
  kpis: {
    paidRevenue: number;
    awaitingRevenue: number;
    paidOrders: number;
    awaitingOrders: number;
    cancelledOrders: number;
    totalOrders: number;
    averageOrderValue: number;
    newCustomers: number;
    uniqueBuyers: number;
    repeatBuyers: number;
    repeatBuyerRate: number;
    revenueTrend: number;
    ordersTrend: number;
    customersTrend: number;
    pendingCertifications: number;
    approvedProfessionals: number;
    lowStockCount: number;
    waitlistPeople: number;
  };
  queues: {
    awaitingPayments: Array<{
      id: string;
      total: number;
      method: string | null;
      createdAt: string;
      customerName: string | null;
      customerEmail: string | null;
    }>;
    pendingCertifications: Array<{
      id: string;
      name: string | null;
      email: string;
      certificationName: string | null;
      updatedAt: string;
    }>;
    lowStock: Array<{
      id: string;
      name: string;
      stockQuantity: number;
      outOfStock: boolean;
      category: string | null;
    }>;
    backInStockWaitlist: Array<{
      productId: string;
      productName: string;
      waiting: number;
      waiters: Array<{
        userId: string;
        name: string | null;
        email: string;
        createdAt: string;
      }>;
    }>;
  };
  revenueTimeSeries: Array<{ date: string; revenue: number }>;
  ordersTimeSeries: Array<{ date: string; orders: number }>;
  orderStatusBreakdown: Record<string, number>;
  revenueByStatus: Record<string, number>;
  paymentMethodBreakdown: Record<string, { count: number; revenue: number }>;
  revenueByCategory: Array<{ name: string; revenue: number }>;
  topProducts: Array<{
    id: string;
    name: string;
    revenue: number;
    quantity: number;
    category: string | null;
  }>;
  zeroSalesProducts: Array<{
    id: string;
    name: string;
    category: string | null;
  }>;
  topCustomers: Array<{
    id: string;
    name: string | null;
    email: string | null;
    orders: number;
    spent: number;
  }>;
};

type AnalyticsTab =
  | "overview"
  | "action"
  | "waitlist"
  | "sales"
  | "catalog"
  | "customers";

const ANALYTICS_TABS: AnalyticsTab[] = [
  "overview",
  "action",
  "waitlist",
  "sales",
  "catalog",
  "customers",
];

const COLORS = ["#857D71", "#6B1839", "#EED9DE", "#c4b5a0", "#b45309", "#047857"];

const cardClass =
  "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]";

function Trend({ value }: { value: number }) {
  if (!value) return <span className="text-xs text-brand-champagne dark:text-white/40">—</span>;
  const up = value > 0;
  return (
    <span className={cn("text-xs font-medium", up ? "text-emerald-600" : "text-red-600")}>
      {up ? "+" : ""}
      {value.toFixed(1)}%
    </span>
  );
}

function AnalyticsLoadingFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-pink-900" />
    </div>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<AnalyticsLoadingFallback />}>
      <AnalyticsPageContent />
    </Suspense>
  );
}

function AnalyticsPageContent() {
  const { t, language } = useLanguage();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [expandedWaitlistProductId, setExpandedWaitlistProductId] = useState<
    string | null
  >(null);
  const locale = language === "pt" ? "pt-PT" : "en-GB";

  const tabParam = searchParams.get("tab");
  const activeTab: AnalyticsTab = ANALYTICS_TABS.includes(tabParam as AnalyticsTab)
    ? (tabParam as AnalyticsTab)
    : "overview";

  const setTab = (tab: AnalyticsTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "overview") params.delete("tab");
    else params.set("tab", tab);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const chartColors = useMemo(
    () => ({
      grid: isDark ? "rgba(255,255,255,0.08)" : "#e8e4df",
      axis: isDark ? "rgba(255,255,255,0.35)" : "#857D71",
      axisLine: isDark ? "rgba(255,255,255,0.12)" : "#ddd6ce",
      revenue: isDark ? "#EED9DE" : "#857D71",
      orders: "#6B1839",
      category: isDark ? "#EED9DE" : "#857D71",
      tooltipBg: isDark ? "#211f1c" : "#fff",
      tooltipBorder: isDark ? "rgba(255,255,255,0.12)" : "#e8e4df",
    }),
    [isDark]
  );

  const formatCurrency = (value: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(value);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" });

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const paymentLabel = (method: string | null) => {
    switch (method) {
      case "STRIPE_CARD":
        return t("admin.analytics.payCard");
      case "STRIPE_KLARNA":
        return t("admin.analytics.payKlarna");
      case "MBWAY":
        return t("admin.analytics.payMbway");
      case "BANK_TRANSFER":
        return t("admin.analytics.payBank");
      default:
        return method || "—";
    }
  };

  const statusLabel = (status: string) => {
    const key = `admin.analytics.status.${status}` as const;
    const translated = t(key);
    return translated === key ? status : translated;
  };

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/analytics?period=${period}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw { response, error: errorData.error };
      }
      setData(await response.json());
    } catch (err) {
      handleApiError(err, "load analytics data");
    } finally {
      setIsLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const exportToCSV = () => {
    if (!data) {
      toast(t("admin.analytics.noDataExport"), "warning");
      return;
    }
    const rows = [
      "Metric,Value",
      `Paid Revenue,${data.kpis.paidRevenue}`,
      `Awaiting Revenue,${data.kpis.awaitingRevenue}`,
      `Paid Orders,${data.kpis.paidOrders}`,
      `Awaiting Orders,${data.kpis.awaitingOrders}`,
      `AOV,${data.kpis.averageOrderValue}`,
      `New Customers,${data.kpis.newCustomers}`,
      "",
      "Product,Category,Qty,Revenue",
      ...data.topProducts.map(
        (p) =>
          `"${p.name.replace(/"/g, '""')}",${p.category || ""},${p.quantity},${p.revenue}`
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ecommerce-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast(t("admin.analytics.exportSuccess"), "success");
  };

  if (isLoading && !data) {
    return <AnalyticsLoadingFallback />;
  }

  if (!data) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
        <p className="text-sm text-brand-champagne">{t("admin.analytics.loadFailed")}</p>
        <Button type="button" onClick={() => void fetchAnalytics()}>
          {t("admin.analytics.retry")}
        </Button>
      </div>
    );
  }

  const revenueChartData = data.revenueTimeSeries.map((item) => ({
    date: formatDate(item.date),
    revenue: item.revenue,
  }));
  const ordersChartData = data.ordersTimeSeries.map((item) => ({
    date: formatDate(item.date),
    orders: item.orders,
  }));
  const orderStatusData = Object.entries(data.orderStatusBreakdown).map(([status, value]) => ({
    name: statusLabel(status),
    value,
  }));
  const totalStatusOrders = orderStatusData.reduce((sum, row) => sum + row.value, 0);

  const categoryChartData = (() => {
    const sorted = [...data.revenueByCategory].sort((a, b) => b.revenue - a.revenue);
    if (sorted.length <= 8) return sorted;
    const top = sorted.slice(0, 8);
    const otherRevenue = sorted.slice(8).reduce((sum, row) => sum + row.revenue, 0);
    return [...top, { name: "Other", revenue: otherRevenue }];
  })();

  const actionCount =
    data.queues.awaitingPayments.length +
    data.kpis.pendingCertifications +
    data.kpis.lowStockCount;
  const waitlistCount = data.kpis.waitlistPeople;
  const waitlistProducts = data.queues.backInStockWaitlist.length;

  const awaitingGraph =
    data.queues.awaitingPayments.length > 0
      ? data.queues.awaitingPayments.map((o) => o.total)
      : [0, 0];
  const certGraph = [
    Math.max(data.kpis.approvedProfessionals, 0),
    Math.max(data.kpis.pendingCertifications, 0),
  ];
  const stockGraph =
    data.queues.lowStock.length > 0
      ? data.queues.lowStock.map((p) =>
          p.outOfStock || p.stockQuantity <= 0 ? 0 : p.stockQuantity
        )
      : [0, 0];
  const waitlistGraph =
    data.queues.backInStockWaitlist.length > 0
      ? data.queues.backInStockWaitlist.map((w) => w.waiting)
      : [0, 0];

  const paidMethodTotal = Object.values(data.paymentMethodBreakdown).reduce(
    (sum, row) => sum + row.count,
    0
  );

  const tabLabels: Record<AnalyticsTab, string> = {
    overview: t("admin.analytics.tabOverview"),
    action: t("admin.analytics.tabAction"),
    waitlist: t("admin.analytics.tabWaitlist"),
    sales: t("admin.analytics.tabSales"),
    catalog: t("admin.analytics.tabCatalog"),
    customers: t("admin.analytics.tabCustomers"),
  };

  const tooltipStyle = {
    backgroundColor: chartColors.tooltipBg,
    border: `1px solid ${chartColors.tooltipBorder}`,
    borderRadius: 8,
    color: isDark ? "#fff" : "#211f1c",
  };

  const actionOpsCards = (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <KPICard
        href="/admin/orders?status=PENDING"
        title={t("admin.analytics.awaitingPayment")}
        value={String(data.queues.awaitingPayments.length)}
        subtitle={formatCurrency(data.kpis.awaitingRevenue)}
        trend={null}
        icon={<Clock className="h-5 w-5" />}
        accent="champagne"
        graphData={awaitingGraph}
      />
      <KPICard
        href="/admin/customers?filter=pending"
        title={t("admin.analytics.pendingCerts")}
        value={String(data.kpis.pendingCertifications)}
        subtitle={t("admin.analytics.approvedPros", {
          count: String(data.kpis.approvedProfessionals),
        })}
        trend={null}
        icon={<BadgeCheck className="h-5 w-5" />}
        accent="bianca"
        graphData={certGraph}
      />
      <KPICard
        href="/admin/stock?urgent=true"
        title={t("admin.analytics.lowStock")}
        value={String(data.kpis.lowStockCount)}
        subtitle={t("admin.analytics.skus")}
        trend={null}
        icon={<AlertTriangle className="h-5 w-5" />}
        accent="pink"
        graphData={stockGraph}
      />
    </div>
  );

  const waitlistKpiCard = (
    <KPICard
      href="/admin/stock"
      title={t("admin.analytics.waitlist")}
      value={String(waitlistCount)}
      subtitle={t("admin.analytics.waitlistProductsHint", {
        count: String(waitlistProducts),
      })}
      trend={null}
      icon={<Bell className="h-5 w-5" />}
      accent="black"
      graphData={waitlistGraph}
    />
  );

  return (
    <div className="space-y-5 pb-10 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.analytics.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.analytics.subtitle")} · {formatDate(data.dateRange.start)} –{" "}
            {formatDate(data.dateRange.end)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] dark:border-white/10 dark:bg-white/5 dark:text-white"
          >
            <option value="7">{t("admin.analytics.period7")}</option>
            <option value="30">{t("admin.analytics.period30")}</option>
            <option value="90">{t("admin.analytics.period90")}</option>
            <option value="365">{t("admin.analytics.period365")}</option>
          </select>
          <Button type="button" variant="outline" onClick={exportToCSV} className="gap-2">
            <Download className="h-4 w-4" />
            CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void fetchAnalytics()}
            title={t("admin.analytics.refresh")}
          >
            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
          </Button>
        </div>
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <div
          role="tablist"
          aria-label={t("admin.analytics.title")}
          className="inline-flex min-w-full gap-1 border-b border-brand-champagne/15 dark:border-white/10 sm:min-w-0"
        >
          {ANALYTICS_TABS.map((tab) => {
            const selected = activeTab === tab;
            const badgeCount =
              tab === "action"
                ? actionCount
                : tab === "waitlist"
                ? waitlistCount
                : 0;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(tab)}
                className={cn(
                  "relative shrink-0 px-3 py-2.5 text-sm font-medium transition-colors sm:px-4",
                  selected
                    ? "text-pink-900 dark:text-brand-sweet-bianca"
                    : "text-brand-champagne hover:text-[#211f1c] dark:text-white/45 dark:hover:text-white"
                )}
              >
                <span className="inline-flex items-center gap-2">
                  {tabLabels[tab]}
                  {badgeCount > 0 ? (
                    <span className="rounded-full bg-pink-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white dark:bg-brand-sweet-bianca dark:text-pink-900">
                      {badgeCount > 99 ? "99+" : badgeCount}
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

      {activeTab === "overview" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          {actionCount > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-brand-champagne dark:text-white/45">
                  {t("admin.analytics.needsAttention")}
                </h2>
                <button
                  type="button"
                  onClick={() => setTab("action")}
                  className="text-xs font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
                >
                  {t("admin.analytics.tabAction")} →
                </button>
              </div>
              {actionOpsCards}
            </section>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              title={t("admin.analytics.paidRevenue")}
              value={formatCurrency(data.kpis.paidRevenue)}
              trend={data.kpis.revenueTrend}
              icon={<DollarSign className="h-5 w-5" />}
            />
            <Kpi
              title={t("admin.analytics.paidOrders")}
              value={String(data.kpis.paidOrders)}
              trend={data.kpis.ordersTrend}
              icon={<ShoppingCart className="h-5 w-5" />}
            />
            <Kpi
              title={t("admin.analytics.avgOrderValue")}
              value={formatCurrency(data.kpis.averageOrderValue)}
              trend={0}
              icon={<Package className="h-5 w-5" />}
            />
            <Kpi
              title={t("admin.analytics.newCustomers")}
              value={String(data.kpis.newCustomers)}
              trend={data.kpis.customersTrend}
              icon={<Users className="h-5 w-5" />}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <MiniStat
              label={t("admin.analytics.uniqueBuyers")}
              value={String(data.kpis.uniqueBuyers)}
            />
            <MiniStat
              label={t("admin.analytics.repeatBuyers")}
              value={`${data.kpis.repeatBuyers} (${data.kpis.repeatBuyerRate.toFixed(0)}%)`}
            />
            <MiniStat
              label={t("admin.analytics.cancelledOrders")}
              value={String(data.kpis.cancelledOrders)}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="text-base">{t("admin.analytics.revenueOverTime")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      tickFormatter={(v) => `€${v}`}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={tooltipStyle} />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke={chartColors.revenue}
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="text-base">{t("admin.analytics.ordersOverTime")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={ordersChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      allowDecimals={false}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="orders" fill={chartColors.orders} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "action" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand-champagne dark:text-white/45">
              {t("admin.analytics.needsAttention")}
            </h2>
            {actionCount === 0 ? (
              <Card className={cardClass}>
                <CardContent className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                  <CheckCircle2 className="h-8 w-8 text-pink-900 dark:text-brand-sweet-bianca" />
                  <p className="text-base font-medium text-[#211f1c] dark:text-white">
                    {t("admin.analytics.actionAllClear")}
                  </p>
                  <p className="max-w-md text-sm text-brand-champagne dark:text-white/50">
                    {t("admin.analytics.actionAllClearHint")}
                  </p>
                </CardContent>
              </Card>
            ) : (
              actionOpsCards
            )}
          </section>

          {actionCount > 0 && (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                <DataTable
                  title={t("admin.analytics.awaitingPaymentList")}
                  empty={t("admin.analytics.emptyQueue")}
                  headers={[
                    t("admin.analytics.colOrder"),
                    t("admin.analytics.colCustomer"),
                    t("admin.analytics.colMethod"),
                    t("admin.analytics.colTotal"),
                  ]}
                  rows={data.queues.awaitingPayments.map((o) => [
                    <Link
                      key="id"
                      href={`/admin/orders/${o.id}`}
                      className="font-medium text-brand-champagne-dark hover:underline dark:text-brand-sweet-bianca"
                    >
                      #{o.id.slice(0, 8)}
                    </Link>,
                    <span key="c">{o.customerName || o.customerEmail || "—"}</span>,
                    <span key="m">{paymentLabel(o.method)}</span>,
                    <span key="t" className="font-medium">
                      {formatCurrency(o.total)}
                    </span>,
                  ])}
                />
                <DataTable
                  title={t("admin.analytics.pendingCertList")}
                  empty={t("admin.analytics.emptyQueue")}
                  headers={[
                    t("admin.analytics.colCustomer"),
                    t("admin.analytics.colCertification"),
                    t("admin.analytics.colUpdated"),
                  ]}
                  rows={data.queues.pendingCertifications.map((u) => [
                    <Link
                      key="c"
                      href={`/admin/customers?userId=${u.id}&filter=pending`}
                      className="font-medium text-brand-champagne-dark hover:underline dark:text-brand-sweet-bianca"
                    >
                      {u.name || u.email}
                    </Link>,
                    <span key="cert">{u.certificationName || "—"}</span>,
                    <span key="d">{formatDateTime(u.updatedAt)}</span>,
                  ])}
                />
              </div>

              <DataTable
                title={t("admin.analytics.lowStockList")}
                empty={t("admin.analytics.emptyQueue")}
                headers={[
                  t("admin.analytics.colProduct"),
                  t("admin.analytics.colCategory"),
                  t("admin.analytics.colStock"),
                ]}
                rows={data.queues.lowStock.map((p) => [
                  <Link
                    key="p"
                    href={`/admin/products/${p.id}`}
                    className="font-medium hover:underline"
                  >
                    {p.name}
                  </Link>,
                  <span key="c">
                    {p.category || t("admin.analytics.uncategorized")}
                  </span>,
                  <span
                    key="s"
                    className={cn(
                      "font-medium",
                      p.outOfStock || p.stockQuantity <= 0
                        ? "text-red-600 dark:text-red-300"
                        : "text-amber-600 dark:text-amber-300"
                    )}
                  >
                    {p.outOfStock || p.stockQuantity <= 0
                      ? t("admin.analytics.outOfStock")
                      : p.stockQuantity}
                  </span>,
                ])}
              />
            </>
          )}
        </div>
      )}

      {activeTab === "waitlist" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {waitlistKpiCard}
            <MiniStat
              label={t("admin.analytics.waitlistProducts")}
              value={String(waitlistProducts)}
            />
            <MiniStat
              label={t("admin.analytics.peopleWaiting")}
              value={String(waitlistCount)}
            />
          </div>

          {waitlistCount === 0 ? (
            <Card className={cardClass}>
              <CardContent className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <CheckCircle2 className="h-8 w-8 text-pink-900 dark:text-brand-sweet-bianca" />
                <p className="text-base font-medium text-[#211f1c] dark:text-white">
                  {t("admin.analytics.waitlistAllClear")}
                </p>
                <p className="max-w-md text-sm text-brand-champagne dark:text-white/50">
                  {t("admin.analytics.waitlistAllClearHint")}
                </p>
              </CardContent>
            </Card>
          ) : (
            <WaitlistTable
              title={t("admin.analytics.waitlistList")}
              empty={t("admin.analytics.emptyQueue")}
              hint={t("admin.analytics.waitlistClickHint")}
              productHeader={t("admin.analytics.colProduct")}
              waitingHeader={t("admin.analytics.colWaiting")}
              customerHeader={t("admin.analytics.colCustomer")}
              emailHeader={t("admin.analytics.colEmail")}
              sinceHeader={t("admin.analytics.colSince")}
              noWaiters={t("admin.analytics.noWaiters")}
              items={data.queues.backInStockWaitlist}
              expandedProductId={expandedWaitlistProductId}
              onToggle={(productId) =>
                setExpandedWaitlistProductId((prev) =>
                  prev === productId ? null : productId
                )
              }
              formatDateTime={formatDateTime}
            />
          )}
        </div>
      )}

      {activeTab === "sales" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="text-base">{t("admin.analytics.revenueOverTime")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={320}>
                  <LineChart data={revenueChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      tickFormatter={(v) => `€${v}`}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={tooltipStyle} />
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke={chartColors.revenue}
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="text-base">{t("admin.analytics.ordersOverTime")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={ordersChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      allowDecimals={false}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="orders" fill={chartColors.orders} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="text-base">{t("admin.analytics.orderStatus")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="relative mx-auto h-[220px] w-full max-w-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={orderStatusData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={58}
                        outerRadius={88}
                        paddingAngle={2}
                      >
                        {orderStatusData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <p className="text-2xl font-semibold text-[#211f1c] dark:text-white">
                      {totalStatusOrders}
                    </p>
                    <p className="text-[11px] uppercase tracking-wide text-brand-champagne dark:text-white/45">
                      {t("admin.analytics.totalOrdersCenter")}
                    </p>
                  </div>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {Object.entries(data.orderStatusBreakdown).map(([status, count], i) => (
                    <li key={status} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-brand-champagne dark:text-white/55">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ background: COLORS[i % COLORS.length] }}
                        />
                        {statusLabel(status)}
                      </span>
                      <span className="font-medium text-[#211f1c] dark:text-white">
                        {count} · {formatCurrency(data.revenueByStatus[status] || 0)}
                      </span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
            <Card className={cardClass}>
              <CardHeader>
                <CardTitle className="text-base">{t("admin.analytics.revenueByCategory")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={320}>
                  <BarChart data={categoryChartData} layout="vertical" margin={{ left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `€${v}`}
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={110}
                      tick={{ fontSize: 11, fill: chartColors.axis }}
                      axisLine={{ stroke: chartColors.axisLine }}
                      tickLine={{ stroke: chartColors.axisLine }}
                    />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={tooltipStyle} />
                    <Bar dataKey="revenue" fill={chartColors.category} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card className={cardClass}>
            <CardHeader>
              <CardTitle className="text-base">{t("admin.analytics.paymentMethods")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(data.paymentMethodBreakdown).map(([method, row]) => {
                  const pct = paidMethodTotal
                    ? Math.round((row.count / paidMethodTotal) * 100)
                    : 0;
                  return (
                    <div
                      key={method}
                      className="rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/80 p-4 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <p className="text-xs uppercase tracking-wide text-brand-champagne dark:text-white/45">
                        {paymentLabel(method)}
                      </p>
                      <p className="mt-1 text-xl font-semibold text-[#211f1c] dark:text-white">
                        {row.count}
                      </p>
                      <p className="text-sm text-brand-champagne dark:text-white/50">
                        {formatCurrency(row.revenue)}
                      </p>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-champagne/15 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-pink-900 dark:bg-brand-sweet-bianca"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-brand-champagne dark:text-white/40">
                        {t("admin.analytics.shareOfPaid", { pct: String(pct) })}
                      </p>
                    </div>
                  );
                })}
                {Object.keys(data.paymentMethodBreakdown).length === 0 && (
                  <p className="text-sm text-brand-champagne">{t("admin.analytics.emptyQueue")}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "catalog" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          <div className="grid gap-6 lg:grid-cols-2">
            <DataTable
              title={t("admin.analytics.topProducts")}
              empty={t("admin.analytics.noProducts")}
              headers={[
                t("admin.analytics.colProduct"),
                t("admin.analytics.colQty"),
                t("admin.analytics.colRevenue"),
              ]}
              rows={data.topProducts.map((p) => [
                <Link
                  key="p"
                  href={`/admin/products/${p.id}`}
                  className="font-medium hover:underline"
                >
                  {p.name}
                </Link>,
                <span key="q">{p.quantity}</span>,
                <span key="r" className="font-semibold">
                  {formatCurrency(p.revenue)}
                </span>,
              ])}
            />
            <DataTable
              title={t("admin.analytics.zeroSales")}
              empty={t("admin.analytics.noZeroSales")}
              headers={[t("admin.analytics.colProduct"), t("admin.analytics.colCategory")]}
              rows={data.zeroSalesProducts.map((p) => [
                <Link
                  key="p"
                  href={`/admin/products/${p.id}`}
                  className="font-medium hover:underline"
                >
                  {p.name}
                </Link>,
                <span key="c">{p.category || t("admin.analytics.uncategorized")}</span>,
              ])}
            />
          </div>
        </div>
      )}

      {activeTab === "customers" && (
        <div className="space-y-5 sm:space-y-6" role="tabpanel">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              title={t("admin.analytics.newCustomers")}
              value={String(data.kpis.newCustomers)}
              trend={data.kpis.customersTrend}
              icon={<Users className="h-5 w-5" />}
            />
            <MiniStat
              label={t("admin.analytics.uniqueBuyers")}
              value={String(data.kpis.uniqueBuyers)}
            />
            <MiniStat
              label={t("admin.analytics.repeatBuyers")}
              value={`${data.kpis.repeatBuyers} (${data.kpis.repeatBuyerRate.toFixed(0)}%)`}
            />
            <MiniStat
              label={t("admin.analytics.avgOrderValue")}
              value={formatCurrency(data.kpis.averageOrderValue)}
            />
          </div>
          <DataTable
            title={t("admin.analytics.topCustomers")}
            empty={t("admin.analytics.noCustomers")}
            headers={[
              t("admin.analytics.colCustomer"),
              t("admin.analytics.colOrders"),
              t("admin.analytics.colSpent"),
            ]}
            rows={data.topCustomers.map((c) => [
              <Link
                key="c"
                href={`/admin/customers?userId=${c.id}`}
                className="font-medium hover:underline"
              >
                {c.name || c.email || c.id.slice(0, 8)}
              </Link>,
              <span key="o">{c.orders}</span>,
              <span key="s" className="font-semibold">
                {formatCurrency(c.spent)}
              </span>,
            ])}
          />
        </div>
      )}
    </div>
  );
}

function Kpi({
  title,
  value,
  trend,
  icon,
}: {
  title: string;
  value: string;
  trend: number;
  icon: ReactNode;
}) {
  return (
    <Card className={cardClass}>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-brand-champagne dark:text-white/45">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold text-[#211f1c] dark:text-white">{value}</p>
          <div className="mt-1">
            <Trend value={trend} />
          </div>
        </div>
        <div className="rounded-md bg-[#f4f0eb] p-2 text-brand-champagne dark:bg-white/10 dark:text-white/60">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-brand-champagne/20 bg-white px-4 py-3 text-[#211f1c] dark:border-white/10 dark:bg-[#211f1c] dark:text-white">
      <p className="text-xs text-brand-champagne dark:text-white/45">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function DataTable({
  title,
  headers,
  rows,
  empty,
}: {
  title: string;
  headers: string[];
  rows: ReactNode[][];
  empty: string;
}) {
  return (
    <Card className={cardClass}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-brand-champagne/15 dark:border-white/10">
              {headers.map((h) => (
                <th
                  key={h}
                  className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-brand-champagne dark:text-white/40"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length}
                  className="px-3 py-8 text-center text-brand-champagne dark:text-white/45"
                >
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-brand-champagne/10 text-[#211f1c] last:border-0 dark:border-white/10 dark:text-white"
                >
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2.5 text-[#211f1c] dark:text-white/80">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function WaitlistTable({
  title,
  empty,
  hint,
  productHeader,
  waitingHeader,
  customerHeader,
  emailHeader,
  sinceHeader,
  noWaiters,
  items,
  expandedProductId,
  onToggle,
  formatDateTime,
}: {
  title: string;
  empty: string;
  hint: string;
  productHeader: string;
  waitingHeader: string;
  customerHeader: string;
  emailHeader: string;
  sinceHeader: string;
  noWaiters: string;
  items: AnalyticsData["queues"]["backInStockWaitlist"];
  expandedProductId: string | null;
  onToggle: (productId: string) => void;
  formatDateTime: (iso: string) => string;
}) {
  return (
    <Card className={cardClass}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-xs font-normal text-brand-champagne dark:text-white/45">{hint}</p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-brand-champagne/15 dark:border-white/10">
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-brand-champagne dark:text-white/40">
                {productHeader}
              </th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-brand-champagne dark:text-white/40">
                {waitingHeader}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={2}
                  className="px-3 py-8 text-center text-brand-champagne dark:text-white/45"
                >
                  {empty}
                </td>
              </tr>
            ) : (
              items.map((w) => {
                const open = expandedProductId === w.productId;
                return (
                  <Fragment key={w.productId}>
                    <tr className="border-b border-brand-champagne/10 dark:border-white/10">
                      <td className="px-3 py-2.5 text-[#211f1c] dark:text-white/80">
                        <button
                          type="button"
                          onClick={() => onToggle(w.productId)}
                          className="inline-flex max-w-full items-center gap-1.5 text-left font-medium hover:underline"
                          aria-expanded={open}
                        >
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 text-brand-champagne transition-transform dark:text-white/40",
                              open && "rotate-180"
                            )}
                            aria-hidden
                          />
                          <span className="truncate">{w.productName}</span>
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-[#211f1c] dark:text-white/80">
                        {w.waiting}
                      </td>
                    </tr>
                    {open ? (
                      <tr className="border-b border-brand-champagne/10 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                        <td colSpan={2} className="px-3 py-3">
                          {(w.waiters || []).length === 0 ? (
                            <p className="text-xs text-brand-champagne dark:text-white/45">
                              {noWaiters}
                            </p>
                          ) : (
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-left text-[10px] uppercase tracking-wide text-brand-champagne dark:text-white/40">
                                  <th className="pb-1.5 pr-2 font-semibold">{customerHeader}</th>
                                  <th className="pb-1.5 pr-2 font-semibold">{emailHeader}</th>
                                  <th className="pb-1.5 font-semibold">{sinceHeader}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {w.waiters.map((person) => (
                                  <tr
                                    key={`${w.productId}-${person.userId}`}
                                    className="border-t border-brand-champagne/10 dark:border-white/10"
                                  >
                                    <td className="py-1.5 pr-2">
                                      <Link
                                        href={`/admin/customers?userId=${person.userId}`}
                                        className="font-medium text-brand-champagne-dark hover:underline dark:text-brand-sweet-bianca"
                                      >
                                        {person.name || person.email}
                                      </Link>
                                    </td>
                                    <td className="py-1.5 pr-2 text-brand-champagne dark:text-white/45">
                                      <a
                                        href={`mailto:${person.email}`}
                                        className="hover:underline"
                                      >
                                        {person.email}
                                      </a>
                                    </td>
                                    <td className="py-1.5 text-brand-champagne dark:text-white/45">
                                      {formatDateTime(person.createdAt)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
