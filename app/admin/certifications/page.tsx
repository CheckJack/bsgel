"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import {
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Trash2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  Users,
  X,
  Loader2,
} from "lucide-react";

interface Certification {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  isSystem?: boolean;
  categories: {
    id: string;
    name: string;
    slug: string;
  }[];
  userCount: number;
  createdAt: string;
  updatedAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface User {
  id: string;
  name: string | null;
  email: string;
  createdAt: string;
  totalSpent: number;
  orderCount: number;
}

type SortField = "name" | "userCount" | "createdAt" | "updatedAt";
type SortDirection = "asc" | "desc";
type StatusFilter = "all" | "active" | "inactive";

export default function AdminCertificationsPage() {
  const { t } = useLanguage();
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [togglingStatus, setTogglingStatus] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [selectedCertification, setSelectedCertification] = useState<Certification | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState<Pagination>({
    page: 1,
    limit: 20,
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
    fetchCertifications();
  }, [debouncedSearchQuery, currentPage, entriesPerPage, statusFilter, sortField, sortDirection]);

  const fetchCertifications = async () => {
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

      if (statusFilter !== "all") {
        params.append("isActive", statusFilter === "active" ? "true" : "false");
      }

      const res = await fetch(`/api/certifications?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setCertifications(Array.isArray(data.certifications) ? data.certifications : []);
        setPagination(data.pagination || pagination);
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("admin.certifications.fetchFailed"), "error");
        setCertifications([]);
      }
    } catch (error) {
      console.error("Failed to fetch certifications:", error);
      toast(t("common.errorOccurred"), "error");
      setCertifications([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async (certificationId: string, page: number = 1) => {
    try {
      setUsersLoading(true);
      const res = await fetch(`/api/certifications/${certificationId}/users?page=${page}&limit=20`);
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
        setUsersPagination(data.pagination || usersPagination);
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("admin.certifications.fetchUsersFailed"), "error");
        setUsers([]);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
      toast(t("common.errorOccurred"), "error");
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  const handleViewUsers = async (certification: Certification) => {
    setSelectedCertification(certification);
    setShowUsersModal(true);
    setUsersPage(1);
    await fetchUsers(certification.id, 1);
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean, isSystem?: boolean) => {
    if (isSystem) {
      toast("System certifications cannot be deactivated", "warning");
      return;
    }
    setTogglingStatus(id);
    try {
      const res = await fetch(`/api/certifications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      });

      if (res.ok) {
        const updated = await res.json();
        setCertifications((prev) =>
          prev.map((cert) => (cert.id === id ? updated : cert))
        );
        toast(!currentStatus ? t("admin.certifications.activated") : t("admin.certifications.deactivated"), "success");
      } else {
        const data = await res.json();
        toast(data.error || t("admin.certifications.updateStatusFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to toggle status:", error);
      toast(t("common.errorOccurred"), "error");
    } finally {
      setTogglingStatus(null);
    }
  };

  const handleDelete = async (id: string, name: string, isSystem?: boolean) => {
    if (isSystem) {
      toast("System certifications cannot be deleted", "warning");
      return;
    }
    if (
      !confirm(
        `Are you sure you want to delete the certification "${name}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/certifications/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast(t("admin.certifications.deleteSuccess"), "success");
        fetchCertifications();
      } else {
        const data = await res.json();
        toast(data.error || t("admin.certifications.deleteFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to delete certification:", error);
      toast(t("admin.certifications.deleteFailed"), "error");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
    setCurrentPage(1);
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-4 w-4 ml-1 text-brand-champagne" />;
    }
    return sortDirection === "asc" ? (
      <ArrowUp className="h-4 w-4 ml-1 text-pink-900 dark:text-brand-sweet-bianca" />
    ) : (
      <ArrowDown className="h-4 w-4 ml-1 text-pink-900 dark:text-brand-sweet-bianca" />
    );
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

  // Truncate description
  const truncateDescription = (text: string | null, maxLength: number = 80) => {
    if (!text) return "—";
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(amount);
  };

  return (
    <div>
      {/* Header with Title and Breadcrumb */}
      <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Certifications
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Professional certification programs
        </p>
      </div>

      {/* Search and Filter Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Left side: Filters */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center flex-1">
              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <Filter className="h-4 w-4 text-brand-champagne" />
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as StatusFilter);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              {/* Entries Per Page */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-brand-champagne dark:text-brand-champagne">Show:</span>
                <select
                  value={entriesPerPage}
                  onChange={(e) => {
                    setEntriesPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                >
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>
            </div>

            {/* Right side: Search and Add Button */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center flex-1 lg:flex-initial lg:max-w-2xl">
              {/* Search Bar */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                  <input
                    type="text"
                    placeholder={t("admin.certifications.searchPlaceholder")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
                  />
                </div>
              </div>

              {/* Add New Button */}
              <Link href="/admin/certifications/new" className="flex-shrink-0">
                <Button className="bg-brand-black text-white hover:bg-pink-900 w-full sm:w-auto">
                  <Plus className="h-4 w-4 mr-2" />
                  Add new
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Certifications Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          {isLoading && certifications.length === 0 ? (
            <div className="flex items-center justify-center min-h-[400px]">
              <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
            </div>
          ) : !Array.isArray(certifications) || certifications.length === 0 ? (
            <div className="text-center py-12 px-6">
              <div className="max-w-md mx-auto">
                <div className="mb-4">
                  <div className="mx-auto w-16 h-16 bg-[#f7f5f2] dark:bg-white/10 rounded-full flex items-center justify-center">
                    <Search className="h-8 w-8 text-brand-champagne" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-[#211f1c] dark:text-white mb-2">
                  {t("admin.certifications.noCertifications")}
                </h3>
                <p className="text-sm text-brand-champagne dark:text-brand-champagne mb-6">
                  {debouncedSearchQuery || statusFilter !== "all"
                    ? t("admin.certifications.adjustFilters")
                    : t("admin.certifications.emptyHint")}
                </p>
                {!debouncedSearchQuery && statusFilter === "all" && (
                  <Link href="/admin/certifications/new">
                    <Button className="bg-brand-black text-white hover:bg-pink-900">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Certification
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                      <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                        <button
                          onClick={() => handleSort("name")}
                          className="flex items-center hover:text-[#211f1c] dark:hover:text-white"
                        >
                          Name {getSortIcon("name")}
                        </button>
                      </th>
                      <th
                        className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                      >
                        Description
                      </th>
                      <th
                        className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                      >
                        Categories
                      </th>
                      <th
                        className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                      >
                        <button
                          onClick={() => handleSort("userCount")}
                          className="flex items-center hover:text-[#211f1c] dark:hover:text-white"
                        >
                          Users {getSortIcon("userCount")}
                        </button>
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                        Status
                      </th>
                      <th
                        className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                      >
                        <button
                          onClick={() => handleSort("createdAt")}
                          className="flex items-center hover:text-[#211f1c] dark:hover:text-white"
                        >
                          Created {getSortIcon("createdAt")}
                        </button>
                      </th>
                      <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                    {certifications.map((certification) => (
                      <tr
                        key={certification.id}
                        className="transition-colors"
                      >
                        {/* Name Column */}
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-[#211f1c] dark:text-white truncate max-w-xs">
                                  {certification.name}
                                </p>
                                {certification.isSystem && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 flex-shrink-0">
                                    Final clients
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Description Column */}
                        <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                          <span
                            className="text-sm text-[#211f1c] dark:text-white"
                            title={certification.description || undefined}
                          >
                            {truncateDescription(certification.description)}
                          </span>
                        </td>

                        {/* Categories Column */}
                        <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                          <div className="flex flex-wrap gap-1">
                            {certification.categories.length > 0 ? (
                              certification.categories.map((category) => (
                                <span
                                  key={category.id}
                                  className="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-brand-sweet-bianca dark:bg-brand-sweet-bianca/10 text-pink-900 dark:text-brand-sweet-bianca"
                                >
                                  {category.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-sm text-brand-champagne dark:text-brand-champagne">None</span>
                            )}
                          </div>
                        </td>

                        {/* Users Column */}
                        <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                          {certification.isSystem ? (
                            <span className="text-sm text-brand-champagne dark:text-brand-champagne">
                              Auto (no cert)
                            </span>
                          ) : (
                            <button
                              onClick={() => handleViewUsers(certification)}
                              className="flex items-center gap-1 text-sm text-pink-900 dark:text-brand-sweet-bianca dark:text-brand-sweet-bianca hover:text-pink-900 dark:hover:text-brand-sweet-bianca font-medium"
                              disabled={certification.userCount === 0}
                            >
                              <Users className="h-4 w-4" />
                              {certification.userCount}
                            </button>
                          )}
                        </td>

                        {/* Status Column */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() =>
                                handleToggleStatus(
                                  certification.id,
                                  certification.isActive,
                                  certification.isSystem
                                )
                              }
                              disabled={
                                togglingStatus === certification.id ||
                                !!certification.isSystem
                              }
                              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:ring-offset-2 ${
 certification.isActive
 ? "bg-green-500"
 : "bg-brand-champagne/30 dark:bg-brand-champagne"
 } ${
 togglingStatus === certification.id ||
 certification.isSystem
 ? "opacity-50 cursor-not-allowed"
 : "cursor-pointer"
 }`}
                              title={
                                certification.isSystem
                                  ? "System certifications stay active"
                                  : certification.isActive
                                  ? t("admin.certifications.clickDeactivate")
                                  : t("admin.certifications.clickActivate")
                              }
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
 certification.isActive ? "translate-x-6" : "translate-x-1"
 }`}
                              />
                            </button>
                            <span
                              className={`text-xs font-medium ${
 certification.isActive
 ? "text-green-800 dark:text-green-200"
 : "text-brand-champagne dark:text-brand-champagne"
 }`}
                            >
                              {certification.isActive ? t("admin.certifications.active") : t("admin.certifications.inactive")}
                            </span>
                          </div>
                        </td>

                        {/* Created Date Column */}
                        <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                          <span className="text-sm text-[#211f1c] dark:text-white">
                            {formatDate(certification.createdAt)}
                          </span>
                        </td>

                        {/* Actions Column */}
                        <td className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}>
                          <AdminRowActions
                            menuLabel={t("common.actions")}
                            actions={[
                              {
                                id: "edit",
                                label: "Edit",
                                icon: <Edit className="h-3.5 w-3.5" />,
                                href: `/admin/certifications/${certification.id}`,
                              },
                              !certification.isSystem
                                ? {
                                    id: "delete",
                                    label:
                                      deletingId === certification.id
                                        ? "Deleting..."
                                        : "Delete",
                                    icon:
                                      deletingId === certification.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                      ),
                                    variant: "destructive",
                                    disabled: deletingId === certification.id,
                                    onClick: () =>
                                      handleDelete(
                                        certification.id,
                                        certification.name,
                                        certification.isSystem
                                      ),
                                  }
                                : null,
                            ]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2] dark:bg-white/[0.03]">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="text-sm text-[#211f1c] dark:text-white/80">
                      Showing {Math.min((currentPage - 1) * entriesPerPage + 1, pagination.total)}{" "}
                      to {Math.min(currentPage * entriesPerPage, pagination.total)} of{" "}
                      {pagination.total} certifications
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1 || isLoading}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                          let pageNum: number;
                          if (pagination.totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= pagination.totalPages - 2) {
                            pageNum = pagination.totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          return (
                            <button
                              key={pageNum}
                              onClick={() => setCurrentPage(pageNum)}
                              className={`px-3 py-1 rounded text-sm ${
 currentPage === pageNum
 ? "bg-pink-900 text-white"
 : "border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white/80 border border-brand-champagne/25 dark:border-white/10 "
 }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))
                        }
                        disabled={currentPage === pagination.totalPages || isLoading}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Users Modal */}
      {showUsersModal && selectedCertification && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
            <CardContent className="p-0 flex flex-col h-full">
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-brand-champagne/15 dark:border-white/10">
                <div>
                  <h2 className="text-xl font-bold text-[#211f1c] dark:text-white">
                    Users with {selectedCertification.name}
                  </h2>
                  <p className="text-sm text-brand-champagne dark:text-brand-champagne mt-1">
                    {usersPagination.total} user{usersPagination.total !== 1 ? "s" : ""} total
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowUsersModal(false);
                    setSelectedCertification(null);
                    setUsers([]);
                  }}
                  className="p-2 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-brand-champagne" />
                </button>
              </div>

              {/* Users List */}
              <div className="flex-1 overflow-y-auto p-6">
                {usersLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
                  </div>
                ) : users.length === 0 ? (
                  <div className="text-center py-12">
                    <Users className="h-12 w-12 text-brand-champagne mx-auto mb-4" />
                    <p className="text-brand-champagne dark:text-brand-champagne">
                      No users have this certification
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-brand-champagne/15 dark:border-white/10">
                          <th className="px-4 py-3 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase">
                            Name
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase">
                            Email
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase">
                            Orders
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase">
                            Total Spent
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase">
                            Joined
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                        {users.map((user) => (
                          <tr key={user.id}>
                            <td className="px-4 py-3 text-sm text-[#211f1c] dark:text-white">
                              {user.name || "—"}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#211f1c] dark:text-white">
                              {user.email}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#211f1c] dark:text-white">
                              {user.orderCount}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#211f1c] dark:text-white">
                              {formatCurrency(user.totalSpent)}
                            </td>
                            <td className="px-4 py-3 text-sm text-[#211f1c] dark:text-white">
                              {formatDate(user.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Pagination */}
              {usersPagination.totalPages > 1 && (
                <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2] dark:bg-white/[0.03]">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-[#211f1c] dark:text-white/80">
                      Page {usersPage} of {usersPagination.totalPages}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const newPage = Math.max(1, usersPage - 1);
                          setUsersPage(newPage);
                          fetchUsers(selectedCertification.id, newPage);
                        }}
                        disabled={usersPage === 1 || usersLoading}
                      >
                        <ChevronLeft className="h-4 w-4" />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const newPage = Math.min(usersPagination.totalPages, usersPage + 1);
                          setUsersPage(newPage);
                          fetchUsers(selectedCertification.id, newPage);
                        }}
                        disabled={usersPage === usersPagination.totalPages || usersLoading}
                      >
                        Next
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
