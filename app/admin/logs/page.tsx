"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useSession } from "next-auth/react";
import {
  FileText,
  Search,
  Filter,
  X,
  Eye,
  Trash2,
  Copy,
  Check,
  ChevronDown,
  Clock,
  Globe,
} from "lucide-react";
import { AdminLogActionType } from "@prisma/client";
import { Pagination } from "@/components/ui/pagination";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";

const metaChipClass =
  "inline-flex min-h-[3.25rem] items-center gap-2 rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/80 px-2.5 py-1.5 dark:border-white/10 dark:bg-white/[0.04]";

interface AdminLog {
  id: string;
  actionType: AdminLogActionType;
  resourceType: string;
  resourceId: string | null;
  description: string;
  details: any;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: any;
  createdAt: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
}

interface LogDetailModalProps {
  log: AdminLog | null;
  isOpen: boolean;
  onClose: () => void;
}

const fieldClass =
  "w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] transition-colors focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white";

function getActionBadgeColor(actionType: AdminLogActionType) {
  switch (actionType) {
    case "CREATE":
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
    case "UPDATE":
      return "bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca";
    case "DELETE":
      return "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300";
    case "APPROVE":
      return "bg-pink-900 text-white";
    case "REJECT":
      return "bg-[#f4f0eb] text-brand-champagne-dark dark:bg-white/10 dark:text-brand-sweet-bianca";
    default:
      return "bg-brand-black text-white dark:bg-white dark:text-brand-black";
  }
}

function formatValue(value: any): string {
  if (value === null || value === undefined) return "N/A";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const sec = Math.round((now - then) / 1000);
  if (Number.isNaN(then)) return "";
  if (sec < 60) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  if (day < 30) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}

