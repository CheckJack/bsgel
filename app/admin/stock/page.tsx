"use client";

import { useCallback, useEffect, useRef, useState, Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight, Package, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/lib/utils";
import { formatPrice, cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/language-context";

type StockProduct = {
  id: string;
  name: string;
  image: string | null;
  hasImage?: boolean;
  price: string;
  salePrice: string | null;
  stockQuantity: number;
  outOfStock: boolean;
  featured: boolean;
  showcasingSections: string[];
  category: { id: string; name: string } | null;
};

type Category = { id: string; name: string };

function stockStatusLabel(qty: number, t: (k: string) => string) {
  if (qty <= 0) {
    return {
      label: t("admin.stock.statusOut"),
      className: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
    };
  }
  if (qty <= 2) {
    return {
      label: t("admin.stock.statusLow"),
      className: "bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca",
    };
  }
  return {
    label: t("admin.stock.statusIn"),
    className: "bg-brand-black text-white",
  };
}

function StockManagementContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<StockProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const hasLoadedOnce = useRef(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stockStatus, setStockStatus] = useState("");
  const [urgent, setUrgent] = useState(searchParams.get("urgent") === "true");
  const [featured, setFeatured] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkQty, setBulkQty] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [editingStock, setEditingStock] = useState<Record<string, string>>({});

  useEffect(() => {
    const tmr = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(tmr);
  }, [search]);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [debouncedSearch, categoryId, stockStatus, urgent, featured]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/admin/stock/categories");
        if (res.ok) {
          const data = await res.json();
          setCategories(data.categories ?? []);
        }
      } catch {
        /* categories are non-blocking */
      }
    })();
  }, []);

  const fetchProducts = useCallback(
    async (silent = false) => {
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      if (!hasLoadedOnce.current) {
        setLoading(true);
      } else if (!silent) {
        setRefreshing(true);
      }

      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set("search", debouncedSearch);
        if (categoryId) params.set("categoryId", categoryId);
        if (stockStatus) params.set("stockStatus", stockStatus);
        if (urgent) params.set("urgent", "true");
        if (featured) params.set("featured", featured);
        params.set("page", String(page));
        params.set("limit", String(limit));
        const res = await fetch(`/api/admin/stock?${params}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Failed to load");
        const data = await res.json();
        setProducts(data.products);
        setTotal(data.total);
        setTotalPages(data.totalPages ?? 1);
        hasLoadedOnce.current = true;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        toast(t("admin.stock.loadError"), "error");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [debouncedSearch, categoryId, stockStatus, urgent, featured, page, limit, t]
  );

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const saveStock = async (productId: string, qty: number) => {
    try {
      const res = await fetch(`/api/admin/stock/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockQuantity: qty }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed");
      }
      const data = await res.json();
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                stockQuantity: data.stockQuantity,
                outOfStock: data.outOfStock ?? data.stockQuantity <= 0,
              }
            : p
        )
      );
      toast(t("admin.stock.updateSuccess"), "success");
      void fetchProducts(true);
      return true;
    } catch (e: unknown) {
      toast(e instanceof Error ? e.message : t("admin.stock.updateError"), "error");
      return false;
    }
  };

  const handleInlineKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>, product: StockProduct) => {
    if (e.key !== "Enter") return;
    const val = parseInt(editingStock[product.id] ?? String(product.stockQuantity), 10);
    if (Number.isNaN(val) || val < 0) {
      toast(t("admin.stock.invalidQty"), "error");
      return;
    }
    await saveStock(product.id, val);
    setEditingStock((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
  };

  const handleBulkSave = async () => {
    const qty = parseInt(bulkQty, 10);
    if (Number.isNaN(qty) || qty < 0 || selected.size === 0) {
      toast(t("admin.stock.invalidBulk"), "error");
      return;
    }
    try {
      const res = await fetch("/api/admin/stock/bulk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: Array.from(selected), stockQuantity: qty }),
      });
      if (!res.ok) throw new Error();
      toast(t("admin.stock.bulkSuccess"), "success");
      setSelected(new Set());
      setShowBulk(false);
      setBulkQty("");
      void fetchProducts(true);
    } catch {
      toast(t("admin.stock.updateError"), "error");
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const fieldClass =
    "rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] transition-colors focus:border-brand-champagne focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-white/5 dark:text-white";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.stock.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.stock.subtitle")}
          </p>
        </div>
        <Button
          variant={urgent ? "default" : "outline"}
          className={cn(
            urgent
              ? "bg-pink-900 text-white hover:bg-brand-black"
              : "border-brand-champagne/30 text-[#211f1c] hover:bg-brand-sweet-bianca/45"
          )}
          onClick={() => setUrgent((u) => !u)}
        >
          <AlertTriangle className="mr-2 size-4" />
          {t("admin.stock.urgent")}
        </Button>
      </div>

      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-champagne" />
              <Input
                className="border-brand-champagne/25 pl-9 focus-visible:ring-brand-sweet-bianca/80"
                placeholder={t("admin.stock.searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className={fieldClass}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">{t("admin.stock.allCategories")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              className={fieldClass}
              value={stockStatus}
              onChange={(e) => { setStockStatus(e.target.value); setUrgent(false); }}
            >
              <option value="">{t("admin.stock.allStock")}</option>
              <option value="out">{t("admin.stock.filterOut")}</option>
              <option value="low">{t("admin.stock.filterLow")}</option>
              <option value="in">{t("admin.stock.filterIn")}</option>
            </select>
            <select
              className={fieldClass}
              value={featured}
              onChange={(e) => setFeatured(e.target.value)}
            >
              <option value="">{t("admin.stock.allFeatured")}</option>
              <option value="true">{t("admin.stock.featuredOnly")}</option>
              <option value="false">{t("admin.stock.notFeatured")}</option>
            </select>
          </div>

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-brand-champagne/20 bg-[#f7f5f2] p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <span className="text-sm text-[#211f1c] dark:text-white">
                {t("admin.stock.selected").replace("{n}", String(selected.size))}
              </span>
              <Button
                size="sm"
                className="bg-brand-black text-white hover:bg-pink-900"
                onClick={() => setShowBulk(true)}
              >
                {t("admin.stock.bulkEdit")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                {t("admin.stock.clearSelection")}
              </Button>
            </div>
          )}

          {showBulk && (
            <div className="flex flex-wrap items-end gap-2 rounded-md border border-brand-champagne/20 bg-brand-sweet-bianca/25 p-4 dark:border-white/10 dark:bg-brand-sweet-bianca/10">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-[0.12em] text-brand-champagne">
                  {t("admin.stock.setStockTo")}
                </label>
                <Input
                  type="number"
                  min={0}
                  value={bulkQty}
                  onChange={(e) => setBulkQty(e.target.value)}
                  className="w-32 border-brand-champagne/25"
                />
              </div>
              <Button className="bg-brand-black text-white hover:bg-pink-900" onClick={handleBulkSave}>
                {t("admin.stock.apply")}
              </Button>
              <Button variant="ghost" onClick={() => setShowBulk(false)}>
                {t("admin.stock.cancel")}
              </Button>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-brand-champagne">
              {total} {t("admin.stock.productsCount")}
              {total > 0 && (
                <>
                  {" · "}
                  {t("table.showing")} {(page - 1) * limit + 1} {t("table.to")}{" "}
                  {Math.min(page * limit, total)} {t("table.of")} {total}
                </>
              )}
            </p>
            <div className="flex items-center gap-2">
              <label htmlFor="stock-page-size" className="text-xs text-brand-champagne">
                {t("table.entriesPerPage")}
              </label>
              <select
                id="stock-page-size"
                className="rounded-md border border-brand-champagne/25 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-white/5"
                value={limit}
                onChange={(e) => {
                  setLimit(parseInt(e.target.value, 10));
                  setPage(1);
                }}
              >
                {[25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center gap-3 py-10">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
              <p className="text-sm text-brand-champagne">{t("admin.stock.loading")}</p>
            </div>
          ) : products.length === 0 ? (
            <p className="py-8 text-center text-brand-champagne">{t("admin.stock.noProducts")}</p>
          ) : (
            <div
              className={cn(
                "overflow-x-auto rounded-md border border-brand-champagne/15 transition-opacity dark:border-white/10",
                refreshing && "pointer-events-none opacity-60"
              )}
            >
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2] dark:border-white/10 dark:bg-white/[0.03]">
                    <th className="w-10 p-3" />
                    <th className="p-3 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">
                      {t("admin.stock.colProduct")}
                    </th>
                    <th className="p-3 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">
                      {t("admin.stock.colCategory")}
                    </th>
                    <th className="p-3 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">
                      {t("admin.stock.colPrice")}
                    </th>
                    <th className="p-3 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">
                      {t("admin.stock.colStock")}
                    </th>
                    <th className="p-3 text-[11px] font-medium uppercase tracking-[0.12em] text-brand-champagne">
                      {t("admin.stock.colStatus")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {products.map((product, index) => {
                    const status = stockStatusLabel(product.stockQuantity, t);
                    const displayVal = editingStock[product.id] ?? String(product.stockQuantity);
                    const isSelected = selected.has(product.id);
                    return (
                      <tr
                        key={product.id}
                        onClick={() => toggleSelect(product.id)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isSelected
                            ? "bg-brand-sweet-bianca/45 dark:bg-brand-sweet-bianca/15"
                            : index % 2 === 0
                              ? "bg-white dark:bg-[#211f1c]"
                              : "bg-[#faf8f6] dark:bg-white/[0.02]"
                        )}
                      >
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(product.id)}
                            className="accent-pink-900"
                            aria-label={`Select ${product.name}`}
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <div className="relative size-10 shrink-0 overflow-hidden rounded-md bg-brand-sweet-bianca/60 dark:bg-white/10">
                              {product.image ? (
                                <Image src={product.image} alt="" fill className="object-cover" sizes="40px" />
                              ) : (
                                <Package className="m-2 size-6 text-brand-champagne" />
                              )}
                            </div>
                            <span className="font-medium text-[#211f1c] dark:text-white">{product.name}</span>
                          </div>
                        </td>
                        <td className="p-3 text-brand-champagne">{product.category?.name ?? "—"}</td>
                        <td className="p-3 font-medium text-[#211f1c] dark:text-white">
                          {formatPrice(product.salePrice || product.price)}
                        </td>
                        <td className="p-3" onClick={(e) => e.stopPropagation()}>
                          <Input
                            type="number"
                            min={0}
                            className="w-24 border-brand-champagne/25 focus-visible:ring-brand-sweet-bianca/80"
                            value={displayVal}
                            onChange={(e) => setEditingStock((prev) => ({ ...prev, [product.id]: e.target.value }))}
                            onKeyDown={(e) => handleInlineKeyDown(e, product)}
                          />
                        </td>
                        <td className="p-3">
                          <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", status.className)}>
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && products.length > 0 && totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-4 border-t border-brand-champagne/15 pt-4 dark:border-white/10 sm:flex-row">
              <p className="text-sm text-brand-champagne">
                {t("table.page")} {page} {t("table.of")} {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="rounded-md border border-brand-champagne/30 p-2 transition-colors hover:bg-brand-sweet-bianca/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/10"
                  aria-label={t("table.previous")}
                >
                  <ChevronLeft className="size-4" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      (p >= page - 1 && p <= page + 1)
                  )
                  .map((p, idx, arr) => (
                    <div key={p} className="flex items-center gap-1">
                      {idx > 0 && arr[idx - 1] !== p - 1 && (
                        <span className="px-1 text-brand-champagne">…</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPage(p)}
                        className={cn(
                          "min-w-[2.25rem] rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                          page === p
                            ? "bg-brand-black text-white hover:bg-pink-900"
                            : "border border-brand-champagne/30 text-[#211f1c] hover:bg-brand-sweet-bianca/40 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
                        )}
                      >
                        {p}
                      </button>
                    </div>
                  ))}

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="rounded-md border border-brand-champagne/30 p-2 transition-colors hover:bg-brand-sweet-bianca/40 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/10"
                  aria-label={t("table.next")}
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StockLoadingFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" />
      <p className="text-sm text-brand-champagne">{t("common.loading")}</p>
    </div>
  );
}

export default function StockManagementPage() {
  return (
    <Suspense fallback={<StockLoadingFallback />}>
      <StockManagementContent />
    </Suspense>
  );
}
