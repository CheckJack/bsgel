"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ADMIN_COL_SECONDARY } from "@/components/admin/admin-row-actions";
import { formatPrice } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";
import {
  Search,
  FileDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Copy,
  Check,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
} from "lucide-react";
import { ShipOrderTrackingModal } from "@/components/admin/ship-order-tracking-modal";
import { toast } from "@/components/ui/toast";
import { refreshAdminNavBadges } from "@/lib/admin-nav-badges";

type OrderStatus = "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED";

interface OrderItem {
  id: string;
  quantity: number;
  price: string;
  product: {
    id: string;
    name: string;
    image: string | null;
  };
}

interface Order {
  id: string;
  total: string;
  status: OrderStatus;
  createdAt: string;
  user: {
    email: string;
    name: string | null;
  };
  items: OrderItem[];
  paymentIntentId: string | null;
}

type SortField = "id" | "date" | "customer" | "total" | "status";
type SortDirection = "asc" | "desc";

export default function AdminOrdersPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">("ALL");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "WEEK" | "MONTH">("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [shipOrderId, setShipOrderId] = useState<string | null>(null);
  const [shipSubmitting, setShipSubmitting] = useState(false);
  const itemsPerPage = 10;

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      // Load a large page so status chips match sidebar badge totals.
      const res = await fetch("/api/orders?limit=200");
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Unknown error" }));
        console.error("❌ Failed to fetch orders:", res.status, res.statusText, errorData);
        setOrders([]);
        return;
      }
      
      const data = await res.json();
      // Handle different response formats
      const ordersArray = Array.isArray(data) ? data : (data.orders || []);
      console.log("✅ Orders fetched successfully:", ordersArray.length, "orders");
      setOrders(ordersArray);
    } catch (error: any) {
      console.error("❌ Error fetching orders:", error);
      setOrders([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchOrders();
  };

  const handleStatusUpdate = async (
    orderId: string,
    newStatus: OrderStatus,
    trackingUrl?: string
  ) => {
    if (newStatus === "SHIPPED" && !trackingUrl) {
      setShipOrderId(orderId);
      return;
    }

    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          ...(trackingUrl ? { trackingUrl } : {}),
        }),
      });

      if (res.ok) {
        const updatedOrder = await res.json();
        setOrders((prev) =>
          prev.map((order) => (order.id === orderId ? updatedOrder : order))
        );
        refreshAdminNavBadges();
        if (newStatus === "SHIPPED") {
          toast(t("orders.shippedEmailSent"), "success");
        }
      } else {
        const data = await res.json().catch(() => ({}));
        toast(
          typeof data.error === "string" ? data.error : t("orders.statusSaveError"),
          "error"
        );
      }
    } catch (error) {
      console.error("Failed to update order status:", error);
      toast(t("orders.statusSaveError"), "error");
    }
  };

  const confirmListShip = async (trackingUrl: string) => {
    if (!shipOrderId) return;
    setShipSubmitting(true);
    try {
      await handleStatusUpdate(shipOrderId, "SHIPPED", trackingUrl);
      setShipOrderId(null);
    } finally {
      setShipSubmitting(false);
    }
  };

  const copyOrderId = (orderId: string) => {
    navigator.clipboard.writeText(orderId);
    setCopiedOrderId(orderId);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  // Calculate summary statistics
  const summaryStats = useMemo(() => {
    // Ensure orders is always an array
    const ordersArray = Array.isArray(orders) ? orders : [];
    
    const totalRevenue = ordersArray.reduce((sum, order) => {
      const orderTotal = parseFloat(order?.total?.toString() || '0');
      return sum + (isNaN(orderTotal) ? 0 : orderTotal);
    }, 0);
    const pendingCount = ordersArray.filter((o) => o?.status === "PENDING").length;
    const processingCount = ordersArray.filter((o) => o?.status === "PROCESSING").length;
    const shippedCount = ordersArray.filter((o) => o?.status === "SHIPPED").length;
    const deliveredCount = ordersArray.filter((o) => o?.status === "DELIVERED").length;
    const cancelledCount = ordersArray.filter((o) => o?.status === "CANCELLED").length;

    return {
      totalOrders: ordersArray.length,
      totalRevenue,
      pendingCount,
      processingCount,
      shippedCount,
      deliveredCount,
      cancelledCount,
    };
  }, [orders]);

  // Filter and sort orders
  const filteredAndSortedOrders = useMemo(() => {
    // Ensure orders is always an array
    const ordersArray = Array.isArray(orders) ? orders : [];
    let filtered = [...ordersArray];

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (order) =>
          order.id.toLowerCase().includes(query) ||
          order.user.email.toLowerCase().includes(query) ||
          order.user.name?.toLowerCase().includes(query) ||
          order.items.some((item) => item.product.name.toLowerCase().includes(query))
      );
    }

    // Apply status filter
    if (statusFilter !== "ALL") {
      filtered = filtered.filter((order) => order.status === statusFilter);
    }

    // Apply date filter
    if (dateFilter !== "ALL") {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      let startDate: Date;

      switch (dateFilter) {
        case "TODAY":
          startDate = today;
          break;
        case "WEEK":
          startDate = new Date(today);
          startDate.setDate(startDate.getDate() - 7);
          break;
        case "MONTH":
          startDate = new Date(today);
          startDate.setMonth(startDate.getMonth() - 1);
          break;
        default:
          startDate = new Date(0);
      }

      filtered = filtered.filter((order) => {
        const orderDate = new Date(order.createdAt);
        return orderDate >= startDate;
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortField) {
        case "id":
          aValue = a.id;
          bValue = b.id;
          break;
        case "date":
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        case "customer":
          aValue = a.user.name || a.user.email;
          bValue = b.user.name || b.user.email;
          break;
        case "total":
          aValue = parseFloat(a.total);
          bValue = parseFloat(b.total);
          break;
        case "status":
          aValue = a.status;
          bValue = b.status;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === "asc" ? -1 : 1;
      if (aValue > bValue) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [orders, searchQuery, statusFilter, dateFilter, sortField, sortDirection]);

  // Pagination
  const totalPages = Math.ceil(filteredAndSortedOrders.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedOrders = filteredAndSortedOrders.slice(startIndex, endIndex);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-4 w-4 ml-1 opacity-50" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="h-4 w-4 ml-1" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1" />
    );
  };

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case "DELIVERED":
        return "bg-brand-black text-white";
      case "SHIPPED":
        return "bg-pink-900 text-white";
      case "PROCESSING":
        return "bg-brand-sweet-bianca text-pink-900";
      case "PENDING":
        return "bg-[#f4f0eb] text-brand-champagne-dark";
      case "CANCELLED":
        return "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300";
      default:
        return "bg-[#f4f0eb] text-brand-champagne-dark";
    }
  };

  const fieldClass =
    "rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] transition-colors focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white";
  const cardClass =
    "rounded-md border border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]";

  const handleExport = () => {
    const headers = [
      t("admin.orders.csvOrderId"),
      t("admin.orders.csvDate"),
      t("admin.orders.csvCustomerName"),
      t("admin.orders.csvCustomerEmail"),
      t("admin.orders.csvItemsCount"),
      t("admin.orders.csvTotal"),
      t("admin.orders.csvStatus"),
      t("admin.orders.csvPaymentIntentId"),
    ];
    const rows = filteredAndSortedOrders.map((order) => [
      order.id,
      new Date(order.createdAt).toLocaleDateString(),
      order.user.name || t("admin.orders.na"),
      order.user.email,
      order.items.length.toString(),
      formatPrice(parseFloat(order.total)),
      order.status,
      order.paymentIntentId || t("admin.orders.na"),
    ]);

    const csvContent = [headers.join(","), ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("ALL");
    setDateFilter("ALL");
    setCurrentPage(1);
  };

  const hasActiveFilters = searchQuery || statusFilter !== "ALL" || dateFilter !== "ALL";

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
          <span className="text-xs uppercase tracking-[0.16em] text-brand-champagne">
            {t("orders.title")}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("orders.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("orders.manageOrders")}
          </p>
        </div>
        <div className="text-xs uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
          {t("sidebar.dashboard")} <span className="mx-1.5 text-brand-champagne/50">/</span> {t("orders.title")}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className={`${cardClass} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
            {t("orders.totalOrders")}
          </p>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
            {summaryStats.totalOrders}
          </div>
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
            {t("orders.totalRevenue")}
          </p>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-pink-900 dark:text-brand-sweet-bianca">
            {formatPrice(summaryStats.totalRevenue)}
          </div>
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
            {t("orders.pendingCount")}
          </p>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-brand-champagne-dark dark:text-brand-sweet-bianca">
            {summaryStats.pendingCount}
          </div>
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne">
            {t("orders.deliveredCount")}
          </p>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white">
            {summaryStats.deliveredCount}
          </div>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex flex-wrap gap-3 flex-1">
            {/* Search */}
            <div className="relative min-w-[200px] max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne" />
              <input
                type="text"
                placeholder={t("orders.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className={`${fieldClass} w-full pl-10 pr-4 placeholder:text-brand-champagne/80`}
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as OrderStatus | "ALL");
                setCurrentPage(1);
              }}
              className={fieldClass}
            >
              <option value="ALL">{t("orders.allStatuses")}</option>
              <option value="PENDING">{t("orders.pending")}</option>
              <option value="PROCESSING">{t("orders.processing")}</option>
              <option value="SHIPPED">{t("orders.shipped")}</option>
              <option value="DELIVERED">{t("orders.delivered")}</option>
              <option value="CANCELLED">{t("orders.cancelled")}</option>
            </select>

            {/* Date Filter */}
            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as typeof dateFilter);
                setCurrentPage(1);
              }}
              className={fieldClass}
            >
              <option value="ALL">{t("orders.allDates")}</option>
              <option value="TODAY">{t("orders.today")}</option>
              <option value="WEEK">{t("orders.thisWeek")}</option>
              <option value="MONTH">{t("orders.thisMonth")}</option>
            </select>

            {/* Clear Filters */}
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="flex items-center gap-2"
              >
                <X className="h-4 w-4" />
                {t("orders.clearFilters")}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              {t("orders.refresh")}
            </Button>
            <Button
              onClick={handleExport}
              className="flex items-center gap-2 bg-brand-black text-white hover:bg-pink-900"
            >
              <FileDown className="h-4 w-4" />
              {t("orders.exportCSV")}
            </Button>
          </div>
        </div>

        <div className="text-sm text-brand-champagne dark:text-white/45">
          {t("table.showing")} {filteredAndSortedOrders.length} {t("table.of")} {orders.length} {t("orders.ordersPlural")}
        </div>
      </div>

      <div className={`${cardClass} overflow-hidden`}>
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full">
            <thead className="border-b border-brand-champagne/15 bg-[#f7f5f2] dark:border-white/10 dark:bg-white/[0.03]">
              <tr>
                <th className="px-3 py-3 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne sm:px-6">
                  <button
                    onClick={() => handleSort("id")}
                    className="flex items-center hover:text-pink-900"
                  >
                    {t("orders.orderId")}
                    {getSortIcon("id")}
                  </button>
                </th>
                <th
                  className={`${ADMIN_COL_SECONDARY} px-3 py-3 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne sm:px-6`}
                >
                  <button
                    onClick={() => handleSort("date")}
                    className="flex items-center hover:text-pink-900"
                  >
                    {t("common.date")}
                    {getSortIcon("date")}
                  </button>
                </th>
                <th className="px-3 py-3 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne sm:px-6">
                  <button
                    onClick={() => handleSort("customer")}
                    className="flex items-center hover:text-pink-900"
                  >
                    {t("orders.customer")}
                    {getSortIcon("customer")}
                  </button>
                </th>
                <th
                  className={`${ADMIN_COL_SECONDARY} px-3 py-3 text-center text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne sm:px-6`}
                >
                  {t("orders.items")}
                </th>
                <th className="px-3 py-3 text-center text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne sm:px-6">
                  <button
                    onClick={() => handleSort("total")}
                    className="flex items-center justify-center hover:text-pink-900"
                  >
                    {t("orders.total")}
                    {getSortIcon("total")}
                  </button>
                </th>
                <th className="px-3 py-3 text-center text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne sm:px-6">
                  <button
                    onClick={() => handleSort("status")}
                    className="flex items-center justify-center hover:text-pink-900"
                  >
                    {t("common.status")}
                    {getSortIcon("status")}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
              {paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-brand-champagne dark:text-white/45">
                    {hasActiveFilters ? t("orders.noOrdersMatchFilters") : t("orders.noOrders")}
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order, index) => (
                  <tr
                    key={order.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => router.push(`/admin/orders/${order.id}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        router.push(`/admin/orders/${order.id}`);
                      }
                    }}
                    className={
                      index % 2 === 0
                        ? "cursor-pointer bg-white dark:bg-[#211f1c]"
                        : "cursor-pointer bg-[#faf8f6] dark:bg-white/[0.02]"
                    }
                  >
                    <td className="whitespace-nowrap px-3 py-3 sm:px-6 sm:py-4">
                      <div className="flex items-center gap-1 sm:gap-2">
                        <span className="font-mono text-xs text-[#211f1c] dark:text-white sm:text-sm">
                          #{order.id.slice(0, 8)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyOrderId(order.id);
                          }}
                          className="text-brand-champagne hover:text-pink-900"
                          title={t("orders.copyOrderId")}
                        >
                          {copiedOrderId === order.id ? (
                            <Check className="h-3 w-3 text-pink-900 sm:h-4 sm:w-4" />
                          ) : (
                            <Copy className="h-3 w-3 sm:h-4 sm:w-4" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td
                      className={`${ADMIN_COL_SECONDARY} whitespace-nowrap px-3 py-3 text-xs text-brand-champagne sm:px-6 sm:py-4 sm:text-sm`}
                    >
                      {new Date(order.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 sm:px-6 sm:py-4">
                      <div className="text-xs sm:text-sm">
                        <div className="font-medium text-[#211f1c] dark:text-white">
                          {order.user.name || "N/A"}
                        </div>
                        <div className="max-w-[150px] truncate text-xs text-brand-champagne">
                          {order.user.email}
                        </div>
                      </div>
                    </td>
                    <td
                      className={`${ADMIN_COL_SECONDARY} whitespace-nowrap px-3 py-3 text-center text-xs text-brand-champagne sm:px-6 sm:py-4 sm:text-sm`}
                    >
                      {order.items.length}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center text-xs font-medium text-[#211f1c] dark:text-white sm:px-6 sm:py-4 sm:text-sm">
                      {formatPrice(parseFloat(order.total))}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center sm:px-6 sm:py-4">
                      <select
                        value={order.status}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleStatusUpdate(order.id, e.target.value as OrderStatus);
                        }}
                        className={`cursor-pointer rounded-full border-0 px-2 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-pink-900 sm:px-3 ${getStatusColor(order.status)}`}
                      >
                        <option value="PENDING">{t("orders.pending")}</option>
                        <option value="PROCESSING">{t("orders.processing")}</option>
                        <option value="SHIPPED">{t("orders.shipped")}</option>
                        <option value="DELIVERED">{t("orders.delivered")}</option>
                        <option value="CANCELLED">{t("orders.cancelled")}</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-brand-champagne/15 px-6 py-4 dark:border-white/10">
            <div className="text-sm text-brand-champagne dark:text-white/45">
              {t("table.showing")} {startIndex + 1} {t("table.to")} {Math.min(endIndex, filteredAndSortedOrders.length)} {t("table.of")}{" "}
              {filteredAndSortedOrders.length} {t("table.entries")}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="flex items-center gap-1 border-brand-champagne/30"
              >
                <ChevronLeft className="h-4 w-4" />
                {t("table.previous")}
              </Button>
              {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 10) {
                  pageNum = i + 1;
                } else if (currentPage <= 5) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 4) {
                  pageNum = totalPages - 9 + i;
                } else {
                  pageNum = currentPage - 4 + i;
                }
                return (
                  <Button
                    key={pageNum}
                    variant={currentPage === pageNum ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(pageNum)}
                    className={
                      currentPage === pageNum
                        ? "bg-brand-black text-white hover:bg-pink-900"
                        : "border-brand-champagne/30"
                    }
                  >
                    {pageNum}
                  </Button>
                );
              })}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="flex items-center gap-1 border-brand-champagne/30"
              >
                {t("table.next")}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <ShipOrderTrackingModal
        isOpen={!!shipOrderId}
        isSubmitting={shipSubmitting}
        onClose={() => setShipOrderId(null)}
        onConfirm={(trackingUrl) => {
          void confirmListShip(trackingUrl);
        }}
      />
    </div>
  );
}
