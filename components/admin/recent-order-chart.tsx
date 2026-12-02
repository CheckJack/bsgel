"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { XAxis, YAxis, CartesianGrid, Tooltip, Area, AreaChart, ResponsiveContainer } from "recharts";

interface ChartData {
  month: string;
  orders: number;
}

interface RecentOrderChartProps {
  onDataReady?: (data: ChartData[]) => void;
  refreshTrigger?: number;
  data?: ChartData[];
}

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function RecentOrderChart({ onDataReady, refreshTrigger, data: initialData }: RecentOrderChartProps) {
  const [data, setData] = useState<ChartData[]>(initialData || []);
  const [isLoading, setIsLoading] = useState(!initialData);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const seriesColor = isDark ? "#EED9DE" : "#211f1c";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e8e4df";
  const axisColor = isDark ? "rgba(255,255,255,0.35)" : "#857D71";
  const axisLine = isDark ? "rgba(255,255,255,0.12)" : "#ddd6ce";

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setIsLoading(false);
    }
  }, [initialData]);

  const fetchOrderData = async () => {
    if (initialData && !refreshTrigger) return;
    try {
      setIsLoading(true);
      const res = await fetch("/api/orders?limit=1000");
      if (res.ok) {
        const response = await res.json();
        const orders = response.orders || [];
        
        // Group orders by month
        const ordersByMonth: { [key: string]: number } = {};
        
        // Initialize all months with 0
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
          const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
          ordersByMonth[monthKey] = 0;
        }
        
        // Count orders by month
        orders.forEach((order: any) => {
          const orderDate = new Date(order.createdAt);
          const monthKey = `${orderDate.getFullYear()}-${String(orderDate.getMonth() + 1).padStart(2, '0')}`;
          if (ordersByMonth.hasOwnProperty(monthKey)) {
            ordersByMonth[monthKey]++;
          }
        });
        
        // Convert to chart data format
        const chartData: ChartData[] = Object.keys(ordersByMonth)
          .sort()
          .slice(-12) // Last 12 months
          .map((key) => {
            const date = new Date(key + '-01');
            return {
              month: monthNames[date.getMonth()],
              orders: ordersByMonth[key],
            };
          });
        
        setData(chartData);
        if (onDataReady) {
          onDataReady(chartData);
        }
      }
    } catch (error) {
      console.error("Failed to fetch order data:", error);
      // Fallback to empty data
      const emptyData = monthNames.slice(-12).map(month => ({ month, orders: 0 }));
      setData(emptyData);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrderData();
  }, []);

  useEffect(() => {
    if (refreshTrigger && refreshTrigger > 0) {
      fetchOrderData();
    }
  }, [refreshTrigger]);

  if (isLoading) {
    return (
      <div className="flex h-[300px] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-brand-black" />
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data}>
        <defs>
          <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={seriesColor} stopOpacity={isDark ? 0.35 : 0.28} />
            <stop offset="95%" stopColor={seriesColor} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
        <XAxis
          dataKey="month"
          tick={{ fill: axisColor, fontSize: 12 }}
          axisLine={{ stroke: axisLine }}
          tickLine={{ stroke: axisLine }}
        />
        <YAxis
          tick={{ fill: axisColor, fontSize: 12 }}
          axisLine={{ stroke: axisLine }}
          tickLine={{ stroke: axisLine }}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: isDark ? "#282521" : "white",
            border: isDark ? "1px solid rgba(255,255,255,0.1)" : "1px solid rgba(133,125,113,0.25)",
            borderRadius: "6px",
            color: isDark ? "#fff" : "#211f1c",
          }}
        />
        <Area
          type="monotone"
          dataKey="orders"
          stroke={seriesColor}
          strokeWidth={2.25}
          fill="url(#colorOrders)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

