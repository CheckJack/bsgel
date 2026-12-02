"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
  FileText,
  Filter,
  ChevronDown,
  Copy,
  Eye,
  Download,
  ArrowUpDown,
  Mail,
} from "lucide-react";
import { toast, handleApiError, showLoadingToast, closeLoadingToast } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";
import { BlogNewsletterDialog } from "@/components/admin/blog-newsletter-dialog";

interface Blog {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: string;
  image: string | null;
  author: string | null;
  publishedAt: string | null;
  scheduledFor?: string | null;
  createdAt: string;
  updatedAt: string;
  assignedReviewerId?: string | null;
}

function isScheduledBlog(blog: Blog): boolean {
  if (blog.status === "PUBLISHED" || !blog.scheduledFor) return false;
  const when = new Date(blog.scheduledFor).getTime();
  return !Number.isNaN(when) && when > Date.now();
}

function getBlogStatusLabel(
  blog: Blog,
  translate: (key: string) => string
): string {
  if (blog.status === "PUBLISHED") return translate("admin.blogs.published");
  if (isScheduledBlog(blog)) return translate("admin.blogs.scheduled");
  if (
    blog.status === "PENDING_REVIEW" ||
    blog.status === "APPROVED" ||
    blog.status === "REJECTED" ||
    blog.status === "DRAFT"
  ) {
    return translate("admin.blogs.draft");
  }
  return blog.status;
}

function isPublishedStatus(status: string): boolean {
  return status === "PUBLISHED";
}

type SortField = "title" | "publishedAt" | "createdAt" | "updatedAt" | "status";
type SortOrder = "asc" | "desc";