function userInitials(name: string | null, email: string): string {
  const source = (name || email || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function LogDetailModal({ log, isOpen, onClose }: LogDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [showTechnical, setShowTechnical] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setShowTechnical(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, onClose]);

  if (!log || !isOpen || !mounted) return null;

  const displayName = log.user.name || log.user.email;
  const hasChanges = !!(log.details?.changes && Object.keys(log.details.changes).length);
  const hasBeforeAfter = !!(log.details?.before || log.details?.after);
  const hasTechnical = !!(log.metadata || log.userAgent);
  const whenLabel = relativeTime(log.createdAt);
  const whenValue = new Date(log.createdAt).toLocaleString();

  const copyResourceId = async () => {
    if (!log.resourceId) return;
    try {
      await navigator.clipboard.writeText(log.resourceId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard may be blocked */
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-detail-title"
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky header */}
        <div className="flex flex-shrink-0 items-start justify-between gap-3 border-b border-brand-champagne/20 p-5 dark:border-white/10 sm:p-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="mt-0.5 flex-shrink-0 rounded-md bg-pink-900 p-2 text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="mb-1.5 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    getActionBadgeColor(log.actionType)
                  )}
                >
                  {log.actionType}
                </span>
                <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                  {log.resourceType}
                </span>
              </div>
              <h2
                id="log-detail-title"
                className="text-lg font-semibold leading-snug tracking-tight text-[#211f1c] dark:text-white sm:text-xl"
              >
                {log.description}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex-shrink-0 rounded-full p-1.5 text-brand-champagne transition-colors hover:bg-brand-sweet-bianca/50 hover:text-brand-black dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
          {/* Meta strip — equal-height chips */}
          <div className="flex flex-wrap items-stretch gap-2">
            <div className={metaChipClass}>
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-pink-900 text-[11px] font-semibold text-white">
                {userInitials(log.user.name, log.user.email)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium leading-tight text-[#211f1c] dark:text-white">
                  {displayName}
                </p>
                <p className="truncate text-[11px] leading-tight text-brand-champagne dark:text-white/40">
                  {log.user.name ? log.user.email : "Admin"}
                </p>
              </div>
            </div>

            <div className={metaChipClass} title={whenValue}>
              <Clock className="h-4 w-4 flex-shrink-0 text-brand-champagne dark:text-white/45" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium leading-tight text-[#211f1c] dark:text-white">
                  {whenValue}
                </p>
                <p className="truncate text-[11px] leading-tight text-brand-champagne dark:text-white/40">
                  {whenLabel}
                </p>
              </div>
            </div>

            {log.ipAddress && (
              <div className={metaChipClass}>
                <Globe className="h-4 w-4 flex-shrink-0 text-brand-champagne dark:text-white/45" />
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm font-medium leading-tight text-[#211f1c] dark:text-white">
                    {log.ipAddress}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-brand-champagne dark:text-white/40">
                    IP address
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Resource ID */}
          {log.resourceId && (
            <div>
              <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne dark:text-white/45">
                Resource ID
              </p>
              <div className="flex items-center gap-2 rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]">
                <code className="min-w-0 flex-1 truncate font-mono text-xs text-[#211f1c] dark:text-white/90">
                  {log.resourceId}
                </code>
                <button
                  type="button"
                  onClick={copyResourceId}
                  className="inline-flex flex-shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-pink-900 transition-colors hover:bg-brand-sweet-bianca/50 dark:text-brand-sweet-bianca dark:hover:bg-white/10"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Changes */}
          {hasChanges && (
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne dark:text-white/45">
                Changes Made
              </p>
              <div className="space-y-3">
                {Object.entries(log.details.changes).map(([key, change]: [string, any]) => (
                  <div
                    key={key}
                    className="rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 p-3 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="mb-2 text-sm font-medium text-[#211f1c] dark:text-white">
                      {key}
                    </div>
                    <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-red-600 dark:text-red-400">From</span>
                        <pre className="mt-1 max-h-40 overflow-auto rounded-md border border-brand-champagne/15 bg-white p-2 text-[#211f1c] dark:border-white/10 dark:bg-[#282521] dark:text-white/80">
                          {formatValue(change.from)}
                        </pre>
                      </div>
                      <div>
                        <span className="text-emerald-700 dark:text-emerald-300">To</span>
                        <pre className="mt-1 max-h-40 overflow-auto rounded-md border border-brand-champagne/15 bg-white p-2 text-[#211f1c] dark:border-white/10 dark:bg-[#282521] dark:text-white/80">
                          {formatValue(change.to)}
                        </pre>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Before / After */}
          {hasBeforeAfter && (
            <div>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne dark:text-white/45">
                Full Details
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {log.details.before && (
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-red-600 dark:text-red-400">
                      Before
                    </span>
                    <pre className="max-h-56 overflow-auto rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 p-3 text-xs text-[#211f1c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80">
                      {formatValue(log.details.before)}
                    </pre>
                  </div>
                )}
                {log.details.after && (
                  <div>
                    <span className="mb-1.5 block text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      After
                    </span>
                    <pre className="max-h-56 overflow-auto rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 p-3 text-xs text-[#211f1c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80">
                      {formatValue(log.details.after)}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Technical (collapsed) */}
          {hasTechnical && (
            <div className="rounded-md border border-brand-champagne/15 dark:border-white/10">
              <button
                type="button"
                onClick={() => setShowTechnical((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm font-medium text-[#211f1c] dark:text-white"
              >
                <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-brand-champagne dark:text-white/45">
                  Technical details
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-brand-champagne transition-transform dark:text-white/45",
                    showTechnical && "rotate-180"
                  )}
                />
              </button>
              {showTechnical && (
                <div className="space-y-4 border-t border-brand-champagne/15 px-3 py-3 dark:border-white/10">
                  {log.metadata && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                        Metadata
                      </p>
                      <pre className="max-h-48 overflow-auto rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 p-3 text-xs text-[#211f1c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80">
                        {formatValue(log.metadata)}
                      </pre>
                    </div>
                  )}
                  {log.userAgent && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                        User Agent
                      </p>
                      <p className="rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 p-3 text-xs leading-relaxed text-[#211f1c] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80">
                        {log.userAgent}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky footer */}
        <div className="flex flex-shrink-0 justify-end border-t border-brand-champagne/20 p-4 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-brand-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-pink-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function AdminLogsPage() {
  const { t } = useLanguage();
  const { data: session } = useSession();
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState<AdminLog | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [filters, setFilters] = useState({
    userId: "",
    actionType: "",
    resourceType: "",
    startDate: "",
    endDate: "",
    search: "",
  });

  const [filterOptions, setFilterOptions] = useState<{
    actionTypes: string[];
    resourceTypes: string[];
    users: Array<{ id: string; name: string | null; email: string }>;
  }>({
    actionTypes: [],
    resourceTypes: [],
    users: [],
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const [showFilters, setShowFilters] = useState(false);
  const [isDeletingAll, setIsDeletingAll] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("page", pagination.page.toString());
      params.append("limit", pagination.limit.toString());

      if (filters.userId) params.append("userId", filters.userId);
      if (filters.actionType) params.append("actionType", filters.actionType);
      if (filters.resourceType) params.append("resourceType", filters.resourceType);
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);
      if (filters.search) params.append("search", filters.search);

      const response = await fetch(`/api/admin/logs?${params.toString()}`);
      const data = await response.json();

      if (response.ok) {
        setLogs(data.logs);
        setPagination(data.pagination);
        setFilterOptions(data.filters);
      }
    } catch (error) {
      console.error("Failed to fetch logs:", error);
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, filters]);

  useEffect(() => {
    if (session?.user?.role === "ADMIN") {
      fetchLogs();
    }
  }, [session, fetchLogs]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const clearFilters = () => {
    setFilters({
      userId: "",
      actionType: "",
      resourceType: "",
      startDate: "",
      endDate: "",
      search: "",
    });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleDeleteAll = async () => {
    if (
      !confirm(
        "Are you sure you want to delete ALL activity logs? This action cannot be undone."
      )
    ) {
      return;
    }

    setIsDeletingAll(true);
    try {
      const response = await fetch("/api/admin/logs", {
        method: "DELETE",
      });

      if (response.ok) {
        toast(t("toasts.logsDeleted"), "success");
        fetchLogs();
      } else {
        const data = await response.json();
        toast(data.error || t("toasts.logsDeleteFailed"), "error");
      }
    } catch (error) {
      console.error("Error deleting logs:", error);
      toast(t("toasts.logsDeleteError"), "error");
    } finally {
      setIsDeletingAll(false);
    }
  };

  const filtersActive =
    !!(
      filters.userId ||
      filters.actionType ||
      filters.resourceType ||
      filters.startDate ||
      filters.endDate ||
      filters.search
    );

  if (!session || session.user.role !== "ADMIN") {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-brand-champagne dark:text-white/50">Unauthorized</p>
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
            Admin Activity Logs
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            Track and monitor all admin actions
          </p>
        </div>
        <button
          onClick={handleDeleteAll}
          disabled={isDeletingAll || logs.length === 0}
          className="inline-flex items-center gap-2 rounded-md bg-pink-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
          {isDeletingAll ? "Deleting..." : "Delete All Logs"}
        </button>
      </div>

      <div className="space-y-4 rounded-md border border-brand-champagne/20 bg-white p-4 shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] sm:p-5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-champagne dark:text-white/40" />
          <input
            type="text"
            placeholder="Search logs by description..."
            value={filters.search}
            onChange={(e) => handleFilterChange("search", e.target.value)}
            className={cn(fieldClass, "pl-10")}
          />
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#211f1c] transition-colors hover:text-pink-900 dark:text-white dark:hover:text-brand-sweet-bianca"
        >
          <Filter className="h-4 w-4 text-brand-champagne dark:text-white/45" />
          {showFilters ? "Hide Filters" : "Show Filters"}
          {(filters.userId ||
            filters.actionType ||
            filters.resourceType ||
            filters.startDate ||
            filters.endDate) && (
            <span className="ml-1 rounded-full bg-pink-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
              Active
            </span>
          )}
        </button>

        {showFilters && (
          <div className="grid grid-cols-1 gap-4 border-t border-brand-champagne/15 pt-4 dark:border-white/10 md:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                User
              </label>
              <select
                value={filters.userId}
                onChange={(e) => handleFilterChange("userId", e.target.value)}
                className={fieldClass}
              >
                <option value="">All Users</option>
                {filterOptions.users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name || user.email}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                Action Type
              </label>
              <select
                value={filters.actionType}
                onChange={(e) => handleFilterChange("actionType", e.target.value)}
                className={fieldClass}
              >
                <option value="">All Actions</option>
                {filterOptions.actionTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                Resource Type
              </label>
              <select
                value={filters.resourceType}
                onChange={(e) => handleFilterChange("resourceType", e.target.value)}
                className={fieldClass}
              >
                <option value="">All Resources</option>
                {filterOptions.resourceTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => handleFilterChange("startDate", e.target.value)}
                className={fieldClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40">
                End Date
              </label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => handleFilterChange("endDate", e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>
        )}

        {filtersActive && (
          <button
            onClick={clearFilters}
            className="text-sm font-medium text-pink-900 transition-colors hover:text-brand-black dark:text-brand-sweet-bianca dark:hover:text-white"
          >
            Clear all filters
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-md border border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
          </div>
        ) : logs.length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-brand-champagne dark:text-white/45">
            <FileText className="mb-4 h-12 w-12 opacity-50" />
            <p>No logs found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                  <tr>
                    {[
                      "Date & Time",
                      "User",
                      "Action",
                      "Resource",
                      "Description",
                      "Actions",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne dark:text-white/40"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                    >
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[#211f1c] dark:text-white">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[#211f1c] dark:text-white">
                        {log.user.name || log.user.email}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2 py-1 text-xs font-semibold",
                            getActionBadgeColor(log.actionType)
                          )}
                        >
                          {log.actionType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[#211f1c] dark:text-white">
                        {log.resourceType}
                        {log.resourceId && (
                          <span className="text-brand-champagne dark:text-white/40">
                            {" "}
                            ({log.resourceId.slice(0, 8)}...)
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs truncate px-5 py-4 text-sm text-[#211f1c] dark:text-white">
                        {log.description}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm">
                        <button
                          onClick={() => {
                            setSelectedLog(log);
                            setIsModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 font-medium text-pink-900 transition-colors hover:text-brand-black dark:text-brand-sweet-bianca dark:hover:text-white"
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.total > 0 && (
              <div className="border-t border-brand-champagne/15 bg-[#f7f5f2]/50 px-5 py-4 dark:border-white/10 dark:bg-white/[0.02]">
                <div className="mb-4 flex items-center justify-between">
                  <div className="text-sm text-brand-champagne-dark/80 dark:text-white/50">
                    Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{" "}
                    {pagination.total} logs
                  </div>
                </div>
                {pagination.totalPages > 1 && (
                  <div className="flex justify-center">
                    <Pagination
                      currentPage={pagination.page}
                      totalPages={pagination.totalPages}
                      onPageChange={(page) =>
                        setPagination((prev) => ({
                          ...prev,
                          page,
                        }))
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      <LogDetailModal
        log={selectedLog}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedLog(null);
        }}
      />
    </div>
  );
}
