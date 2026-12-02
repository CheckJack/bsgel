"use client";

import { useState, useRef, useEffect } from "react";
import { useTheme } from "next-themes";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MoreVertical, Download, RefreshCw, Settings } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { SettingsModal } from "./settings-modal";

interface OrderData {
  product: string;
  price: string;
  date: string;
  image?: string;
}

interface EarningsData {
  month: string;
  revenue: number;
  profit: number;
}

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface OrdersEarningsProps {
  recentOrders?: OrderData[];
  earningsData?: EarningsData[];
  totalRevenue?: number;
}

export function OrdersEarnings({ recentOrders, earningsData: initialEarningsData, totalRevenue: initialTotalRevenue }: OrdersEarningsProps) {
  const [ordersMenuOpen, setOrdersMenuOpen] = useState(false);
  const [earningsMenuOpen, setEarningsMenuOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isOrdersSettingsOpen, setIsOrdersSettingsOpen] = useState(false);
  const [isEarningsSettingsOpen, setIsEarningsSettingsOpen] = useState(false);
  const [ordersData, setOrdersData] = useState<OrderData[]>(recentOrders || []);
  const [earningsData, setEarningsData] = useState<EarningsData[]>(initialEarningsData || []);
  const [totalRevenue, setTotalRevenue] = useState(initialTotalRevenue || 0);
  const [totalProfit, setTotalProfit] = useState((initialTotalRevenue || 0) * 0.75);
  const [isLoading, setIsLoading] = useState(!recentOrders);
  const ordersMenuRef = useRef<HTMLDivElement>(null);
  const earningsMenuRef = useRef<HTMLDivElement>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const revenueFill = isDark ? "#EED9DE" : "#211f1c";
  const gridColor = isDark ? "rgba(255,255,255,0.08)" : "#e8e4df";
  const axisColor = isDark ? "rgba(255,255,255,0.35)" : "#857D71";
  const axisLine = isDark ? "rgba(255,255,255,0.12)" : "#ddd6ce";

  useEffect(() => {
    if (recentOrders) {
      setOrdersData(recentOrders);
    }
    if (initialEarningsData) {
      setEarningsData(initialEarningsData);
    }
    if (initialTotalRevenue !== undefined) {
      setTotalRevenue(initialTotalRevenue);
      setTotalProfit(initialTotalRevenue * 0.75);
    }
    if (recentOrders && initialEarningsData) {
      setIsLoading(false);
    }
  }, [recentOrders, initialEarningsData, initialTotalRevenue]);

  const fetchData = async () => {
    if (recentOrders && initialEarningsData && !isRefreshing) return;
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/dashboard/stats");
      if (res.ok) {
        const data = await res.json();
        setOrdersData(data.recentOrders || []);
        setEarningsData(data.earningsTimeSeries || []);
        setTotalRevenue(data.totalRevenue || 0);
        setTotalProfit((data.totalRevenue || 0) * 0.75);
      }
    } catch (error) {
      console.error("Failed to fetch orders data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ordersMenuRef.current && !ordersMenuRef.current.contains(event.target as Node)) {
        setOrdersMenuOpen(false);
      }
      if (earningsMenuRef.current && !earningsMenuRef.current.contains(event.target as Node)) {
        setEarningsMenuOpen(false);
      }
    };

    if (ordersMenuOpen || earningsMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [ordersMenuOpen, earningsMenuOpen]);

  const exportToCSV = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      alert("No data available to export");
      return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(","),
      ...data.map((row) =>
        headers.map((header) => {
          const value = row[header];
          return typeof value === "string" && value.includes(",") ? `"${value}"` : value;
        }).join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToJSON = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      alert("No data available to export");
      return;
    }

    const jsonContent = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonContent], { type: "application/json" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}_${new Date().toISOString().split("T")[0]}.json`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExport = (type: string) => {
    let dataToExport: any[] = [];
    let filename = "";

    if (type === "orders") {
      dataToExport = ordersData;
      filename = "orders";
    } else if (type === "earnings") {
      dataToExport = earningsData;
      filename = "earnings";
    }

    if (dataToExport.length > 0) {
      const format = window.confirm("Export as CSV? (OK for CSV, Cancel for JSON)");
      if (format) {
        exportToCSV(dataToExport, filename);
      } else {
        exportToJSON(dataToExport, filename);
      }
    } else {
      alert("No data available to export");
    }

    setOrdersMenuOpen(false);
    setEarningsMenuOpen(false);
  };

  const handleRefresh = async (type: string) => {
    setIsRefreshing(true);
    await fetchData();
    setIsRefreshing(false);
    setOrdersMenuOpen(false);
    setEarningsMenuOpen(false);
  };

  const handleSettings = (type: string) => {
    if (type === "orders") {
      setIsOrdersSettingsOpen(true);
    } else {
      setIsEarningsSettingsOpen(true);
    }
    setOrdersMenuOpen(false);
    setEarningsMenuOpen(false);
  };

  const handleSettingsSave = (type: string, settings: any) => {
    console.log(`Settings saved for ${type}:`, settings);
    // Apply settings here
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Orders */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">Orders</CardTitle>
            <div className="relative" ref={ordersMenuRef}>
              <button 
                onClick={() => setOrdersMenuOpen(!ordersMenuOpen)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <MoreVertical className="h-5 w-5 text-gray-500 dark:text-gray-400" />
              </button>
              {ordersMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10">
                  <button
                    onClick={() => handleExport("orders")}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export
                  </button>
                  <button
                    onClick={() => handleRefresh("orders")}
                    disabled={isRefreshing}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    {isRefreshing ? "Refreshing..." : "Refresh"}
                  </button>
                  <button
                    onClick={() => handleSettings("orders")}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </button>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b dark:border-gray-700">
                  <th className="text-left py-2 font-semibold text-gray-700 dark:text-gray-300">Product</th>
                  <th className="text-left py-2 font-semibold text-gray-700 dark:text-gray-300">Price</th>
                  <th className="text-left py-2 font-semibold text-gray-700 dark:text-gray-300">Delivery date</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      Loading orders...
                    </td>
                  </tr>
                ) : ordersData.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-gray-500 dark:text-gray-400">
                      No orders found
                    </td>
                  </tr>
                ) : (
                  ordersData.map((order, index) => (
                    <tr key={index} className="border-b dark:border-gray-700 last:border-0">
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded bg-gray-200 dark:bg-gray-700 flex-shrink-0 overflow-hidden">
                            {order.image ? (
                              <img 
                                src={order.image} 
                                alt={order.product}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  // Fallback to placeholder if image fails to load
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[8px] text-gray-400">No Img</div>
                            )}
                          </div>
                          <span className="text-gray-700 dark:text-gray-300">{order.product}</span>
                        </div>
                      </td>
                      <td className="py-3 text-gray-700 dark:text-gray-300">{order.price}</td>
                      <td className="py-3 text-gray-700 dark:text-gray-300">{order.date}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Earnings */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">Earnings</CardTitle>
            <div className="relative" ref={earningsMenuRef}>
              <button 
                onClick={() => setEarningsMenuOpen(!earningsMenuOpen)}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              >
                <MoreVertical className="h-5 w-5 text-gray-500 dark:text-gray-400" />
              </button>
              {earningsMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10">
                  <button
                    onClick={() => handleExport("earnings")}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export
                  </button>
                  <button
                    onClick={() => handleRefresh("earnings")}
                    disabled={isRefreshing}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
                    {isRefreshing ? "Refreshing..." : "Refresh"}
                  </button>
                  <button
                    onClick={() => handleSettings("earnings")}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 flex items-center gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    Settings
                  </button>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-brand-black dark:bg-brand-sweet-bianca" />
                  <span className="text-sm text-brand-champagne">Revenue</span>
                </div>
                <div className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
                  €{totalRevenue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-pink-900" />
                  <span className="text-sm text-brand-champagne">Profit</span>
                </div>
                <div className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
                  €{totalProfit.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              {isLoading ? (
                <div className="flex h-full items-center justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-brand-black" />
                </div>
              ) : (
                <BarChart data={earningsData}>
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
                <Bar dataKey="revenue" fill={revenueFill} radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" fill="#6B1839" radius={[4, 4, 0, 0]} />
              </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Settings Modals */}
      <SettingsModal
        isOpen={isOrdersSettingsOpen}
        onClose={() => setIsOrdersSettingsOpen(false)}
        title="Orders"
        type="table"
        onSave={(settings) => handleSettingsSave("orders", settings)}
      />
      <SettingsModal
        isOpen={isEarningsSettingsOpen}
        onClose={() => setIsEarningsSettingsOpen(false)}
        title="Earnings"
        type="chart"
        onSave={(settings) => handleSettingsSave("earnings", settings)}
      />
    </div>
  );
}

