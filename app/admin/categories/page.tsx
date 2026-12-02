"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { Search, Plus, ChevronLeft, ChevronRight, Edit, Trash2, Download, Copy, X, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  icon: string | null;
  parentId: string | null;
  parent: {
    id: string;
    name: string;
    slug: string;
  } | null;
  quantity: number;
  sale: number;
  createdAt: string;
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

type SortField = "name" | "quantity" | "sale" | "createdAt";
type SortDirection = "asc" | "desc";

export default function AdminCategoriesPage() {
  const { t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [showBulkEditModal, setShowBulkEditModal] = useState(false);
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [bulkEditData, setBulkEditData] = useState({
    name: "",
    description: "",
    icon: "",
  });

  useEffect(() => {
    fetchCategories();
  }, [currentPage, entriesPerPage, searchQuery, sortField, sortDirection]);

  const fetchCategories = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: entriesPerPage.toString(),
        sortField: sortField,
        sortDirection: sortDirection,
      });
      if (searchQuery.trim()) {
        params.append("search", searchQuery.trim());
      }

      const res = await fetch(`/api/categories?${params.toString()}`);
      const data = await res.json();
      
      if (res.ok) {
        const categoriesArray = Array.isArray(data.categories) 
          ? data.categories 
          : Array.isArray(data) 
          ? data 
          : [];
        
        setCategories(categoriesArray);
        setPagination(data.pagination || pagination);
      } else {
        console.error("Failed to fetch categories:", data.error || "Unknown error");
        toast(t("admin.categories.fetchFailed"), "error");
        setCategories([]);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      toast(t("admin.categories.fetchFailed"), "error");
      setCategories([]);
    } finally {
      setIsLoading(false);
    }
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

  // Handle search with debounce
  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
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
      ? <ArrowUp className="h-4 w-4 ml-1 text-pink-900 dark:text-brand-sweet-bianca" />
      : <ArrowDown className="h-4 w-4 ml-1 text-pink-900 dark:text-brand-sweet-bianca" />;
  };

  // Handle delete category
  const handleDelete = async (id: string, name: string) => {
    if (!confirm(t("admin.categories.deleteConfirmWithName", { name }))) {
      return;
    }

    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        // Optimistically remove the category from the UI immediately
        setCategories((prev) => prev.filter((category) => category.id !== id));
        
        // Update pagination and handle page adjustment if needed
        setPagination((prev) => {
          const newTotal = prev.total - 1;
          const newTotalPages = Math.ceil(newTotal / entriesPerPage);
          
          // If current page becomes empty and not the first page, go to previous page
          if (newTotalPages > 0 && currentPage > newTotalPages) {
            setCurrentPage(newTotalPages);
          }
          
          return {
            ...prev,
            total: newTotal,
            totalPages: newTotalPages,
          };
        });
        
        toast(t("admin.categories.deleteSuccessWithName", { name }), "success");
        
        // Remove from selected categories
        setSelectedCategories((prev) => {
          const newSet = new Set(prev);
          newSet.delete(id);
          return newSet;
        });
        
        // Refresh categories to ensure everything is in sync
        fetchCategories();
      } else {
        const data = await res.json();
        toast(data.error || t("admin.categories.deleteError"), "error");
      }
    } catch (error) {
      console.error("Failed to delete category:", error);
      toast(t("admin.categories.deleteError"), "error");
    }
  };

  // Handle duplicate category
  const handleDuplicate = async (id: string) => {
    setIsDuplicating(id);
    try {
      const res = await fetch(`/api/categories/${id}/duplicate`, {
        method: "POST",
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("toasts.duplicatedNamed", { resource: t("admin.categories.title"), name: data.name }), "success");
        fetchCategories();
      } else {
        const error = await res.json();
        toast(error.error || t("admin.categories.duplicateError"), "error");
      }
    } catch (error) {
      console.error("Failed to duplicate category:", error);
      toast(t("admin.categories.duplicateError"), "error");
    } finally {
      setIsDuplicating(null);
    }
  };

  // Handle select category
  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategories((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  // Handle select all
  const handleSelectAll = () => {
    if (selectedCategories.size === categories.length) {
      setSelectedCategories(new Set());
    } else {
      setSelectedCategories(new Set(categories.map((c) => c.id)));
    }
  };

  // Handle bulk delete
  const handleBulkDelete = async () => {
    if (selectedCategories.size === 0) {
      toast(t("admin.categories.selectAtLeastOne"), "warning");
      return;
    }

    const confirmMessage = t("admin.categories.bulkDeleteConfirm", { count: String(selectedCategories.size) });
    if (!confirm(confirmMessage)) {
      return;
    }

    setIsBulkDeleting(true);
    try {
      const res = await fetch("/api/categories/bulk", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          categoryIds: Array.from(selectedCategories),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("admin.categories.bulkDeleteSuccessWithCount", { count: data.count }), "success");
        setSelectedCategories(new Set());
        fetchCategories();
      } else {
        const error = await res.json();
        toast(error.error || t("admin.categories.bulkDeleteError"), "error");
      }
    } catch (error) {
      console.error("Failed to bulk delete categories:", error);
      toast(t("admin.categories.deleteBulkFailed"), "error");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Handle bulk edit
  const handleBulkEdit = async () => {
    if (selectedCategories.size === 0) {
      toast(t("admin.categories.selectAtLeastOne"), "warning");
      return;
    }

    const updates: any = {};

    if (bulkEditData.name !== "") {
      updates.name = bulkEditData.name;
    }

    if (bulkEditData.description !== "") {
      updates.description = bulkEditData.description;
    }

    if (bulkEditData.icon !== "") {
      updates.icon = bulkEditData.icon;
    }

    if (Object.keys(updates).length === 0) {
      toast(t("admin.categories.selectAtLeastOneField"), "warning");
      return;
    }

    setIsBulkEditing(true);
    try {
      const res = await fetch("/api/categories/bulk", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          categoryIds: Array.from(selectedCategories),
          updates,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("admin.categories.bulkEditSuccessWithCount", { count: data.count }), "success");
        setShowBulkEditModal(false);
        setSelectedCategories(new Set());
        setBulkEditData({ name: "", description: "", icon: "" });
        fetchCategories();
      } else {
        const error = await res.json();
        toast(error.error || t("admin.categories.bulkEditError"), "error");
      }
    } catch (error) {
      console.error("Failed to bulk edit categories:", error);
      toast(t("admin.categories.bulkEditError"), "error");
    } finally {
      setIsBulkEditing(false);
    }
  };

  // Handle export
  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Fetch all categories for export
      const res = await fetch("/api/categories?limit=10000");
      const data = await res.json();
      const allCategories = Array.isArray(data.categories) ? data.categories : [];

      // Create CSV content
      const headers = ["ID", "Name", "Slug", "Description", "Icon", "Products Count", "Total Sales", "Created At"];
      const rows = allCategories.map((category: Category) => [
        category.id,
        `"${category.name.replace(/"/g, '""')}"`,
        category.slug,
        `"${(category.description || "").replace(/"/g, '""')}"`,
        category.icon || "",
        category.quantity.toString(),
        category.sale.toString(),
        new Date(category.createdAt).toLocaleDateString(),
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map((row: string[]) => row.join(",")),
      ].join("\n");

      // Create blob and download
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", `categories_${new Date().toISOString().split("T")[0]}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast(t("admin.categories.exportSuccessWithCount", { count: allCategories.length }), "success");
    } catch (error) {
      console.error("Failed to export categories:", error);
      toast(t("admin.categories.exportError"), "error");
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading && categories.length === 0) {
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
            {t("admin.categories.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("sidebar.dashboard")} · {t("sidebar.categories")}
          </p>
        </div>
        <Link href="/admin/categories/new" className="flex-shrink-0">
          <Button className="w-full bg-brand-black text-white hover:bg-pink-900 sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            {t("admin.categories.newCategory")}
          </Button>
        </Link>
      </div>

      {/* Bulk Actions Bar */}
      {selectedCategories.size > 0 && (
        <Card className="mb-4 border-brand-champagne/20 bg-brand-sweet-bianca/40 dark:border-brand-sweet-bianca/20 dark:bg-brand-sweet-bianca/10">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="text-sm text-[#211f1c] dark:text-white/80">
                <span className="font-medium">{selectedCategories.size}</span> {t("admin.categories.selected")}
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowBulkEditModal(true)}
                  className="bg-brand-black text-white hover:bg-pink-900"
                  disabled={isBulkDeleting}
                >
                  {t("admin.categories.bulkEdit")}
                </Button>
                <Button
                  onClick={handleBulkDelete}
                  className="bg-red-600 hover:bg-red-700 text-white"
                  disabled={isBulkDeleting}
                >
                  {isBulkDeleting ? t("common.loading") : t("admin.categories.bulkDelete")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setSelectedCategories(new Set())}
                  disabled={isBulkDeleting}
                >
                  {t("products.clearSelection")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search and Filter Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Left side: Entries Dropdown */}
            <div className="flex items-center gap-2">
              <label className="text-sm text-brand-champagne-dark/80 dark:text-white/50">{t("table.showing")}</label>
              <select
                value={entriesPerPage}
                onChange={(e) => {
                  setEntriesPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              >
                <option value={10}>{t("admin.categories.entriesOption", { count: "10" })}</option>
                <option value={25}>{t("admin.categories.entriesOption", { count: "25" })}</option>
                <option value={50}>{t("admin.categories.entriesOption", { count: "50" })}</option>
                <option value={100}>{t("admin.categories.entriesOption", { count: "100" })}</option>
              </select>
            </div>

            {/* Right side: Search, Export and Add Button */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center flex-1 lg:flex-initial lg:max-w-2xl">
              {/* Search Bar */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                  <input
                    type="text"
                    placeholder={t("common.search")}
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne/70 dark:placeholder:text-white/35"
                  />
                </div>
              </div>

              <Button
                onClick={handleExport}
                disabled={isExporting || categories.length === 0}
                variant="outline"
                className="flex-shrink-0"
              >
                <Download className="h-4 w-4 mr-2" />
                {isExporting ? t("common.loading") : t("table.export")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Category Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 w-12">
                    <input
                      type="checkbox"
                      checked={
                        categories.length > 0 &&
                        categories.every((c) => selectedCategories.has(c.id))
                      }
                      onChange={handleSelectAll}
                      className="w-4 h-4 text-pink-900 dark:text-brand-sweet-bianca bg-[#f7f5f2] border-brand-champagne/40 rounded focus:ring-brand-sweet-bianca/80 dark:focus:ring-brand-sweet-bianca/80 dark:ring-offset-[#211f1c] focus:ring-2 dark:bg-white/5 dark:border-white/20"
                    />
                  </th>
                  <th 
                    className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer"
                    onClick={() => handleSort("name")}
                  >
                    <div className="flex items-center">
                      {t("admin.categories.categoryName")}
                      {getSortIcon("name")}
                    </div>
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}>
                    {t("admin.categories.icon")}
                  </th>
                  <th 
                    className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer`}
                    onClick={() => handleSort("quantity")}
                  >
                    <div className="flex items-center">
                      {t("admin.categories.quantity")}
                      {getSortIcon("quantity")}
                    </div>
                  </th>
                  <th 
                    className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer`}
                    onClick={() => handleSort("sale")}
                  >
                    <div className="flex items-center">
                      {t("admin.categories.sale")}
                      {getSortIcon("sale")}
                    </div>
                  </th>
                  <th 
                    className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 cursor-pointer`}
                    onClick={() => handleSort("createdAt")}
                  >
                    <div className="flex items-center">
                      {t("admin.categories.createdAt")}
                      {getSortIcon("createdAt")}
                    </div>
                  </th>
                  <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {!Array.isArray(categories) || categories.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-12 text-center text-brand-champagne dark:text-white/45"
                    >
                      {t("admin.categories.noCategories")}
                    </td>
                  </tr>
                ) : (
                  categories.map((category) => (
                    <tr
                      key={category.id}
                      className={`transition-colors ${
 selectedCategories.has(category.id) ? "bg-brand-sweet-bianca/40 dark:bg-brand-sweet-bianca/10" : ""
 }`}
                    >
                      {/* Checkbox Column */}
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedCategories.has(category.id)}
                          onChange={() => handleSelectCategory(category.id)}
                          className="w-4 h-4 text-pink-900 dark:text-brand-sweet-bianca bg-[#f7f5f2] border-brand-champagne/40 rounded focus:ring-brand-sweet-bianca/80 dark:focus:ring-brand-sweet-bianca/80 dark:ring-offset-[#211f1c] focus:ring-2 dark:bg-white/5 dark:border-white/20"
                        />
                      </td>

                      {/* Category Column with Image and Name */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-[#f7f5f2] dark:bg-white/10 flex-shrink-0">
                            {category.image ? (
                              <Image
                                src={category.image}
                                alt={category.name}
                                fill
                                className="object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-brand-champagne dark:text-white/40 text-xs">
                                {t("common.noImage")}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm font-medium text-[#211f1c] dark:text-white truncate max-w-xs">
                                {category.name}
                              </p>
                              {category.parentId && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca">
                                  {t("admin.categories.subcategory")}
                                  {category.parent && (
                                    <span className="ml-1 text-pink-900/80 dark:text-brand-sweet-bianca/80">
                                      {t("admin.categories.ofParent", { name: category.parent.name })}
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Icon Column */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-2xl">
                          {category.icon || "📦"}
                        </span>
                      </td>

                      {/* Quantity Column */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {category.quantity.toLocaleString()}
                        </span>
                      </td>

                      {/* Total Sales Column */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white font-medium">
                          {category.sale.toLocaleString()}
                        </span>
                      </td>

                      {/* Start Date Column */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(category.createdAt)}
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
                              icon: <Edit className="h-3.5 w-3.5" />,
                              href: `/admin/categories/${category.id}`,
                            },
                            {
                              id: "duplicate",
                              label: t("admin.categories.duplicateCategory"),
                              icon: <Copy className="h-3.5 w-3.5" />,
                              iconOnly: true,
                              disabled: isDuplicating === category.id,
                              title: t("admin.categories.duplicateCategory"),
                              onClick: () => handleDuplicate(category.id),
                            },
                            {
                              id: "delete",
                              label: t("common.delete"),
                              icon: <Trash2 className="h-3.5 w-3.5" />,
                              variant: "destructive",
                              onClick: () => handleDelete(category.id, category.name),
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
          {pagination.totalPages > 0 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-brand-champagne-dark/80 dark:text-white/50">
                  {t("admin.categories.showingEntriesCount", { count: String(entriesPerPage) })}
                </div>
                <div className="flex items-center gap-2 mx-auto sm:mx-0">
                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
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
                      setCurrentPage((prev) =>
                        Math.min(pagination.totalPages, prev + 1)
                      )
                    }
                    disabled={currentPage === pagination.totalPages}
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

      {/* Bulk Edit Modal */}
      {showBulkEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <Card className="w-full max-w-md border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-[#211f1c] dark:text-white">
                  {t("admin.categories.bulkEditTitle")}
                </h2>
                <button
                  onClick={() => {
                    setShowBulkEditModal(false);
                    setBulkEditData({ name: "", description: "", icon: "" });
                  }}
                  className="text-brand-champagne hover:text-[#211f1c] dark:text-white/45 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-sm text-brand-champagne-dark/80 dark:text-white/50 mb-6">
                {t("admin.categories.bulkEditHint", { count: String(selectedCategories.size) })}
              </p>

              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    {t("common.name")}
                  </label>
                  <Input
                    type="text"
                    value={bulkEditData.name}
                    onChange={(e) =>
                      setBulkEditData({ ...bulkEditData, name: e.target.value })
                    }
                    placeholder={t("admin.categories.leaveEmptyToSkip")}
                    className="w-full"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    {t("common.description")}
                  </label>
                  <textarea
                    value={bulkEditData.description}
                    onChange={(e) =>
                      setBulkEditData({ ...bulkEditData, description: e.target.value })
                    }
                    placeholder={t("admin.categories.leaveEmptyToSkip")}
                    className="w-full border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                    rows={3}
                  />
                </div>

                {/* Icon */}
                <div>
                  <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                    {t("admin.categories.iconEmoji")}
                  </label>
                  <Input
                    type="text"
                    value={bulkEditData.icon}
                    onChange={(e) =>
                      setBulkEditData({ ...bulkEditData, icon: e.target.value })
                    }
                    placeholder={t("admin.categories.leaveEmptyToSkip")}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button
                  onClick={handleBulkEdit}
                  disabled={isBulkEditing}
                  className="flex-1 bg-brand-black text-white hover:bg-pink-900"
                >
                  {isBulkEditing ? t("admin.categories.updating") : t("admin.categories.updateCategories")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowBulkEditModal(false);
                    setBulkEditData({ name: "", description: "", icon: "" });
                  }}
                  disabled={isBulkEditing}
                  className="flex-1"
                >
                  {t("common.cancel")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
