"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { useAdminShowcasingSections } from "@/hooks/use-admin-showcasing-sections";

interface Product {
  id: string;
  name: string;
}

interface Category {
  id: string;
  name: string;
}

interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discountType: "PERCENTAGE" | "FIXED";
  discountValue: string;
  minPurchaseAmount: string | null;
  maxDiscountAmount: string | null;
  minPurchaseIncludesDelivery: boolean;
  freeShipping?: boolean;
  forcePaidShipping?: boolean;
  usageLimit: number | null;
  userUsageLimit: number | null;
  validFrom: string;
  validUntil: string | null;
  isActive: boolean;
  includedProducts: string[];
  includedProductLimits?: Record<string, number> | null;
  excludedProducts: string[];
  includedCategories: string[];
  excludedCategories: string[];
  includedShowcasingSections?: string[];
  excludedShowcasingSections?: string[];
}

export default function EditCouponPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = useLanguage();
  const menuSections = useAdminShowcasingSections();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [formData, setFormData] = useState({
    code: "",
    description: "",
    discountType: "PERCENTAGE" as "PERCENTAGE" | "FIXED",
    discountValue: "",
    minPurchaseAmount: "",
    maxDiscountAmount: "",
    minPurchaseIncludesDelivery: false,
    freeShipping: false,
    forcePaidShipping: false,
    usageLimit: "",
    userUsageLimit: "",
    validFrom: "",
    validUntil: "",
    isActive: true,
    includedProducts: [] as string[],
    includedProductLimits: {} as Record<string, string>,
    excludedProducts: [] as string[],
    includedCategories: [] as string[],
    excludedCategories: [] as string[],
    includedShowcasingSections: [] as string[],
    excludedShowcasingSections: [] as string[],
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/products?limit=1000");
      if (res.ok) {
        const data = await res.json();
        setProducts(Array.isArray(data) ? data : (data.products || []));
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories?limit=1000");
      if (res.ok) {
        const data = await res.json();
        setCategories(Array.isArray(data) ? data : (data.categories || []));
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  useEffect(() => {
    if (params.id) {
      fetchCoupon();
    }
  }, [params.id]);

  const fetchCoupon = async () => {
    try {
      const res = await fetch(`/api/coupons/${params.id}`);
      if (res.ok) {
        const coupon: Coupon = await res.json();
        
        // Format dates for datetime-local input
        const formatDateForInput = (dateString: string) => {
          const date = new Date(dateString);
          return date.toISOString().slice(0, 16); // Format: YYYY-MM-DDTHH:mm
        };

        setFormData({
          code: coupon.code || "",
          description: coupon.description || "",
          discountType: coupon.discountType || "PERCENTAGE",
          discountValue: coupon.discountValue?.toString() || "",
          minPurchaseAmount: coupon.minPurchaseAmount?.toString() || "",
          maxDiscountAmount: coupon.maxDiscountAmount?.toString() || "",
          minPurchaseIncludesDelivery: coupon.minPurchaseIncludesDelivery || false,
          freeShipping: coupon.freeShipping || false,
          forcePaidShipping: coupon.forcePaidShipping || false,
          usageLimit: coupon.usageLimit?.toString() || "",
          userUsageLimit: coupon.userUsageLimit?.toString() || "",
          validFrom: formatDateForInput(coupon.validFrom),
          validUntil: coupon.validUntil
            ? formatDateForInput(coupon.validUntil)
            : "",
          isActive: coupon.isActive,
          includedProducts: coupon.includedProducts || [],
          includedProductLimits: Object.fromEntries(
            Object.entries(coupon.includedProductLimits || {}).map(([id, qty]) => [
              id,
              String(qty),
            ])
          ),
          excludedProducts: coupon.excludedProducts || [],
          includedCategories: coupon.includedCategories || [],
          excludedCategories: coupon.excludedCategories || [],
          includedShowcasingSections: coupon.includedShowcasingSections || [],
          excludedShowcasingSections: coupon.excludedShowcasingSections || [],
        });
      } else {
        setError(t("admin.coupons.notFound"));
      }
    } catch (error) {
      console.error("Failed to fetch coupon:", error);
      setError(t("admin.coupons.failedLoad"));
    } finally {
      setIsFetching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validation
    if (!formData.code.trim()) {
      setError(t("admin.coupons.codeRequired"));
      return;
    }

    const discountValueNum = parseFloat(formData.discountValue || "0");
    if (
      isNaN(discountValueNum) ||
      discountValueNum < 0 ||
      (discountValueNum === 0 && !formData.freeShipping)
    ) {
      setError(
        formData.freeShipping
          ? t("admin.coupons.discountZeroOrPositive")
          : t("admin.coupons.discountPositiveOrFreeShipEdit")
      );
      return;
    }

    if (
      formData.discountType === "PERCENTAGE" &&
      parseFloat(formData.discountValue) > 100
    ) {
      setError(t("admin.coupons.percentageMax"));
      return;
    }

    if (
      formData.minPurchaseAmount &&
      parseFloat(formData.minPurchaseAmount) < 0
    ) {
      setError(t("admin.coupons.minPurchaseInvalid"));
      return;
    }

    if (
      formData.maxDiscountAmount &&
      parseFloat(formData.maxDiscountAmount) < 0
    ) {
      setError(t("admin.coupons.maxDiscountInvalid"));
      return;
    }

    if (formData.usageLimit && parseInt(formData.usageLimit) < 0) {
      setError(t("admin.coupons.usageLimitInvalid"));
      return;
    }

    if (formData.userUsageLimit && parseInt(formData.userUsageLimit) < 0) {
      setError(t("admin.coupons.userUsageLimitInvalid"));
      return;
    }

    if (
      formData.validUntil &&
      new Date(formData.validUntil) < new Date(formData.validFrom)
    ) {
      setError(t("admin.coupons.validUntilAfterFrom"));
      return;
    }

    setIsLoading(true);

    try {
      const couponData = {
        code: formData.code.trim(),
        description: formData.description.trim() || null,
        discountType: formData.discountType,
        discountValue: parseFloat(formData.discountValue),
        minPurchaseAmount: formData.minPurchaseAmount
          ? parseFloat(formData.minPurchaseAmount)
          : null,
        maxDiscountAmount: formData.maxDiscountAmount
          ? parseFloat(formData.maxDiscountAmount)
          : null,
        minPurchaseIncludesDelivery: formData.minPurchaseIncludesDelivery,
        freeShipping: formData.freeShipping,
        forcePaidShipping: formData.forcePaidShipping,
        usageLimit: formData.usageLimit ? parseInt(formData.usageLimit) : null,
        userUsageLimit: formData.userUsageLimit
          ? parseInt(formData.userUsageLimit)
          : null,
        validFrom: formData.validFrom || new Date().toISOString(),
        validUntil: formData.validUntil || null,
        isActive: formData.isActive,
        includedProducts: formData.includedProducts,
        includedProductLimits: Object.fromEntries(
          formData.includedProducts
            .map((id) => {
              const raw = formData.includedProductLimits[id]?.trim();
              if (!raw) return null;
              const n = parseInt(raw, 10);
              if (!Number.isFinite(n) || n <= 0) return null;
              return [id, n] as const;
            })
            .filter(Boolean) as Array<[string, number]>
        ),
        excludedProducts: formData.excludedProducts,
        includedCategories: formData.includedCategories,
        excludedCategories: formData.excludedCategories,
        includedShowcasingSections: formData.includedShowcasingSections,
        excludedShowcasingSections: formData.excludedShowcasingSections,
      };

      const res = await fetch(`/api/coupons/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(couponData),
      });

      if (res.ok) {
        router.push("/admin/coupons");
      } else {
        const data = await res.json();
        setError(data.error || t("admin.coupons.failedUpdate"));
      }
    } catch (error) {
      console.error("Failed to update coupon:", error);
      setError(t("admin.coupons.errorUpdate"));
    } finally {
      setIsLoading(false);
    }
  };

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  if (isFetching) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black dark:border-white"></div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          {t("admin.coupons.editCoupon")}
        </h1>
        <div className="text-sm text-gray-600 dark:text-gray-400">
          {t("admin.coupons.breadcrumbDashboard")} <span className="mx-2">&gt;</span> {t("admin.coupons.breadcrumbSales")}{" "}
          <span className="mx-2">&gt;</span> {t("admin.coupons.breadcrumbCoupons")}{" "}
          <span className="mx-2">&gt;</span> {t("admin.coupons.editCoupon")}
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
        <Card className="bg-white dark:bg-gray-800">
          <CardContent className="p-6 space-y-6">
            {/* Coupon Code */}
            <div>
              <label
                htmlFor="code"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                {t("admin.coupons.code")} <span className="text-red-500">*</span>
              </label>
              <Input
                id="code"
                placeholder={t("admin.coupons.codePlaceholder")}
                value={formData.code}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    code: e.target.value.toUpperCase(),
                  })
                }
                required
                className="w-full"
              />
              <p className="mt-1 text-xs text-gray-500">
                {t("admin.coupons.codeHint")}
              </p>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
              >
                {t("admin.coupons.description")}
              </label>
              <textarea
                id="description"
                placeholder={t("admin.coupons.descriptionPlaceholder")}
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="flex min-h-[80px] w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Discount Type and Value */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="discountType"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.discountType")} <span className="text-red-500">*</span>
                </label>
                <select
                  id="discountType"
                  value={formData.discountType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      discountType: e.target.value as "PERCENTAGE" | "FIXED",
                    })
                  }
                  className="flex h-10 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="PERCENTAGE">{t("admin.coupons.percentage")}</option>
                  <option value="FIXED">{t("admin.coupons.fixedAmount")}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="discountValue"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.discountValue")} <span className="text-red-500">*</span>
                </label>
                <Input
                  id="discountValue"
                  type="number"
                  step={formData.discountType === "PERCENTAGE" ? "1" : "0.01"}
                  min="0"
                  max={formData.discountType === "PERCENTAGE" ? "100" : undefined}
                  placeholder={
                    formData.discountType === "PERCENTAGE" ? "10" : "10.00"
                  }
                  value={formData.discountValue}
                  onChange={(e) =>
                    setFormData({ ...formData, discountValue: e.target.value })
                  }
                  required
                  className="w-full"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {formData.discountType === "PERCENTAGE"
                    ? t("admin.coupons.enterPercentage")
                    : t("admin.coupons.enterFixedAmount")}
                </p>
              </div>
            </div>

            {/* Min Purchase Amount and Max Discount Amount */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="minPurchaseAmount"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.minPurchase")}
                </label>
                <Input
                  id="minPurchaseAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formData.minPurchaseAmount}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minPurchaseAmount: e.target.value,
                    })
                  }
                  className="w-full"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.minPurchaseHint")}
                </p>
                <label className="flex items-center gap-2 mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.minPurchaseIncludesDelivery}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        minPurchaseIncludesDelivery: e.target.checked,
                      })
                    }
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {t("admin.coupons.includeDelivery")}
                  </span>
                </label>
                <label className="flex items-center gap-2 mt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.freeShipping}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        freeShipping: e.target.checked,
                        forcePaidShipping: e.target.checked
                          ? false
                          : formData.forcePaidShipping,
                      })
                    }
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {t("admin.coupons.freeShipping")}
                  </span>
                </label>
                <label className="flex items-center gap-2 mt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.forcePaidShipping}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        forcePaidShipping: e.target.checked,
                        freeShipping: e.target.checked
                          ? false
                          : formData.freeShipping,
                      })
                    }
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <span className="text-xs text-gray-600 dark:text-gray-400">
                    {t("admin.coupons.forcePaidShipping")}
                  </span>
                </label>
              </div>

              <div>
                <label
                  htmlFor="maxDiscountAmount"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.maxDiscount")}
                </label>
                <Input
                  id="maxDiscountAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={formData.maxDiscountAmount}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxDiscountAmount: e.target.value,
                    })
                  }
                  className="w-full"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.maxDiscountHint")}
                </p>
              </div>
            </div>

            {/* Usage Limits */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="usageLimit"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.totalUsageLimit")}
                </label>
                <Input
                  id="usageLimit"
                  type="number"
                  min="0"
                  placeholder={t("admin.coupons.unlimited")}
                  value={formData.usageLimit}
                  onChange={(e) =>
                    setFormData({ ...formData, usageLimit: e.target.value })
                  }
                  className="w-full"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.totalUsageHint")}
                </p>
              </div>

              <div>
                <label
                  htmlFor="userUsageLimit"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.perUserLimit")}
                </label>
                <Input
                  id="userUsageLimit"
                  type="number"
                  min="0"
                  placeholder={t("admin.coupons.unlimited")}
                  value={formData.userUsageLimit}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      userUsageLimit: e.target.value,
                    })
                  }
                  className="w-full"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.perUserHint")}
                </p>
              </div>
            </div>

            {/* Valid From and Valid Until */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="validFrom"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.validFrom")} <span className="text-red-500">*</span>
                </label>
                <Input
                  id="validFrom"
                  type="datetime-local"
                  value={formData.validFrom}
                  onChange={(e) =>
                    setFormData({ ...formData, validFrom: e.target.value })
                  }
                  required
                  className="w-full"
                />
              </div>

              <div>
                <label
                  htmlFor="validUntil"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2"
                >
                  {t("admin.coupons.validUntil")}
                </label>
                <Input
                  id="validUntil"
                  type="datetime-local"
                  value={formData.validUntil}
                  onChange={(e) =>
                    setFormData({ ...formData, validUntil: e.target.value })
                  }
                  className="w-full"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.noExpiryHint")}
                </p>
              </div>
            </div>

            {/* Product and Category Restrictions */}
            <div className="space-y-6 border-t pt-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {t("admin.coupons.restrictionsTitle")}
              </h3>
              
              {/* Included Products */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t("admin.coupons.includedProducts")}
                </label>
                <select
                  onChange={(e) => {
                    const productId = e.target.value;
                    if (productId && !formData.includedProducts.includes(productId)) {
                      setFormData({
                        ...formData,
                        includedProducts: [...formData.includedProducts, productId],
                        excludedProducts: formData.excludedProducts.filter(id => id !== productId),
                      });
                    }
                    e.target.value = "";
                  }}
                  className="flex h-10 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{t("admin.coupons.selectProductInclude")}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
                {formData.includedProducts.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {formData.includedProducts.map((productId) => {
                      const product = products.find(p => p.id === productId);
                      return product ? (
                        <div
                          key={productId}
                          className="flex flex-wrap items-center gap-2 rounded border border-blue-200 bg-blue-50 px-2 py-1.5 dark:border-blue-800 dark:bg-blue-950"
                        >
                          <span className="min-w-0 flex-1 text-xs font-medium text-blue-900 dark:text-blue-100">
                            {product.name}
                          </span>
                          <label className="flex items-center gap-1 text-[11px] text-blue-800 dark:text-blue-200">
                            {t("admin.coupons.maxQty")}
                            <Input
                              type="number"
                              min={1}
                              step={1}
                              placeholder="∞"
                              value={formData.includedProductLimits[productId] || ""}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  includedProductLimits: {
                                    ...formData.includedProductLimits,
                                    [productId]: e.target.value.replace(/[^\d]/g, ""),
                                  },
                                })
                              }
                              className="h-8 w-16 px-2 text-xs"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const nextLimits = { ...formData.includedProductLimits };
                              delete nextLimits[productId];
                              setFormData({
                                ...formData,
                                includedProducts: formData.includedProducts.filter(
                                  (id) => id !== productId
                                ),
                                includedProductLimits: nextLimits,
                              });
                            }}
                            className="text-blue-700 hover:text-blue-900 dark:text-blue-200"
                            aria-label={t("admin.coupons.removeProduct", { name: product.name })}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : null;
                    })}
                  </div>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.includedProductsHint")}
                </p>
              </div>

              {/* Excluded Products */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t("admin.coupons.excludedProducts")}
                </label>
                <select
                  onChange={(e) => {
                    const productId = e.target.value;
                    if (productId && !formData.excludedProducts.includes(productId)) {
                      const nextLimits = { ...formData.includedProductLimits };
                      delete nextLimits[productId];
                      setFormData({
                        ...formData,
                        excludedProducts: [...formData.excludedProducts, productId],
                        includedProducts: formData.includedProducts.filter(id => id !== productId),
                        includedProductLimits: nextLimits,
                      });
                    }
                    e.target.value = "";
                  }}
                  className="flex h-10 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{t("admin.coupons.selectProductExclude")}</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
                {formData.excludedProducts.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {formData.excludedProducts.map((productId) => {
                      const product = products.find(p => p.id === productId);
                      return product ? (
                        <span
                          key={productId}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded text-xs"
                        >
                          {product.name}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                excludedProducts: formData.excludedProducts.filter(id => id !== productId),
                              })
                            }
                            className="hover:text-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.excludedProductsHint")}
                </p>
              </div>

              {/* Included Categories + shop menu lines */}
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t("admin.coupons.includedCategories")}
                  </label>
                  <button
                    type="button"
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                    onClick={() => {
                      const all = menuSections.map((s) => s.value);
                      setFormData({
                        ...formData,
                        includedShowcasingSections: Array.from(
                          new Set([...formData.includedShowcasingSections, ...all])
                        ),
                        excludedShowcasingSections: formData.excludedShowcasingSections.filter(
                          (v) => !all.includes(v)
                        ),
                      });
                    }}
                  >
                    {t("admin.coupons.addAllMenuSections")}
                  </button>
                </div>
                <select
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!raw) return;
                    if (raw.startsWith("menu:")) {
                      const value = raw.slice(5);
                      if (!formData.includedShowcasingSections.includes(value)) {
                        setFormData({
                          ...formData,
                          includedShowcasingSections: [
                            ...formData.includedShowcasingSections,
                            value,
                          ],
                          excludedShowcasingSections:
                            formData.excludedShowcasingSections.filter((v) => v !== value),
                        });
                      }
                    } else if (!formData.includedCategories.includes(raw)) {
                      setFormData({
                        ...formData,
                        includedCategories: [...formData.includedCategories, raw],
                        excludedCategories: formData.excludedCategories.filter(
                          (id) => id !== raw
                        ),
                      });
                    }
                    e.target.value = "";
                  }}
                  className="flex h-10 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{t("admin.coupons.selectCategoryInclude")}</option>
                  <optgroup label={t("admin.coupons.menuSectionsOptGroup")}>
                    {menuSections.map((section) => (
                      <option key={`inc-menu-${section.value}`} value={`menu:${section.value}`}>
                        {section.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t("admin.coupons.categoriesOptGroup")}>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
                {(formData.includedCategories.length > 0 ||
                  formData.includedShowcasingSections.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {formData.includedShowcasingSections.map((value) => {
                      const section = menuSections.find((s) => s.value === value);
                      return (
                        <span
                          key={`inc-sc-${value}`}
                          className="inline-flex items-center gap-1 rounded bg-violet-100 px-2 py-1 text-xs text-violet-900 dark:bg-violet-900 dark:text-violet-100"
                        >
                          {section?.label || value}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                includedShowcasingSections:
                                  formData.includedShowcasingSections.filter((v) => v !== value),
                              })
                            }
                            className="hover:text-violet-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                    {formData.includedCategories.map((categoryId) => {
                      const category = categories.find((c) => c.id === categoryId);
                      return category ? (
                        <span
                          key={categoryId}
                          className="inline-flex items-center gap-1 rounded bg-blue-100 px-2 py-1 text-xs text-blue-800 dark:bg-blue-900 dark:text-blue-200"
                        >
                          {category.name}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                includedCategories: formData.includedCategories.filter(
                                  (id) => id !== categoryId
                                ),
                              })
                            }
                            className="hover:text-blue-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.includedCategoriesHint")}
                </p>
              </div>

              {/* Excluded Categories + shop menu lines */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("admin.coupons.excludedCategories")}
                </label>
                <select
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (!raw) return;
                    if (raw.startsWith("menu:")) {
                      const value = raw.slice(5);
                      if (!formData.excludedShowcasingSections.includes(value)) {
                        setFormData({
                          ...formData,
                          excludedShowcasingSections: [
                            ...formData.excludedShowcasingSections,
                            value,
                          ],
                          includedShowcasingSections:
                            formData.includedShowcasingSections.filter((v) => v !== value),
                        });
                      }
                    } else if (!formData.excludedCategories.includes(raw)) {
                      setFormData({
                        ...formData,
                        excludedCategories: [...formData.excludedCategories, raw],
                        includedCategories: formData.includedCategories.filter(
                          (id) => id !== raw
                        ),
                      });
                    }
                    e.target.value = "";
                  }}
                  className="flex h-10 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">{t("admin.coupons.selectCategoryExclude")}</option>
                  <optgroup label={t("admin.coupons.menuSectionsOptGroup")}>
                    {menuSections.map((section) => (
                      <option key={`exc-menu-${section.value}`} value={`menu:${section.value}`}>
                        {section.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t("admin.coupons.categoriesOptGroup")}>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
                {(formData.excludedCategories.length > 0 ||
                  formData.excludedShowcasingSections.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {formData.excludedShowcasingSections.map((value) => {
                      const section = menuSections.find((s) => s.value === value);
                      return (
                        <span
                          key={`exc-sc-${value}`}
                          className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-1 text-xs text-rose-900 dark:bg-rose-900 dark:text-rose-100"
                        >
                          {section?.label || value}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                excludedShowcasingSections:
                                  formData.excludedShowcasingSections.filter((v) => v !== value),
                              })
                            }
                            className="hover:text-rose-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      );
                    })}
                    {formData.excludedCategories.map((categoryId) => {
                      const category = categories.find((c) => c.id === categoryId);
                      return category ? (
                        <span
                          key={categoryId}
                          className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-1 text-xs text-red-800 dark:bg-red-900 dark:text-red-200"
                        >
                          {category.name}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                excludedCategories: formData.excludedCategories.filter(
                                  (id) => id !== categoryId
                                ),
                              })
                            }
                            className="hover:text-red-600"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
                <p className="mt-1 text-xs text-gray-500">
                  {t("admin.coupons.excludedCategoriesHint")}
                </p>
              </div>
            </div>

            {/* Active Status */}
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) =>
                    setFormData({ ...formData, isActive: e.target.checked })
                  }
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("admin.coupons.active")}
                </span>
              </label>
              <p className="mt-1 text-xs text-gray-500">
                {t("admin.coupons.inactiveHint")}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-row gap-3">
          <Button
            type="submit"
            disabled={isLoading}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium"
          >
            {isLoading ? t("common.updating") : t("admin.coupons.updateCoupon")}
          </Button>
          <Button
            type="button"
            onClick={() => router.push("/admin/coupons")}
            variant="outline"
            className="flex-1 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 font-medium"
          >
            {t("common.cancel")}
          </Button>
        </div>
      </form>
    </div>
  );
}
