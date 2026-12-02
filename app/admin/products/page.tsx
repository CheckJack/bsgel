"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn, formatPrice } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { Search, ChevronLeft, ChevronRight, X, Download, Copy, Filter } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { useAdminShowcasingSections } from "@/hooks/use-admin-showcasing-sections";
import { resolveAdminThumbnail } from "@/lib/products/admin-media-client";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface AttributeValue {
  value: string;
  price?: number;
  images?: string[];
}

interface Product {
  id: string;
  name: string;
  price: string;
  salePrice?: string | null;
  featured: boolean;
  hidden?: boolean;
  image: string | null;
  images?: string[];
  attributes?: Record<string, AttributeValue[] | string[]>;
  createdAt: string;
  category: {
    id: string;
    name: string;
  } | null;
}

interface Category {
  id: string;
  name: string;
  parentId?: string | null;
}

/** Sentinel value in the category filter for listing only storefront-hidden products. */
const HIDDEN_PRODUCTS_FILTER = "__hidden__";

function AdminProductsPageContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [products, setProducts] = useState<Product[]>([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const hasLoadedOnceRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  // Local input value (updates instantly). Debounced query drives fetch + URL.
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [isRestoringState, setIsRestoringState] = useState(true);
  const updatingUrlFromSearchRef = useRef(false);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [showBulkEditModal, setShowBulkEditModal] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Category[]>([]);
  const [bulkEditData, setBulkEditData] = useState({
    categoryId: "",
    subcategoryIds: [] as string[],
    featured: "",
    outOfStock: "",
    hemaFree: "",
    price: "",
    discountPrice: "",
    showcasingSections: [] as string[],
  });

  const showcasingSections = useAdminShowcasingSections();

  // Format category/subcategory names: replace dots, hyphens, underscores with spaces and format properly
  const formatName = (name: string) => {
    if (!name) return name;
    // Replace dots, hyphens, and underscores with spaces, then clean up and capitalize
    return name
      .replace(/\./g, ' ')        // Replace dots with spaces
      .replace(/_/g, ' ')         // Replace underscores with spaces  
      .replace(/-/g, ' ')         // Replace hyphens with spaces
      .replace(/\s+/g, ' ')       // Replace multiple spaces with single space
      .trim()                     // Remove leading/trailing spaces
      .split(' ')                 // Split into words
      .map(word => {
        if (!word) return '';
        // Capitalize first letter, lowercase the rest
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .filter(word => word.length > 0) // Remove empty words
      .join(' ');                 // Join back with spaces
  };
  const [isBulkEditing, setIsBulkEditing] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [isDuplicating, setIsDuplicating] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Initialize state from URL params on mount
  useEffect(() => {
    const urlSearch = searchParams.get("search") || "";
    const urlCategory = searchParams.get("category") || "";
    const urlPage = searchParams.get("page");
    const urlEntries = searchParams.get("entries");
    
    if (urlSearch) {
      setSearchInput(urlSearch);
      setSearchQuery(urlSearch);
    }
    if (urlCategory) setCategoryFilter(urlCategory);
    if (urlPage) {
      const pageNum = parseInt(urlPage, 10);
      if (!isNaN(pageNum) && pageNum > 0) setCurrentPage(pageNum);
    }
    if (urlEntries) {
      const entriesNum = parseInt(urlEntries, 10);
      if (!isNaN(entriesNum) && [10, 25, 50, 100].includes(entriesNum)) setEntriesPerPage(entriesNum);
    }
    
    setIsRestoringState(false);
    fetchCategories();
  }, []); // Only run on mount

  // Debounce search: wait until typing pauses before filtering
  useEffect(() => {
    if (isRestoringState) return;
    const timer = window.setTimeout(() => {
      if (searchInput === searchQuery) return;
      setCurrentPage(1);
      setSearchQuery(searchInput);
    }, 550);
    return () => window.clearTimeout(timer);
  }, [searchInput, isRestoringState, searchQuery]);

  // Fetch products when filters or pagination change
  useEffect(() => {
    if (isRestoringState) return;
    
    fetchProducts();
    
    // Update URL params
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery);
    if (categoryFilter) params.set("category", categoryFilter);
    if (currentPage > 1) params.set("page", currentPage.toString());
    if (entriesPerPage !== 10) params.set("entries", entriesPerPage.toString());
    
    const queryString = params.toString();
    const newUrl = queryString ? `${pathname}?${queryString}` : pathname;
    
    // Only replace if URL actually changed to avoid unnecessary re-renders
    if (window.location.search !== `?${queryString}` && (window.location.search !== "" || queryString !== "")) {
      updatingUrlFromSearchRef.current = true;
      router.replace(newUrl, { scroll: false });
    }
  }, [currentPage, entriesPerPage, searchQuery, categoryFilter, isRestoringState]);

  // Handle subcategories
  useEffect(() => {
    const subs = categories.filter((cat) => cat.parentId !== null && cat.parentId !== undefined && cat.parentId !== "");
    setSubcategories(subs);
  }, [categories]);

  // Sync from URL only for external navigation (e.g. header search / back button)
  useEffect(() => {
    if (isRestoringState) return;
    if (updatingUrlFromSearchRef.current) {
      updatingUrlFromSearchRef.current = false;
      return;
    }
    const urlSearchQuery = searchParams.get("search") || "";
    if (urlSearchQuery !== searchInput) {
      setSearchInput(urlSearchQuery);
      setSearchQuery(urlSearchQuery);
    }
  }, [searchParams]);

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories?limit=1000");
      if (res.ok) {
        const data = await res.json();
        const categoriesList = data.categories || data || [];
        setCategories(categoriesList.map((cat: any) => ({
          id: cat.id,
          name: cat.name,
          parentId: cat.parentId || null,
        })));
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const fetchProducts = async () => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;

    const showFullPageLoader = !hasLoadedOnceRef.current;
    try {
      if (showFullPageLoader) {
        setIsLoading(true);
      } else {
        setIsRefreshing(true);
      }
      
      const params = new URLSearchParams();
      params.append("page", currentPage.toString());
      params.append("limit", entriesPerPage.toString());

      if (searchQuery.trim()) {
        params.append("search", searchQuery);
      }

      if (categoryFilter === HIDDEN_PRODUCTS_FILTER) {
        params.append("hiddenOnly", "true");
      } else {
        params.append("includeHidden", "true");
        if (categoryFilter) {
          params.append("categoryId", categoryFilter);
        }
      }

      const res = await fetch(`/api/products?${params.toString()}`, {
        signal: controller.signal,
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: "Unknown error" }));
        console.error("❌ Failed to fetch products:", res.status, res.statusText, errorData);
        toast(t("products.fetchFailedDetail", { detail: `${errorData.error || res.statusText} (${res.status})` }), "error");
        setProducts([]);
        setFilteredProducts([]);
        setTotalProducts(0);
        return;
      }
      
      const data = await res.json();
      const productsArray = data.products || [];
      const total = data.pagination?.total || productsArray.length;

      setProducts(productsArray);
      setFilteredProducts(productsArray);
      setTotalProducts(total);
      hasLoadedOnceRef.current = true;
    } catch (error: any) {
      if (error?.name === "AbortError") return;
      console.error("❌ Error fetching products:", error);
      toast(t("products.fetchFailedDetail", { detail: error?.message || t("toasts.networkError") }), "error");
      setProducts([]);
      setFilteredProducts([]);
      setTotalProducts(0);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t("products.deleteConfirm"))) {
      return;
    }

    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast(t("products.deleteSuccess"), "success");
        fetchProducts();
        // Remove from selection if selected
        setSelectedProducts((prev) => {
          const newSet = new Set(prev);
          newSet.delete(id);
          return newSet;
        });
      } else {
        const error = await res.json();
        toast(error.error || t("products.deleteError"), "error");
      }
    } catch (error) {
      console.error("Failed to delete product:", error);
      toast(t("products.deleteError"), "error");
    }
  };

  const handleDuplicate = async (id: string) => {
    setIsDuplicating(id);
    try {
      const res = await fetch(`/api/products/${id}/duplicate`, {
        method: "POST",
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("products.duplicateSuccess"), "success");
        fetchProducts();
      } else {
        const error = await res.json();
        toast(error.error || t("products.duplicateError"), "error");
      }
    } catch (error) {
      console.error("Failed to duplicate product:", error);
      toast(t("products.duplicateError"), "error");
    } finally {
      setIsDuplicating(null);
    }
  };

  const handleSelectProduct = (productId: string) => {
    setSelectedProducts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedProducts.size === paginatedProducts.length) {
      // Deselect all on current page
      setSelectedProducts((prev) => {
        const newSet = new Set(prev);
        paginatedProducts.forEach((product) => newSet.delete(product.id));
        return newSet;
      });
    } else {
      // Select all on current page
      setSelectedProducts((prev) => {
        const newSet = new Set(prev);
        paginatedProducts.forEach((product) => newSet.add(product.id));
        return newSet;
      });
    }
  };

  const handleBulkEdit = async () => {
    if (selectedProducts.size === 0) {
      toast(t("products.selectAtLeastOne"), "warning");
      return;
    }

    const updates: any = {};

    if (bulkEditData.categoryId !== "") {
      updates.categoryId = bulkEditData.categoryId === "none" ? null : bulkEditData.categoryId;
    }

    // Subcategories: send if explicitly set (including empty array to clear)
    // We'll always include it since the user can select/deselect subcategories
    updates.subcategoryIds = bulkEditData.subcategoryIds || [];

    if (bulkEditData.featured !== "") {
      updates.featured = bulkEditData.featured === "true";
    }

    // Handle product tags - tags work independently
    if (bulkEditData.outOfStock !== "") {
      updates.outOfStock = bulkEditData.outOfStock === "true";
    }

    if (bulkEditData.hemaFree !== "") {
      updates.hemaFree = bulkEditData.hemaFree === "true";
    }

    if (bulkEditData.price !== "") {
      const price = parseFloat(bulkEditData.price);
      if (isNaN(price) || price < 0) {
        toast(t("products.invalidPrice"), "error");
        return;
      }
      updates.price = price;
    }

    if (bulkEditData.discountPrice !== "") {
      const discountPrice = parseFloat(bulkEditData.discountPrice);
      if (isNaN(discountPrice) || discountPrice < 0) {
        toast(t("products.invalidPrice"), "error");
        return;
      }
      updates.salePrice = discountPrice;
    }

    // Showcasing sections: only apply when at least one is selected.
    // Leaving none checked skips this field so existing product tags are preserved.
    if (bulkEditData.showcasingSections.length > 0) {
      updates.showcasingSections = bulkEditData.showcasingSections;
    }

    if (Object.keys(updates).length === 0) {
      toast(t("products.selectAtLeastOneField"), "warning");
      return;
    }

    setIsBulkEditing(true);
    try {
      const res = await fetch("/api/products/bulk", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productIds: Array.from(selectedProducts),
          updates,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("products.bulkEditSuccessWithCount", { count: data.count }), "success");
        setShowBulkEditModal(false);
        setSelectedProducts(new Set());
        setBulkEditData({ categoryId: "", subcategoryIds: [], featured: "", outOfStock: "", hemaFree: "", price: "", discountPrice: "", showcasingSections: [] });
        fetchProducts();
      } else {
        const error = await res.json();
        toast(error.error || t("products.bulkEditError"), "error");
      }
    } catch (error) {
      console.error("Failed to bulk edit products:", error);
      toast(t("products.bulkEditError"), "error");
    } finally {
      setIsBulkEditing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedProducts.size === 0) {
      toast(t("products.selectAtLeastOne"), "warning");
      return;
    }

    const confirmMessage = t("products.bulkDeleteConfirm", { count: selectedProducts.size.toString() });
    if (!confirm(confirmMessage)) {
      return;
    }

    setIsBulkDeleting(true);
    try {
      const res = await fetch("/api/products/bulk", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productIds: Array.from(selectedProducts),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        toast(t("products.bulkDeleteSuccessWithCount", { count: data.count }), "success");
        setSelectedProducts(new Set());
        fetchProducts();
      } else {
        const error = await res.json();
        toast(error.error || t("products.bulkDeleteError"), "error");
      }
    } catch (error) {
      console.error("Failed to bulk delete products:", error);
      toast(t("products.bulkDeleteError"), "error");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // Create CSV content
      const headers = [
        t("admin.products.csvId"),
        t("admin.products.csvName"),
        t("admin.products.csvPrice"),
        t("admin.products.csvSalePrice"),
        t("admin.products.csvDiscount"),
        t("admin.products.csvCategory"),
        t("admin.products.csvFeatured"),
        t("admin.products.csvCreatedAt"),
      ];
      const rows = filteredProducts.map((product) => [
        product.id,
        `"${product.name.replace(/"/g, '""')}"`,
        product.price,
        product.salePrice || "",
        "",
        product.category?.name || "",
        product.featured ? t("common.yes") : t("common.no"),
        new Date(product.createdAt).toLocaleDateString(),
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
      link.setAttribute("download", `products_${new Date().toISOString().split("T")[0]}.csv`);
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast(t("products.exportSuccessWithCount", { count: filteredProducts.length.toString() }), "success");
    } catch (error) {
      console.error("Failed to export products:", error);
      toast(t("products.exportError"), "error");
    } finally {
      setIsExporting(false);
    }
  };

  // Calculate pagination
  const totalPages = Math.ceil(totalProducts / entriesPerPage);
  const startIndex = (currentPage - 1) * entriesPerPage;
  const endIndex = Math.min(startIndex + entriesPerPage, totalProducts);
  const paginatedProducts = products; // Already paginated from server

  // Generate short product ID (first 7 characters)
  const getShortProductId = (id: string) => {
    return `#${id.substring(0, 7)}`;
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

  // Calculate sale percentage
  const getSalePercentage = (product: Product): number | null => {
    if (product.salePrice) {
      const price = parseFloat(product.price);
      const salePrice = parseFloat(product.salePrice);
      if (price > 0 && salePrice < price) {
        return Math.round(((price - salePrice) / price) * 100);
      }
    }
    return null;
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
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("products.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("products.tipSearch")}
          </p>
        </div>
        <Link href="/admin/products/new" className="flex-shrink-0">
          <Button className="bg-brand-black text-white hover:bg-pink-900 w-full sm:w-auto">
            + {t("products.addProduct")}
          </Button>
        </Link>
      </div>

      {/* Bulk Actions Bar */}
      {selectedProducts.size > 0 && (
        <Card className="mb-4 border-brand-champagne/20 bg-brand-sweet-bianca/35 dark:border-white/10 dark:bg-brand-sweet-bianca/10">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="text-sm text-[#211f1c] dark:text-white/80">
                <span className="font-medium">{selectedProducts.size}</span> {t("products.title").toLowerCase()}(s) {t("table.selected", { count: selectedProducts.size.toString() })}
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => setShowBulkEditModal(true)}
                  className="bg-brand-black text-white hover:bg-pink-900"
                  disabled={isBulkDeleting}
                >
                  {t("products.bulkEdit")}
                </Button>
                <Button
                  onClick={handleBulkDelete}
                  className="bg-red-600 hover:bg-red-700 text-white"
                  disabled={isBulkDeleting}
                >
                  {isBulkDeleting ? t("common.loading") : t("products.bulkDelete")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setSelectedProducts(new Set())}
                  disabled={isBulkDeleting}
                >
                  {t("products.deselectAll")}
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
            {/* Left side: Entries */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <div className="flex items-center gap-2">
                <label className="text-sm text-brand-champagne dark:text-white/50">{t("table.showing")}</label>
                <select
                  value={entriesPerPage}
                  onChange={(e) => {
                    setEntriesPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white"
                >
                  <option value={10}>10 {t("table.entriesPerPage")}</option>
                  <option value={25}>25 {t("table.entriesPerPage")}</option>
                  <option value={50}>50 {t("table.entriesPerPage")}</option>
                  <option value={100}>100 {t("table.entriesPerPage")}</option>
                </select>
              </div>
            </div>

            {/* Right side: Search, Filter, Export and Add Button */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center flex-1 lg:flex-initial lg:max-w-4xl">
              {/* Category Filter */}
              <div className="flex-1 sm:flex-initial sm:min-w-[180px]">
                <div className="relative">
                  <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                  <select
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setCurrentPage(1); // Reset to first page when filter changes
                    }}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                  >
                    <option value="">{t("products.allCategories")}</option>
                    <option value={HIDDEN_PRODUCTS_FILTER}>{t("admin.products.filterHidden")}</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {formatName(category.name)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Search Bar */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                  <input
                    type="text"
                    placeholder={t("common.search")}
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    className="w-full rounded-md border border-brand-champagne/25 bg-white py-2 pl-10 pr-4 text-sm text-[#211f1c] placeholder:text-brand-champagne/80 focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white dark:placeholder:text-white/35"
                  />
                </div>
              </div>

              {/* Export Button */}
              <Button
                onClick={handleExport}
                disabled={isExporting || filteredProducts.length === 0}
                variant="outline"
                className="flex-shrink-0 border-brand-champagne/30"
              >
                <Download className="h-4 w-4 mr-2" />
                {isExporting ? t("common.loading") : t("products.export")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Product Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0 relative">
          {isRefreshing && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-start justify-center bg-white/50 pt-16 dark:bg-[#171614]/50">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
            </div>
          )}
          <div className={`overflow-x-auto -mx-4 sm:mx-0 ${isRefreshing ? "opacity-60" : ""}`}>
            <table className="w-full">
              <thead>
                <tr className="border-b border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2]/80 dark:bg-white/[0.03]">
                  <th className="px-3 sm:px-6 py-3 sm:py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider w-12">
                    <input
                      type="checkbox"
                      checked={
                        paginatedProducts.length > 0 &&
                        paginatedProducts.every((p) => selectedProducts.has(p.id))
                      }
                      onChange={handleSelectAll}
                      className="h-4 w-4 accent-pink-900"
                    />
                  </th>
                  <th className="px-3 sm:px-6 py-3 sm:py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider">
                    {t("products.product")}
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-3 sm:px-6 py-3 sm:py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    {t("products.productId")}
                  </th>
                  <th className={`${ADMIN_COL_TERTIARY} px-3 sm:px-6 py-3 sm:py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    {t("admin.products.colAttributes")}
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-3 sm:px-6 py-3 sm:py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    {t("products.price")}
                  </th>
                  <th className={`${ADMIN_COL_TERTIARY} px-3 sm:px-6 py-3 sm:py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    {t("products.startDate")}
                  </th>
                  <th className="px-3 sm:px-6 py-3 sm:py-4 text-right text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {paginatedProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-6 py-12 text-center text-brand-champagne dark:text-white/45"
                    >
                      {t("products.noProducts")}
                    </td>
                  </tr>
                ) : (
                  paginatedProducts.map((product) => {
                    return (
                      <tr
                        key={product.id}
                        onClick={() => handleSelectProduct(product.id)}
                        className={cn(
                          "group cursor-pointer transition-colors",
                          selectedProducts.has(product.id) &&
                            "bg-brand-sweet-bianca/45 dark:bg-brand-sweet-bianca/15"
                        )}
                      >
                        {/* Checkbox Column */}
                        <td className="px-3 sm:px-6 py-3 sm:py-4">
                          <input
                            type="checkbox"
                            checked={selectedProducts.has(product.id)}
                            onChange={(e) => {
                              e.stopPropagation();
                              handleSelectProduct(product.id);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="h-4 w-4 accent-pink-900"
                          />
                        </td>
                        {/* Product Column */}
                        <td className="px-3 sm:px-6 py-3 sm:py-4">
                          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <div className="relative w-10 h-10 sm:w-14 sm:h-14 rounded-lg overflow-hidden bg-brand-sweet-bianca/60 dark:bg-white/10 flex-shrink-0">
                              {(() => {
                                const thumb = resolveAdminThumbnail(product.image, product.images);
                                return thumb ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={thumb}
                                    alt={product.name}
                                    className="absolute inset-0 h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-brand-champagne dark:text-white/40 text-xs">
                                    {t("common.noImage")}
                                  </div>
                                );
                              })()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs sm:text-sm font-medium text-[#211f1c] dark:text-white truncate max-w-xs">
                                {product.name}
                              </p>
                              {product.hidden ? (
                                <span className="mt-0.5 inline-block rounded bg-[#f4f0eb] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-brand-champagne-dark dark:bg-white/10 dark:text-brand-sweet-bianca">
                                  {t("admin.products.hiddenBadge")}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        {/* Product ID */}
                        <td className={`${ADMIN_COL_SECONDARY} px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap`}>
                          <span className="text-xs sm:text-sm text-[#211f1c] dark:text-white">
                            {getShortProductId(product.id)}
                          </span>
                        </td>

                        {/* Attributes */}
                        <td className={`${ADMIN_COL_TERTIARY} px-3 sm:px-6 py-3 sm:py-4`}>
                          {product.attributes && Object.keys(product.attributes).length > 0 ? (
                            <div className="space-y-2 max-w-xs">
                              {Object.entries(product.attributes).map(([category, values]) => {
                                // Handle both old format (string[]) and new format (AttributeValue[])
                                const attributeValues = Array.isArray(values) 
                                  ? values.map((v: any) => 
                                      typeof v === 'string' 
                                        ? { value: v, price: null, images: [] }
                                        : v
                                    )
                                  : [];
                                
                                return (
                                  <div key={category} className="text-xs">
                                    <span className="font-semibold text-[#211f1c] dark:text-white/80 capitalize">
                                      {category}:
                                    </span>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {attributeValues.map((attr: AttributeValue, idx: number) => (
                                        <div
                                          key={idx}
                                          className="inline-flex items-center gap-1 px-2 py-1 bg-brand-sweet-bianca/60 dark:bg-white/10 rounded text-[#211f1c] dark:text-white/80"
                                        >
                                          <span>{attr.value}</span>
                                          {attr.price !== null && attr.price !== undefined && attr.price !== 0 && (
                                            <span className="text-pink-900 dark:text-brand-sweet-bianca font-medium">
                                              ({formatPrice(attr.price.toString())})
                                            </span>
                                          )}
                                          {attr.images && attr.images.length > 0 && (
                                            <span className="text-green-600 dark:text-green-400" title={t("admin.products.imageCountTitle", { count: String(attr.images.length) })}>
                                              📷
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-xs text-brand-champagne dark:text-white/40">{t("admin.products.noAttributes")}</span>
                          )}
                        </td>

                        {/* Price */}
                        <td className={`${ADMIN_COL_SECONDARY} px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap`}>
                          <div className="flex flex-col">
                            {product.salePrice ? (
                              <>
                                <span className="text-xs sm:text-sm text-brand-champagne dark:text-white/40 line-through">
                                  {formatPrice(product.price)}
                                </span>
                                <span className="text-xs sm:text-sm font-medium text-[#211f1c] dark:text-white">
                                  {formatPrice(product.salePrice)}
                                </span>
                              </>
                            ) : (
                              <span className="text-xs sm:text-sm text-[#211f1c] dark:text-white">
                                {formatPrice(product.price)}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Start Date */}
                        <td className={`${ADMIN_COL_TERTIARY} px-3 sm:px-6 py-3 sm:py-4 whitespace-nowrap`}>
                          <span className="text-xs sm:text-sm text-[#211f1c] dark:text-white">
                            {formatDate(product.createdAt)}
                          </span>
                        </td>

                        {/* Actions */}
                        <td
                          className={cn(
                            ADMIN_COL_ACTIONS,
                            "whitespace-nowrap px-3 py-3 text-right sm:px-6 sm:py-4",
                            selectedProducts.has(product.id) &&
                              "bg-brand-sweet-bianca/45 dark:bg-brand-sweet-bianca/15"
                          )}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <AdminRowActions
                            menuLabel={t("common.actions")}
                            actions={[
                              {
                                id: "edit",
                                label: t("common.edit"),
                                href: `/admin/products/${product.id}?${new URLSearchParams({
                                  ...(searchQuery && { search: searchQuery }),
                                  ...(categoryFilter && { category: categoryFilter }),
                                  ...(currentPage > 1 && { page: currentPage.toString() }),
                                  ...(entriesPerPage !== 10 && { entries: entriesPerPage.toString() }),
                                }).toString()}`,
                              },
                              {
                                id: "duplicate",
                                label: t("products.duplicateProduct"),
                                icon: <Copy className="h-3.5 w-3.5" />,
                                iconOnly: true,
                                disabled: isDuplicating === product.id,
                                title: t("products.duplicateProduct"),
                                onClick: () => handleDuplicate(product.id),
                              },
                              {
                                id: "delete",
                                label: t("common.delete"),
                                variant: "destructive",
                                onClick: () => handleDelete(product.id),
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
          {filteredProducts.length > 0 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-brand-champagne dark:text-white/50">
                  {t("table.showing")} {startIndex + 1} {t("table.to")} {endIndex} {t("table.of")} {totalProducts} {t("table.entriesPerPage")}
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
 ? "bg-brand-black text-white"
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

      {/* Bulk Edit Modal */}
      {showBulkEditModal && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
          <Card className="w-full max-w-6xl border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-[#211f1c] dark:text-white">
                  {t("products.bulkEditProducts")}
                </h2>
                <button
                  onClick={() => {
                    setShowBulkEditModal(false);
                    setBulkEditData({ categoryId: "", subcategoryIds: [], featured: "", outOfStock: "", hemaFree: "", price: "", discountPrice: "", showcasingSections: [] });
                  }}
                  className="text-brand-champagne hover:text-brand-black dark:text-white/50 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="text-sm text-brand-champagne dark:text-white/50 mb-6">
                {t("products.updateSelectedProducts", { count: selectedProducts.size.toString() })}
              </p>

              <div className="flex gap-6">
                {/* Left Container */}
                <div className="flex-1 space-y-4">
                  {/* Category Selection */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("products.category")}
                    </label>
                    <select
                      value={bulkEditData.categoryId}
                      onChange={(e) =>
                        setBulkEditData({ ...bulkEditData, categoryId: e.target.value })
                      }
                      className="w-full border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                    >
                      <option value="">{t("products.noChange")}</option>
                      <option value="none">{t("products.removeCategory")}</option>
                      {categories.filter((cat) => !cat.parentId).map((category) => (
                        <option key={category.id} value={category.id}>
                          {formatName(category.name)}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Subcategories Selection */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("products.subcategories")}
                    </label>
                    {subcategories.length > 0 ? (
                      <>
                        <select
                          multiple
                          value={bulkEditData.subcategoryIds}
                          onChange={(e) => {
                            const selected = Array.from(e.target.selectedOptions, (option) => option.value);
                            setBulkEditData({ ...bulkEditData, subcategoryIds: selected });
                          }}
                          className="w-full border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 min-h-[100px]"
                          size={5}
                        >
                          {subcategories.map((subcategory) => (
                            <option key={subcategory.id} value={subcategory.id}>
                              {formatName(subcategory.name)}
                            </option>
                          ))}
                        </select>
                        <p className="text-xs text-brand-champagne dark:text-white/45 mt-1">
                          {t("products.holdCtrlToSelectMultiple")}
                        </p>
                      </>
                    ) : (
                      <div className="w-full border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-[#f7f5f2]/80 dark:bg-white/[0.03] text-brand-champagne dark:text-white/45 min-h-[100px] flex items-center justify-center">
                        <p className="text-center">{t("admin.products.noSubcategoriesAvailable")}</p>
                      </div>
                    )}
                  </div>

                  {/* Featured Status */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("products.featuredStatus")}
                    </label>
                    <select
                      value={bulkEditData.featured}
                      onChange={(e) =>
                        setBulkEditData({ ...bulkEditData, featured: e.target.value })
                      }
                      className="w-full border border-brand-champagne/25 dark:border-white/10 rounded-lg px-3 py-2 text-sm bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                    >
                      <option value="">{t("products.noChange")}</option>
                      <option value="true">{t("products.featured")}</option>
                      <option value="false">{t("products.notFeatured")}</option>
                    </select>
                  </div>

                  {/* Product Tags - Independent checkboxes */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("admin.products.productTags")}
                    </label>
                    <p className="text-xs text-brand-champagne dark:text-white/45 mb-3">
                      {t("admin.products.productTagsBulkHint")}
                    </p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="bulk-outOfStock"
                          checked={bulkEditData.outOfStock === "true"}
                          onChange={(e) => {
                            setBulkEditData({ 
                              ...bulkEditData, 
                              outOfStock: e.target.checked ? "true" : "" 
                            });
                          }}
                          className="h-4 w-4"
                        />
                        <label htmlFor="bulk-outOfStock" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                          {t("admin.products.outOfStock")}
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="bulk-hemaFree"
                          checked={bulkEditData.hemaFree === "true"}
                          onChange={(e) => {
                            setBulkEditData({ 
                              ...bulkEditData, 
                              hemaFree: e.target.checked ? "true" : "" 
                            });
                          }}
                          className="h-4 w-4"
                        />
                        <label htmlFor="bulk-hemaFree" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                          {t("admin.products.hemaFree")}
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Container */}
                <div className="flex-1 space-y-4">
                  {/* Price */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("products.price")}
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={bulkEditData.price}
                      onChange={(e) =>
                        setBulkEditData({ ...bulkEditData, price: e.target.value })
                      }
                      placeholder={t("products.leaveEmptyToSkip")}
                      className="w-full"
                    />
                  </div>

                  {/* Discount Price */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("admin.products.discountPrice")}
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={bulkEditData.discountPrice}
                      onChange={(e) =>
                        setBulkEditData({ ...bulkEditData, discountPrice: e.target.value })
                      }
                      placeholder={t("products.leaveEmptyToSkip")}
                      className="w-full"
                    />
                    <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                      {t("admin.products.discountPriceBulkHint")}
                    </p>
                  </div>

                  {/* Showcasing Sections */}
                  <div>
                    <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                      {t("admin.products.showcasingSections")}
                    </label>
                    <p className="text-xs text-brand-champagne dark:text-white/45 mb-3">
                      {t("admin.products.showcasingSectionsBulkHint")}
                    </p>
                    <div className="max-h-48 overflow-y-auto border border-brand-champagne/25 dark:border-white/10 rounded-lg p-3 bg-white dark:bg-[#211f1c]">
                      {showcasingSections.map((section) => (
                        <label
                          key={section.value}
                          className="flex items-center gap-2 py-2 px-2 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={bulkEditData.showcasingSections.includes(section.value)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setBulkEditData({
                                  ...bulkEditData,
                                  showcasingSections: [...bulkEditData.showcasingSections, section.value],
                                });
                              } else {
                                setBulkEditData({
                                  ...bulkEditData,
                                  showcasingSections: bulkEditData.showcasingSections.filter((id) => id !== section.value),
                                });
                              }
                            }}
                            className="h-4 w-4 accent-pink-900"
                          />
                          <span className="text-sm text-[#211f1c] dark:text-white">{section.label}</span>
                        </label>
                      ))}
                    </div>
                    {bulkEditData.showcasingSections.length > 0 && (
                      <p className="mt-2 text-xs text-brand-champagne dark:text-white/45">
                        {t("admin.products.sectionsSelected", { count: String(bulkEditData.showcasingSections.length) })}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <Button
                  onClick={handleBulkEdit}
                  disabled={isBulkEditing}
                  className="flex-1 bg-brand-black text-white hover:bg-pink-900"
                >
                  {isBulkEditing ? t("common.loading") : t("products.updateProducts")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowBulkEditModal(false);
                    setBulkEditData({ categoryId: "", subcategoryIds: [], featured: "", outOfStock: "", hemaFree: "", price: "", discountPrice: "", showcasingSections: [] });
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

function ProductsLoadingFallback() {
  const { t } = useLanguage();
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-champagne/25 border-t-pink-900 mx-auto"></div>
        <p className="mt-4 text-sm text-brand-champagne dark:text-white/50">{t("common.loading")}</p>
      </div>
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<ProductsLoadingFallback />}>
      <AdminProductsPageContent />
    </Suspense>
  );
}
