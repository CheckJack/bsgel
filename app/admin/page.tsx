"use client";

import { useEffect, useMemo, useState } from "react";
import { KPICard } from "@/components/admin/kpi-card";
import { ChartCard } from "@/components/admin/chart-card";
import { RecentOrderChart } from "@/components/admin/recent-order-chart";
import { NewComments } from "@/components/admin/new-comments";
import { OrdersEarnings } from "@/components/admin/orders-earnings";
import { TopProductsCountries } from "@/components/admin/top-products-countries";
import { AdminTodosWidget } from "@/components/admin/admin-todos-widget";
import { Package, ShoppingCart, Clock3, Wallet } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";

function monthOverMonthPercent(values: number[]): number | null {
  if (values.length < 2) return null;
  const current = values[values.length - 1] ?? 0;
  const previous = values[values.length - 2] ?? 0;
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export default function AdminDashboardPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalOrders: 0,
    totalRevenue: 0,
    pendingOrders: 0,
  });
  const [ordersTimeSeries, setOrdersTimeSeries] = useState<any[]>([]);
  const [earningsTimeSeries, setEarningsTimeSeries] = useState<any[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/dashboard/stats");

      if (res.ok) {
        const data = await res.json();
        setStats({
          totalProducts: data.totalProducts,
          totalOrders: data.totalOrders,
          totalRevenue: data.totalRevenue,
          pendingOrders: data.pendingOrders,
        });
        setOrdersTimeSeries(data.ordersTimeSeries || []);
        setEarningsTimeSeries(data.earningsTimeSeries || []);
        setRecentOrders(data.recentOrders || []);
        setTopProducts(data.topProducts || []);
      } else {
        const errorData = await res.json().catch(() => ({ error: "Unknown error" }));
        console.error("Failed to fetch stats:", res.status, errorData);
        setStats({
          totalProducts: 0,
          totalOrders: 0,
          totalRevenue: 0,
          pendingOrders: 0,
        });
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
      setStats({
        totalProducts: 0,
        totalOrders: 0,
        totalRevenue: 0,
        pendingOrders: 0,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsLoading(true);
    setRefreshTrigger((prev) => prev + 1);
    await fetchStats();
  };

  const ordersSeries = useMemo(
    () => ordersTimeSeries.map((point) => Number(point.orders || 0)),
    [ordersTimeSeries]
  );
  const revenueSeries = useMemo(
    () => earningsTimeSeries.map((point) => Number(point.revenue || 0)),
    [earningsTimeSeries]
  );

  const ordersTrend = useMemo(() => monthOverMonthPercent(ordersSeries), [ordersSeries]);
  const revenueTrend = useMemo(() => monthOverMonthPercent(revenueSeries), [revenueSeries]);

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
          <span className="text-xs uppercase tracking-[0.16em] text-brand-champagne">
            {t("dashboard.title")}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-1 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:mb-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          {t("dashboard.title")}
        </h1>
        <p className="text-sm text-brand-champagne-dark/80 dark:text-white/50 sm:text-base">
          {t("dashboard.welcome")}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        <KPICard
          title={t("dashboard.totalOrders")}
          value={stats.totalOrders.toLocaleString()}
          trend={ordersTrend}
          trendLabel={t("dashboard.vsLastMonth")}
          icon={<ShoppingCart className="h-5 w-5" />}
          accent="pink"
          graphData={ordersSeries.length ? ordersSeries : [0, 0]}
        />
        <KPICard
          title={t("dashboard.totalIncome")}
          value={`€${stats.totalRevenue.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          trend={revenueTrend}
          trendLabel={t("dashboard.vsLastMonth")}
          icon={<Wallet className="h-5 w-5" />}
          accent="black"
          graphData={revenueSeries.length ? revenueSeries : [0, 0]}
        />
        <KPICard
          title={t("dashboard.pendingOrders")}
          value={stats.pendingOrders.toLocaleString()}
          trend={null}
          icon={<Clock3 className="h-5 w-5" />}
          accent="champagne"
          graphData={[stats.pendingOrders, stats.pendingOrders]}
        />
        <KPICard
          title={t("dashboard.totalProducts")}
          value={stats.totalProducts.toLocaleString()}
          trend={null}
          icon={<Package className="h-5 w-5" />}
          accent="bianca"
          graphData={[stats.totalProducts, stats.totalProducts]}
        />
      </div>

      <div className="mb-6">
        <ChartCard
          title={t("dashboard.recentOrder")}
          onRefresh={handleRefresh}
          exportData={chartData}
          exportFileName="recent_orders"
        >
          <RecentOrderChart
            onDataReady={setChartData}
            refreshTrigger={refreshTrigger}
            data={ordersTimeSeries}
          />
        </ChartCard>
      </div>

      <div className="mb-6">
        <OrdersEarnings
          recentOrders={recentOrders}
          earningsData={earningsTimeSeries}
          totalRevenue={stats.totalRevenue}
        />
      </div>

      <div className="mb-6">
        <AdminTodosWidget />
      </div>

      <div className="mb-6">
        <TopProductsCountries topProducts={topProducts} />
      </div>

      <div>
        <NewComments />
      </div>
    </div>
  );
}
