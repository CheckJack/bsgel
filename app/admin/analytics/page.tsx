"use client";

export const dynamic = "force-dynamic";

import {
  Fragment,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BadgeCheck,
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

const COLORS = ["#857D71", "#1a1a1a", "#c4b5a0", "#6b7280", "#b45309", "#047857"];

function Trend({ value }: { value: number }) {
  if (!value) return <span className="text-xs text-gray-400">—</span>;
  const up = value > 0;
  return (
    <span className={cn("text-xs font-medium", up ? "text-emerald-600" : "text-red-600")}>
      {up ? "+" : ""}
      {value.toFixed(1)}%
    </span>
  );
}

export default function AnalyticsPage() {
  const { t, language } = useLanguage();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [expandedWaitlistProductId, setExpandedWaitlistProductId] = useState<
    string | null
  >(null);
  const locale = language === "pt" ? "pt-PT" : "en-GB";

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
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3">
        <p className="text-sm text-gray-500">{t("admin.analytics.loadFailed")}</p>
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

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            {t("admin.analytics.title")}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            {t("admin.analytics.subtitle")} · {formatDate(data.dateRange.start)} –{" "}
            {formatDate(data.dateRange.end)}
          </p>
          <div className="mt-2 text-xs text-gray-400">
            <Link href="/admin" className="hover:text-gray-700">
              {t("sidebar.dashboard")}
            </Link>
            <span className="mx-1.5">/</span>
            <span>{t("sidebar.ecommerce")}</span>
            <span className="mx-1.5">/</span>
            <span className="text-gray-700 dark:text-gray-200">{t("admin.analytics.title")}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="rounded border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800"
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

      {/* Ops queues */}
      <section>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
          {t("admin.analytics.needsAttention")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <QueueCard
            href="/admin/orders?status=PENDING"
            icon={<Clock className="h-5 w-5" />}
            tone="amber"
            title={t("admin.analytics.awaitingPayment")}
            value={String(data.queues.awaitingPayments.length)}
            hint={formatCurrency(data.kpis.awaitingRevenue)}
          />
          <QueueCard
            href="/admin/customers?filter=pending"
            icon={<BadgeCheck className="h-5 w-5" />}
            tone="blue"
            title={t("admin.analytics.pendingCerts")}
            value={String(data.kpis.pendingCertifications)}
            hint={t("admin.analytics.approvedPros", {
              count: String(data.kpis.approvedProfessionals),
            })}
          />
          <QueueCard
            href="/admin/stock?urgent=true"
            icon={<AlertTriangle className="h-5 w-5" />}
            tone="red"
            title={t("admin.analytics.lowStock")}
            value={String(data.kpis.lowStockCount)}
            hint={t("admin.analytics.skus")}
          />
          <QueueCard
            href="/admin/stock"
            icon={<Bell className="h-5 w-5" />}
            tone="gray"
            title={t("admin.analytics.waitlist")}
            value={String(data.kpis.waitlistPeople)}
            hint={t("admin.analytics.peopleWaiting")}
          />
        </div>
      </section>

      {/* KPIs */}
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

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("admin.analytics.revenueOverTime")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={revenueChartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `€${v}`} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Line type="monotone" dataKey="revenue" stroke="#857D71" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("admin.analytics.ordersOverTime")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={ordersChartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-gray-200" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="orders" fill="#1a1a1a" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("admin.analytics.orderStatus")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={orderStatusData} dataKey="value" nameKey="name" outerRadius={80}>
                  {orderStatusData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <ul className="mt-2 space-y-1.5">
              {Object.entries(data.orderStatusBreakdown).map(([status, count], i) => (
                <li key={status} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-gray-600">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: COLORS[i % COLORS.length] }}
                    />
                    {statusLabel(status)}
                  </span>
                  <span className="font-medium">
                    {count} · {formatCurrency(data.revenueByStatus[status] || 0)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("admin.analytics.revenueByCategory")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.revenueByCategory} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" tickFormatter={(v) => `€${v}`} tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => formatCurrency(v)} />
                <Bar dataKey="revenue" fill="#857D71" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Queue tables */}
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
            <Link key="id" href={`/admin/orders/${o.id}`} className="font-medium text-brand-champagne-dark hover:underline">
              #{o.id.slice(0, 8)}
            </Link>,
            <span key="c">{o.customerName || o.customerEmail || "—"}</span>,
            <span key="m">{paymentLabel(o.method)}</span>,
            <span key="t" className="font-medium">{formatCurrency(o.total)}</span>,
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
              className="font-medium text-brand-champagne-dark hover:underline"
            >
              {u.name || u.email}
            </Link>,
            <span key="cert">{u.certificationName || "—"}</span>,
            <span key="d">{formatDateTime(u.updatedAt)}</span>,
          ])}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <DataTable
          title={t("admin.analytics.lowStockList")}
          empty={t("admin.analytics.emptyQueue")}
          headers={[
            t("admin.analytics.colProduct"),
            t("admin.analytics.colCategory"),
            t("admin.analytics.colStock"),
          ]}
          rows={data.queues.lowStock.map((p) => [
            <Link key="p" href={`/admin/products/${p.id}`} className="font-medium hover:underline">
              {p.name}
            </Link>,
            <span key="c">{p.category || t("admin.analytics.uncategorized")}</span>,
            <span
              key="s"
              className={cn(
                "font-medium",
                p.outOfStock || p.stockQuantity <= 0 ? "text-red-600" : "text-amber-600"
              )}
            >
              {p.outOfStock || p.stockQuantity <= 0
                ? t("admin.analytics.outOfStock")
                : p.stockQuantity}
            </span>,
          ])}
        />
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
      </div>

      {/* Products & customers */}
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
            <Link key="p" href={`/admin/products/${p.id}`} className="font-medium hover:underline">
              {p.name}
            </Link>,
            <span key="q">{p.quantity}</span>,
            <span key="r" className="font-semibold">
              {formatCurrency(p.revenue)}
            </span>,
          ])}
        />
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

      <DataTable
        title={t("admin.analytics.zeroSales")}
        empty={t("admin.analytics.noZeroSales")}
        headers={[t("admin.analytics.colProduct"), t("admin.analytics.colCategory")]}
        rows={data.zeroSalesProducts.map((p) => [
          <Link key="p" href={`/admin/products/${p.id}`} className="font-medium hover:underline">
            {p.name}
          </Link>,
          <span key="c">{p.category || t("admin.analytics.uncategorized")}</span>,
        ])}
      />

      {/* Payment methods */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("admin.analytics.paymentMethods")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(data.paymentMethodBreakdown).map(([method, row]) => (
              <div
                key={method}
                className="rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/50"
              >
                <p className="text-xs uppercase tracking-wide text-gray-500">
                  {paymentLabel(method)}
                </p>
                <p className="mt-1 text-xl font-semibold">{row.count}</p>
                <p className="text-sm text-gray-600">{formatCurrency(row.revenue)}</p>
              </div>
            ))}
            {Object.keys(data.paymentMethodBreakdown).length === 0 && (
              <p className="text-sm text-gray-500">{t("admin.analytics.emptyQueue")}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function QueueCard({
  href,
  icon,
  title,
  value,
  hint,
  tone,
}: {
  href: string;
  icon: ReactNode;
  title: string;
  value: string;
  hint: string;
  tone: "amber" | "blue" | "red" | "gray";
}) {
  const tones = {
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    blue: "border-sky-200 bg-sky-50 text-sky-900",
    red: "border-red-200 bg-red-50 text-red-900",
    gray: "border-gray-200 bg-gray-50 text-gray-900",
  };
  return (
    <Link
      href={href}
      className={cn(
        "block rounded-xl border p-4 transition hover:shadow-sm",
        tones[tone]
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-70">{title}</p>
          <p className="mt-1 text-3xl font-bold">{value}</p>
          <p className="mt-1 text-xs opacity-70">{hint}</p>
        </div>
        <div className="opacity-60">{icon}</div>
      </div>
    </Link>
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
    <Card>
      <CardContent className="flex items-start justify-between gap-3 p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
          <div className="mt-1">
            <Trend value={trend} />
          </div>
        </div>
        <div className="rounded-lg bg-gray-100 p-2 text-gray-600 dark:bg-gray-800">{icon}</div>
      </CardContent>
    </Card>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-4 py-3 dark:border-gray-700 dark:bg-gray-800">
      <p className="text-xs text-gray-500">{label}</p>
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
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              {headers.map((h) => (
                <th
                  key={h}
                  className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={headers.length} className="px-3 py-8 text-center text-gray-400">
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-gray-100 last:border-0 dark:border-gray-800"
                >
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2.5 text-gray-800 dark:text-gray-200">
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
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <p className="text-xs font-normal text-gray-500">{hint}</p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                {productHeader}
              </th>
              <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                {waitingHeader}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={2} className="px-3 py-8 text-center text-gray-400">
                  {empty}
                </td>
              </tr>
            ) : (
              items.map((w) => {
                const open = expandedProductId === w.productId;
                return (
                  <Fragment key={w.productId}>
                    <tr className="border-b border-gray-100 dark:border-gray-800">
                      <td className="px-3 py-2.5 text-gray-800 dark:text-gray-200">
                        <button
                          type="button"
                          onClick={() => onToggle(w.productId)}
                          className="inline-flex max-w-full items-center gap-1.5 text-left font-medium hover:underline"
                          aria-expanded={open}
                        >
                          <ChevronDown
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 text-gray-400 transition-transform",
                              open && "rotate-180"
                            )}
                            aria-hidden
                          />
                          <span className="truncate">{w.productName}</span>
                        </button>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-gray-800 dark:text-gray-200">
                        {w.waiting}
                      </td>
                    </tr>
                    {open ? (
                      <tr className="border-b border-gray-100 bg-gray-50/80 dark:border-gray-800 dark:bg-gray-900/40">
                        <td colSpan={2} className="px-3 py-3">
                          {(w.waiters || []).length === 0 ? (
                            <p className="text-xs text-gray-500">{noWaiters}</p>
                          ) : (
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-left text-[10px] uppercase tracking-wide text-gray-500">
                                  <th className="pb-1.5 pr-2 font-semibold">
                                    {customerHeader}
                                  </th>
                                  <th className="pb-1.5 pr-2 font-semibold">
                                    {emailHeader}
                                  </th>
                                  <th className="pb-1.5 font-semibold">{sinceHeader}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {w.waiters.map((person) => (
                                  <tr
                                    key={`${w.productId}-${person.userId}`}
                                    className="border-t border-gray-100 dark:border-gray-800"
                                  >
                                    <td className="py-1.5 pr-2">
                                      <Link
                                        href={`/admin/customers?userId=${person.userId}`}
                                        className="font-medium text-brand-champagne-dark hover:underline"
                                      >
                                        {person.name || person.email}
                                      </Link>
                                    </td>
                                    <td className="py-1.5 pr-2 text-gray-600 dark:text-gray-300">
                                      <a
                                        href={`mailto:${person.email}`}
                                        className="hover:underline"
                                      >
                                        {person.email}
                                      </a>
                                    </td>
                                    <td className="py-1.5 text-gray-500">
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
