"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { Search, Plus, Pencil, Trash2, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface Attribute {
  id: string;
  category: string;
  values: string[];
  createdAt: string;
  updatedAt: string;
  usageCount?: number;
  valueCount?: number;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type SortField = "category" | "valueCount" | "usageCount" | "createdAt";
type SortDirection = "asc" | "desc";

export default function AdminAttributesPage() {
  const { t } = useLanguage();
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [sortField, setSortField] = useState<SortField>("category");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setCurrentPage(1); // Reset to first page on search
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchAttributes();
  }, [currentPage, entriesPerPage, debouncedSearchQuery, sortField, sortDirection]);

  const fetchAttributes = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: entriesPerPage.toString(),
        sortField: sortField,
        sortDirection: sortDirection,
      });
      if (debouncedSearchQuery.trim()) {
        params.append("search", debouncedSearchQuery.trim());
      }

      const res = await fetch(`/api/attributes?${params.toString()}`);
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Unknown error" }));
        console.error("❌ Failed to fetch attributes:", res.status, res.statusText, errorData);
        toast(t("admin.attributes.fetchFailedDetail", { detail: `${errorData.error || res.statusText} (${res.status})` }), "error");
        setAttributes([]);
        return;
      }
      
      const data = await res.json();
      const attributesArray = Array.isArray(data.attributes) 
        ? data.attributes 
        : Array.isArray(data)
        ? data
        : [];
      
      console.log("✅ Attributes fetched successfully:", attributesArray.length, "attributes");
      setAttributes(attributesArray);
      setPagination(data.pagination || pagination);
    } catch (error: any) {
      console.error("❌ Error fetching attributes:", error);
      toast(t("admin.attributes.fetchFailedDetail", { detail: error?.message || t("toasts.networkError") }), "error");
      setAttributes([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string, category: string) => {
    if (!confirm(t("admin.attributes.deleteConfirmNamed", { name: category }))) {
      return;
    }

    try {
      const res = await fetch(`/api/attributes/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast(t("admin.attributes.deleteSuccessNamed", { name: category }), "success");
        fetchAttributes();
      } else {
        const data = await res.json();
        toast(data.error || t("admin.attributes.deleteFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to delete attribute:", error);
      toast(t("admin.attributes.deleteFailedRetry"), "error");
    }
  };

  // Handle search change
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  // Handle sort
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
    setCurrentPage(1);
  };

  // Get sort icon
  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-4 w-4 ml-1 text-brand-champagne dark:text-white/40" />;
    }
    return sortDirection === "asc" 
      ? <ArrowUp className="h-4 w-4 ml-1 text-pink-900" />
      : <ArrowDown className="h-4 w-4 ml-1 text-pink-900" />;
  };

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (isLoading && attributes.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-brand-champagne/25 border-t-pink-900"></div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.attributes.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.attributes.breadcrumbAttributes")} · {t("admin.attributes.breadcrumbAll")}
          </p>
        </div>
                <Link href="/admin/attributes/new" className="flex-shrink-0">
          <Button className="w-full bg-brand-black text-white hover:bg-pink-900 sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            {t("admin.attributes.addNew")}
          </Button>
        </Link>

      </div>

      {/* Search and Filter Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Left side: Entries Dropdown */}
            <div className="flex items-center gap-2">
              <label className="text-sm text-brand-champagne dark:text-white/50">{t("admin.attributes.showing")}</label>
              <select
                value={entriesPerPage}
                onChange={(e) => {
                  setEntriesPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-sm text-brand-champagne dark:text-white/50">{t("admin.attributes.entries")}</span>
            </div>

            <div className="relative max-w-md flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne dark:text-white/40" />
              <input
                type="text"
                placeholder={t("admin.attributes.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="w-full rounded-md border border-brand-champagne/25 bg-white py-2 pl-10 pr-4 text-sm text-[#211f1c] placeholder:text-brand-champagne/80 focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-white/35"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Attributes Table */}
      <Card className="overflow-hidden border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2]/80 dark:bg-white/[0.03]">
                  <th 
                    className="px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider cursor-pointer"
                    onClick={() => handleSort("category")}
                  >
                    <div className="flex items-center">
                      {t("admin.attributes.colCategory")}
                      {getSortIcon("category")}
                    </div>
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    {t("admin.attributes.colValues")}
                  </th>
                  <th 
                    className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider cursor-pointer`}
                    onClick={() => handleSort("valueCount")}
                  >
                    <div className="flex items-center">
                      {t("admin.attributes.colValueCount")}
                      {getSortIcon("valueCount")}
                    </div>
                  </th>
                  <th 
                    className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider cursor-pointer`}
                    onClick={() => handleSort("usageCount")}
                  >
                    <div className="flex items-center">
                      {t("admin.attributes.colUsage")}
                      {getSortIcon("usageCount")}
                    </div>
                  </th>
                  <th 
                    className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider cursor-pointer`}
                    onClick={() => handleSort("createdAt")}
                  >
                    <div className="flex items-center">
                      {t("admin.attributes.colCreated")}
                      {getSortIcon("createdAt")}
                    </div>
                  </th>
                  <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {!Array.isArray(attributes) || attributes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-16 text-center"
                    >
                      <div className="flex flex-col items-center gap-3">
                        <div className="text-brand-champagne dark:text-white/40 text-4xl">📦</div>
                        <div className="text-brand-champagne dark:text-white/45 font-medium">
                          {searchQuery ? t("admin.attributes.noAttributesSearch") : t("admin.attributes.noAttributes")}
                        </div>
                        {!searchQuery && (
                          <Link href="/admin/attributes/new">
                            <Button className="bg-brand-black text-white hover:bg-pink-900">
                              <Plus className="h-4 w-4 mr-2" />
                              {t("admin.attributes.createFirst")}
                            </Button>
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  attributes.map((attribute) => {
                    const displayValues = attribute.values.slice(0, 3);
                    const remainingCount = attribute.values.length - 3;
                    return (
                      <tr
                        key={attribute.id}
                        className="transition-colors"
                      >
                        {/* Category Column */}
                        <td className="px-6 py-4">
                          <span className="text-sm font-medium text-[#211f1c] dark:text-white capitalize">
                            {attribute.category}
                          </span>
                        </td>

                        {/* Values Column */}
                        <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                          <div className="flex flex-wrap gap-1.5">
                            {displayValues.map((value, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca border border-pink-900/15 dark:border-brand-sweet-bianca/20"
                              >
                                {value}
                              </span>
                            ))}
                            {remainingCount > 0 && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#f4f0eb] text-brand-champagne-dark dark:bg-white/10 dark:text-white/55 border border-brand-champagne/20 dark:border-white/10">
                                {t("admin.attributes.moreCount", { count: String(remainingCount) })}
                              </span>
                            )}
                            {attribute.values.length === 0 && (
                              <span className="text-xs text-brand-champagne dark:text-white/40 italic">{t("admin.attributes.noValues")}</span>
                            )}
                          </div>
                        </td>

                        {/* Value Count Column */}
                        <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                          <span className="text-sm text-[#211f1c] dark:text-white font-medium">
                            {attribute.valueCount || attribute.values.length}
                          </span>
                        </td>

                        {/* Usage Count Column */}
                        <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                          <span className="text-sm text-[#211f1c] dark:text-white font-medium">
                            {attribute.usageCount || 0}
                          </span>
                          <span className="text-xs text-brand-champagne dark:text-white/45 ml-1">
                            {attribute.usageCount === 1 ? t("admin.attributes.product") : t("admin.attributes.products")}
                          </span>
                        </td>

                        {/* Created Date Column */}
                        <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                          <span className="text-sm text-[#211f1c] dark:text-white">
                            {formatDate(attribute.createdAt)}
                          </span>
                        </td>

                        {/* Actions Column */}
                        <td className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}>
                          <AdminRowActions
                            menuLabel={t("common.actions")}
                            actions={[
                              {
                                id: "edit",
                                label: t("common.edit"),
                                icon: <Pencil className="h-3.5 w-3.5" />,
                                iconOnly: true,
                                title: t("common.edit"),
                                href: `/admin/attributes/${attribute.id}`,
                              },
                              {
                                id: "delete",
                                label: t("common.delete"),
                                icon: <Trash2 className="h-3.5 w-3.5" />,
                                iconOnly: true,
                                title: t("common.delete"),
                                variant: "destructive",
                                onClick: () => handleDelete(attribute.id, attribute.category),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.totalPages > 0 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-brand-champagne dark:text-white/50">
                  {t("admin.attributes.showingRange", {
                    from: String(((currentPage - 1) * entriesPerPage) + 1),
                    to: String(Math.min(currentPage * entriesPerPage, pagination.total)),
                    total: String(pagination.total),
                  })}
                </div>
                <div className="flex items-center gap-2 mx-auto sm:mx-0">
                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 hover:bg-[#f7f5f2]/80 dark:hover:bg-white/[0.04] disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {Array.from(
                    { length: pagination.totalPages },
                    (_, i) => i + 1
                  )
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === pagination.totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                    )
                    .map((page, idx, arr) => (
                      <div key={page} className="flex items-center gap-1">
                        {idx > 0 && arr[idx - 1] !== page - 1 && (
                          <span className="px-2 text-brand-champagne dark:text-white/40">...</span>
                        )}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
 currentPage === page
 ? "bg-brand-black text-white"
 : "border border-brand-champagne/25 dark:border-white/10 text-[#211f1c] dark:text-white/80 hover:bg-[#f7f5f2]/80 dark:hover:bg-white/[0.04]"
 }`}
                        >
                          {page}
                        </button>
                        {idx < arr.length - 1 &&
                          arr[idx + 1] !== page + 1 && (
                            <span className="px-2 text-brand-champagne dark:text-white/40">...</span>
                          )}
                      </div>
                    ))}

                  <button
                    onClick={() =>
                      setCurrentPage((prev) =>
                        Math.min(pagination.totalPages, prev + 1)
                      )
                    }
                    disabled={currentPage === pagination.totalPages}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 hover:bg-[#f7f5f2]/80 dark:hover:bg-white/[0.04] disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