function AdminBlogsPageContent() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [filteredBlogs, setFilteredBlogs] = useState<Blog[]>([]);
  const [selectedBlogs, setSelectedBlogs] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortField>("publishedAt");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [newsletterBlog, setNewsletterBlog] = useState<{
    id: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    fetchBlogs();
  }, []);

  // Sync search query with URL params from AdminHeader
  useEffect(() => {
    const urlSearchQuery = searchParams.get("search") || "";
    setSearchQuery(urlSearchQuery);
  }, [searchParams]);

  useEffect(() => {
    // Filter and sort blogs
    let filtered = [...blogs];

    // Apply status filter
    if (statusFilter) {
      if (statusFilter === "DRAFT") {
        filtered = filtered.filter((blog) => !isPublishedStatus(blog.status));
      } else {
        filtered = filtered.filter((blog) => blog.status === statusFilter);
      }
    }

    // Apply search filter
    if (searchQuery.trim()) {
      filtered = filtered.filter(
        (blog) =>
          blog.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          blog.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (blog.excerpt && blog.excerpt.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aValue: any;
      let bValue: any;

      switch (sortBy) {
        case "title":
          aValue = a.title.toLowerCase();
          bValue = b.title.toLowerCase();
          break;
        case "publishedAt":
          aValue = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
          bValue = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
          break;
        case "createdAt":
          aValue = new Date(a.createdAt).getTime();
          bValue = new Date(b.createdAt).getTime();
          break;
        case "updatedAt":
          aValue = new Date(a.updatedAt).getTime();
          bValue = new Date(b.updatedAt).getTime();
          break;
        case "status":
          aValue = a.status.toLowerCase();
          bValue = b.status.toLowerCase();
          break;
        default:
          return 0;
      }

      if (sortOrder === "asc") {
        return aValue > bValue ? 1 : aValue < bValue ? -1 : 0;
      } else {
        return aValue < bValue ? 1 : aValue > bValue ? -1 : 0;
      }
    });

    setFilteredBlogs(filtered);
    setCurrentPage(1); // Reset to first page on filter/sort change
  }, [searchQuery, statusFilter, blogs, sortBy, sortOrder]);

  const fetchBlogs = async () => {
    try {
      const res = await fetch("/api/blogs");
      if (res.ok) {
        const data = await res.json();
        setBlogs(data);
        setFilteredBlogs(data);
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to fetch blogs:", error);
      handleApiError(error, "load blog posts");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t("admin.blogs.deleteConfirm"))) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/blogs/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast(t("admin.blogs.deleteSuccess"), "success");
        fetchBlogs();
        setSelectedBlogs((prev) => {
          const newSet = new Set(prev);
          newSet.delete(id);
          return newSet;
        });
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to delete blog:", error);
      handleApiError(error, "delete blog post");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDuplicate = async (id: string) => {
    setIsDuplicating(id);
    try {
      const res = await fetch(`/api/blogs/${id}/duplicate`, {
        method: "POST",
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("admin.blogs.duplicateSuccessNamed", { title: data.title }), "success");
        fetchBlogs();
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to duplicate blog:", error);
      handleApiError(error, "duplicate blog post");
    } finally {
      setIsDuplicating(null);
    }
  };

  const handleSelectBlog = (blogId: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }
    setSelectedBlogs((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(blogId)) {
        newSet.delete(blogId);
      } else {
        newSet.add(blogId);
      }
      return newSet;
    });
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const currentPageItems = paginatedBlogs.map((b) => b.id);
      setSelectedBlogs(new Set(currentPageItems));
    } else {
      setSelectedBlogs(new Set());
    }
  };

  const handleBulkDelete = async () => {
    if (selectedBlogs.size === 0) {
      toast(t("admin.blogs.selectAtLeastOne"), "warning");
      return;
    }

    const confirmMessage = `Are you sure you want to delete ${selectedBlogs.size} blog post(s)? This action cannot be undone.`;
    if (!confirm(confirmMessage)) {
      return;
    }

    setIsBulkDeleting(true);
    const loadingToastId = showLoadingToast(`Deleting ${selectedBlogs.size} blog post(s)...`);
    
    try {
      const res = await fetch("/api/blogs/bulk", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          blogIds: Array.from(selectedBlogs),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("admin.blogs.deleteCountSuccess", { count: String(data.count) }), "success");
        setSelectedBlogs(new Set());
        fetchBlogs();
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to bulk delete blogs:", error);
      handleApiError(error, "delete blog posts");
    } finally {
      closeLoadingToast(loadingToastId);
      setIsBulkDeleting(false);
    }
  };

  const handleBulkStatusChange = async (status: "DRAFT" | "PUBLISHED") => {
    if (selectedBlogs.size === 0) {
      toast(t("admin.blogs.selectAtLeastOne"), "warning");
      return;
    }

    setIsBulkUpdating(true);
    const loadingToastId = showLoadingToast(`Updating ${selectedBlogs.size} blog post(s) to ${status}...`);
    
    try {
      const res = await fetch("/api/blogs/bulk", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          blogIds: Array.from(selectedBlogs),
          status,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("admin.blogs.updateCountStatus", { count: String(data.count), status }), "success");
        setSelectedBlogs(new Set());
        fetchBlogs();
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw { response: res, error: errorData.error };
      }
    } catch (error) {
      console.error("Failed to bulk update blogs:", error);
      handleApiError(error, "update blog posts");
    } finally {
      closeLoadingToast(loadingToastId);
      setIsBulkUpdating(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Create CSV content
      const headers = [
        "ID",
        "Title",
        "Slug",
        "Excerpt",
        "Author",
        "Status",
        "Published Date",
        "Created Date",
        "Updated Date",
      ];
      const rows = filteredBlogs.map((blog) => [
        blog.id,
        `"${blog.title.replace(/"/g, '""')}"`,
        blog.slug,
        blog.excerpt ? `"${blog.excerpt.replace(/"/g, '""')}"` : "",
        blog.author || "",
        blog.status,
        blog.publishedAt ? new Date(blog.publishedAt).toLocaleDateString() : "",
        new Date(blog.createdAt).toLocaleDateString(),
        new Date(blog.updatedAt).toLocaleDateString(),
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.join(",")),
      ].join("\n");

      // Create blob and download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `blogs_${new Date().toISOString().split("T")[0]}.csv`
      );
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast(t("admin.blogs.exportSuccessCount", { count: String(filteredBlogs.length) }), "success");
    } catch (error) {
      console.error("Failed to export blogs:", error);
      handleApiError(error, "export blog posts");
    } finally {
      setIsExporting(false);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  const handleRowClick = (blogId: string) => {
    router.push(`/admin/blogs/${blogId}`);
  };

  // Calculate pagination
  const totalPages = Math.ceil(filteredBlogs.length / entriesPerPage);
  const startIndex = (currentPage - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedBlogs = filteredBlogs.slice(startIndex, endIndex);
  const startRecord = filteredBlogs.length > 0 ? startIndex + 1 : 0;
  const endRecord = Math.min(endIndex, filteredBlogs.length);
  const totalRecords = filteredBlogs.length;

  // Format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  if (isLoading) {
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
            {t("admin.blogs.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("marketing.title")} · {t("sidebar.blogs")}
          </p>
        </div>
        <Link href="/admin/blogs/new" className="flex-shrink-0">
          <Button className="w-full bg-brand-black text-white hover:bg-pink-900 sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            {t("admin.blogs.addNew")}
          </Button>
        </Link>
      </div>

      {/* Bulk Actions Bar */}
      {selectedBlogs.size > 0 && (
        <Card className="mb-4 border-brand-champagne/20 bg-brand-sweet-bianca/40 dark:border-brand-sweet-bianca/20 dark:bg-brand-sweet-bianca/10">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="text-sm text-[#211f1c] dark:text-white/80">
                <span className="font-medium">{selectedBlogs.size}</span> blog post(s) selected
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button
                  onClick={() => handleBulkStatusChange("PUBLISHED")}
                  className="bg-brand-black text-white hover:bg-pink-900"
                  disabled={isBulkUpdating || isBulkDeleting}
                >
                  {isBulkUpdating ? t("common.updating") : t("admin.blogs.publishSelected")}
                </Button>
                <Button
                  onClick={() => handleBulkStatusChange("DRAFT")}
                  variant="outline"
                  disabled={isBulkUpdating || isBulkDeleting}
                >
                  {isBulkUpdating ? t("common.updating") : t("admin.blogs.draftSelected")}
                </Button>
                <Button
                  onClick={handleBulkDelete}
                  className="bg-red-600 hover:bg-red-700 text-white"
                  disabled={isBulkDeleting || isBulkUpdating}
                >
                  {isBulkDeleting ? t("common.deleting") : t("admin.blogs.bulkDelete")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setSelectedBlogs(new Set())}
                  disabled={isBulkDeleting || isBulkUpdating}
                >
                  Clear Selection
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search and Filter Section */}
      <Card className="mb-6 bg-white dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Left side: Entries and Bulk Action */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              {/* Entries Dropdown */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-brand-champagne-dark/80 dark:text-white/50">Showing</label>
                <select
                  value={entriesPerPage}
                  onChange={(e) => {
                    setEntriesPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 cursor-pointer appearance-none pr-8"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <ChevronDown className="h-4 w-4 text-brand-champagne dark:text-white/40 -ml-6 pointer-events-none" />
                <label className="text-sm text-brand-champagne-dark/80 dark:text-white/50">entries</label>
              </div>
            </div>

            {/* Right side: Filters, Search, Export, and Add Button */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center flex-1 lg:flex-initial lg:max-w-3xl">
              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              >
                <option value="">All Status</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>

              {/* Search Bar */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                  <input
                    type="text"
                    placeholder={t("admin.blogs.searchPlaceholder")}
                    value={searchQuery}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSearchQuery(value);
                      // Update URL to sync with AdminHeader
                      const params = new URLSearchParams(searchParams.toString());
                      if (value.trim()) {
                        params.set("search", value);
                      } else {
                        params.delete("search");
                      }
                      const newUrl = params.toString() ? `${pathname}?${params.toString()}` : pathname;
                      router.replace(newUrl, { scroll: false });
                    }}
                    className="w-full rounded-lg border border-brand-champagne/25 bg-white py-2 pl-10 pr-4 text-sm text-[#211f1c] placeholder:text-brand-champagne/70 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-white/35"
                  />
                </div>
              </div>

              <Button
                onClick={handleExport}
                variant="outline"
                className="flex items-center gap-2"
                disabled={isExporting || filteredBlogs.length === 0}
              >
                <Download className="h-4 w-4" />
                {isExporting ? t("common.exporting") : t("common.export")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Blog Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    <input
                      type="checkbox"
                      checked={
                        paginatedBlogs.length > 0 &&
                        paginatedBlogs.every((b) => selectedBlogs.has(b.id))
                      }
                      onChange={handleSelectAll}
                      className="rounded border-brand-champagne/40 text-pink-900 focus:ring-brand-sweet-bianca/80 dark:border-white/20 dark:bg-white/5"
                    />
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    Blog Post
                  </th>
                  <th
                    className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                  >
                    Author
                  </th>
                  <th
                    className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer"
                    onClick={() => handleSort("status")}
                  >
                    <div className="flex items-center gap-1">
                      Status
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th
                    className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer`}
                    onClick={() => handleSort("publishedAt")}
                  >
                    <div className="flex items-center gap-1">
                      Published Date
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th
                    className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer`}
                    onClick={() => handleSort("createdAt")}
                  >
                    <div className="flex items-center gap-1">
                      Created Date
                      <ArrowUpDown className="h-3 w-3" />
                    </div>
                  </th>
                  <th
                    className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {paginatedBlogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-12 text-center text-brand-champagne dark:text-white/45"
                    >
                      <div className="flex flex-col items-center gap-2">
                        <FileText className="h-12 w-12 text-brand-champagne dark:text-white/40" />
                        <p>No blog posts found</p>
                        <Link href="/admin/blogs/new">
                          <Button className="mt-2 bg-brand-black text-white hover:bg-pink-900">
                            Create your first blog post
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedBlogs.map((blog) => (
                    <tr
                      key={blog.id}
                      onClick={() => handleRowClick(blog.id)}
                      className="transition-colors cursor-pointer"
                    >
                      {/* Checkbox */}
                      <td
                        className="px-6 py-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selectedBlogs.has(blog.id)}
                          onChange={() => handleSelectBlog(blog.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="rounded border-brand-champagne/40 text-pink-900 focus:ring-brand-sweet-bianca/80 dark:border-white/20 dark:bg-white/5 cursor-pointer"
                        />
                      </td>

                      {/* Blog Column */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-[#f7f5f2] dark:bg-white/10 flex-shrink-0">
                            {blog.image ? (
                              <Image
                                src={blog.image}
                                alt={blog.title}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-brand-champagne dark:text-white/40">
                                <FileText className="h-6 w-6" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#211f1c] dark:text-white truncate max-w-xs">
                              {blog.title}
                            </p>
                            {blog.excerpt && (
                              <p className="text-xs text-brand-champagne dark:text-white/45 truncate max-w-xs mt-1">
                                {blog.excerpt}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Author */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {blog.author || "N/A"}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                            isPublishedStatus(blog.status)
                              ? "bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca"
                              : isScheduledBlog(blog)
                                ? "bg-sky-100 text-sky-900 dark:bg-sky-950/40 dark:text-sky-200"
                                : "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                          }`}
                        >
                          {getBlogStatusLabel(blog, t)}
                        </span>
                      </td>

                      {/* Published Date */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(blog.publishedAt)}
                        </span>
                      </td>

                      {/* Created Date */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(blog.createdAt)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <AdminRowActions
                          menuLabel={t("common.actions")}
                          actions={[
                            {
                              id: "preview",
                              label: t("admin.blogs.previewPost"),
                              icon: <Eye className="h-3.5 w-3.5" />,
                              href: `/blog/preview/${blog.id}`,
                              external: true,
                              iconOnly: true,
                            },
                            isPublishedStatus(blog.status)
                              ? {
                                  id: "live",
                                  label: t("admin.blogs.viewLive"),
                                  href: `/blog/${blog.slug}`,
                                  external: true,
                                }
                              : null,
                            {
                              id: "edit",
                              label: "Edit",
                              href: `/admin/blogs/${blog.id}`,
                            },
                            {
                              id: "newsletter",
                              label: t("admin.blogs.newsletter.sendEmail"),
                              icon: <Mail className="h-3.5 w-3.5" />,
                              onClick: () =>
                                setNewsletterBlog({ id: blog.id, title: blog.title }),
                            },
                            {
                              id: "duplicate",
                              label: t("admin.blogs.duplicate"),
                              icon: <Copy className="h-3.5 w-3.5" />,
                              iconOnly: true,
                              disabled: isDuplicating === blog.id,
                              onClick: () => handleDuplicate(blog.id),
                            },
                            {
                              id: "delete",
                              label:
                                deletingId === blog.id ? "Deleting..." : "Delete",
                              variant: "destructive",
                              disabled: deletingId === blog.id,
                              onClick: () => handleDelete(blog.id),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filteredBlogs.length > 0 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-brand-champagne-dark/80 dark:text-white/50">
                  Showing {startRecord} to {endRecord} in {totalRecords} records
                </div>
                <div className="flex items-center gap-2 mx-auto sm:mx-0">
                  <button
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === totalPages ||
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
 ? "bg-pink-900 text-white"
 : "border border-brand-champagne/25 dark:border-white/10 text-[#211f1c] dark:text-white/80 "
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
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {newsletterBlog && (
        <BlogNewsletterDialog
          open={!!newsletterBlog}
          blogId={newsletterBlog.id}
          blogTitle={newsletterBlog.title}
          onClose={() => setNewsletterBlog(null)}
        />
      )}
    </div>
  );
}

export default function AdminBlogsPage() {
  return (
    <Suspense fallback={
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-champagne/25 border-t-pink-900 mx-auto"></div>
          <p className="mt-4 text-sm text-brand-champagne dark:text-white/50">Loading...</p>
        </div>
      </div>
    }>
      <AdminBlogsPageContent />
    </Suspense>
  );
}
