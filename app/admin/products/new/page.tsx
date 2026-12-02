"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { BlogFaqEditor } from "@/components/admin/blog-faq-editor";
import {
  EMPTY_PRODUCT_INFO_TABS,
  ProductInfoTabsEditor,
  type ProductInfoTabsValue,
} from "@/components/admin/product-info-tabs-editor";
import { X, Upload, ChevronLeft, ChevronRight } from "lucide-react";
import {
  adminMediaUnoptimized,
  uploadProductMediaFile,
} from "@/lib/products/admin-media-client";
import { useAdminShowcasingSections } from "@/hooks/use-admin-showcasing-sections";
import { useLanguage } from "@/contexts/language-context";
import type { FaqItem } from "@/lib/faq";

interface Category {
  id: string;
  name: string;
  parentId?: string | null;
  subcategories?: Category[];
}

interface ImagePreview {
  url: string;
  file?: File;
  type: 'image' | 'video';
}

export default function NewProductPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    description: "",
    price: "",
    categoryId: "",
    subcategoryIds: [] as string[],
    showcasingSections: [] as string[],
    stockQuantity: "0",
    hemaFree: false,
    hidden: false,
    purchaseAccess: "FOLLOW_CATEGORY" as
      | "FOLLOW_CATEGORY"
      | "OPEN"
      | "REQUIRE_CERTIFICATION",
    hasDiscount: false,
    discountPrice: "",
  });

  const showcasingSections = useAdminShowcasingSections();
  const [images, setImages] = useState<ImagePreview[]>([]);
  const [faqItems, setFaqItems] = useState<FaqItem[]>([]);
  const [infoTabs, setInfoTabs] = useState<ProductInfoTabsValue>(EMPTY_PRODUCT_INFO_TABS);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [availableSizes, setAvailableSizes] = useState<string[]>([]);
  const [sizePrices, setSizePrices] = useState<Record<string, string>>({});
  const [sizeImages, setSizeImages] = useState<Record<string, string[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  // Generate ID helper function
  const generateId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    // Fallback for older browsers
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  };

  useEffect(() => {
    // Generate a default product ID only on initial mount
    if (!formData.id) {
      setFormData(prev => ({ ...prev, id: generateId() }));
    }
    fetchCategories();
    fetchSizeAttributes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchCategories = async () => {
    try {
      // Fetch all categories (no pagination limit)
      const res = await fetch("/api/categories?limit=1000");
      if (res.ok) {
        const data = await res.json();
        // API returns { categories: [], pagination: {} }
        // The API already returns all categories (both main and subcategories) in a flat list
        // We just need to use them directly
        const allCategories = data.categories || data || [];
        setCategories(allCategories);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      setCategories([]); // Set empty array on error
    }
  };

  const fetchSizeAttributes = async () => {
    try {
      const res = await fetch("/api/attributes");
      if (res.ok) {
        const data = await res.json();
        const attributes = data.attributes || [];
        // Find the "size" attribute
        const sizeAttribute = attributes.find(
          (attr: any) => attr.category.toLowerCase() === "size"
        );
        if (sizeAttribute && Array.isArray(sizeAttribute.values)) {
          // Remove duplicates and set the sizes
          const uniqueSizes = Array.from(new Set(sizeAttribute.values)) as string[];
          setAvailableSizes(uniqueSizes);
        } else {
          // Fallback to empty array if no size attribute found
          setAvailableSizes([]);
        }
      }
    } catch (error) {
      console.error("Failed to fetch size attributes:", error);
      setAvailableSizes([]);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
        const url = URL.createObjectURL(file);
        const type = file.type.startsWith("video/") ? 'video' : 'image';
        setImages((prev) => [...prev, { url, file, type }]);
      }
    });
  };

  const handleImageRemove = (index: number) => {
    setImages((prev) => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].url);
      updated.splice(index, 1);
      return updated;
    });
  };

  const handleImageMove = (index: number, direction: -1 | 1) => {
    setImages((prev) => {
      const next = index + direction;
      if (next < 0 || next >= prev.length) return prev;
      const updated = [...prev];
      const [item] = updated.splice(index, 1);
      updated.splice(next, 0, item);
      return updated;
    });
  };

  const handleSizePriceChange = (size: string, price: string) => {
    setSizePrices((prev) => ({ ...prev, [size]: price }));
  };

  const handleSizeImageUpload = async (size: string, files: FileList | null) => {
    if (!files || files.length === 0) return;

    const productId = formData.id.trim();
    if (!productId) {
      setError(t("admin.products.productIdRequiredUpload"));
      return;
    }

    try {
      const uploaded: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;
        uploaded.push(
          await uploadProductMediaFile(productId, file, `size-${size}-${i}`)
        );
      }
      if (uploaded.length === 0) return;
      setSizeImages((prev) => ({
        ...prev,
        [size]: [...(prev[size] || []), ...uploaded],
      }));
    } catch (error: any) {
      console.error("Failed to upload size images:", error);
      setError(error?.message || t("admin.products.failedUploadImages"));
    }
  };

  const handleSizeImageRemove = (size: string, imageIndex: number) => {
    setSizeImages((prev) => ({
      ...prev,
      [size]: (prev[size] || []).filter((_, idx) => idx !== imageIndex),
    }));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    files.forEach((file) => {
      if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
        const url = URL.createObjectURL(file);
        const type = file.type.startsWith("video/") ? 'video' : 'image';
        setImages((prev) => [...prev, { url, file, type }]);
      }
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleSubmit = async (e: React.FormEvent, action: "add" | "save" | "schedule") => {
    e.preventDefault();
    setError("");

    // Validate that selected sizes have prices and images
    if (selectedSizes.length === 0) {
      setError(t("admin.products.selectAtLeastOneSize"));
      return;
    }

    for (const size of selectedSizes) {
      if (!sizePrices[size] || parseFloat(sizePrices[size]) <= 0) {
        setError(t("admin.products.validPriceForSize", { size }));
        return;
      }
      if (!sizeImages[size] || sizeImages[size].length === 0) {
        setError(t("admin.products.imageRequiredForSize", { size }));
        return;
      }
    }

    setIsLoading(true);

    try {
      const productId = formData.id.trim();

      // Ensure ID is present (should always be the case due to useEffect)
      if (!productId) {
        setError(t("admin.products.productIdRequiredGenerate"));
        setIsLoading(false);
        return;
      }

      // Upload gallery files via multipart first (avoids Nginx 413 on huge JSON)
      const imageUrls: string[] = [];
      for (let i = 0; i < images.length; i++) {
        const img = images[i];
        if (img.file) {
          imageUrls.push(
            await uploadProductMediaFile(productId, img.file, `gallery-${i}`)
          );
        } else if (img.url && !img.url.startsWith("blob:")) {
          imageUrls.push(img.url);
        }
      }

      // Convert selected sizes to new attributes format with prices and images
      const attributes =
        selectedSizes.length > 0
          ? {
              size: selectedSizes.map((size) => ({
                value: size,
                price: parseFloat(sizePrices[size]),
                images: sizeImages[size] || [],
              })),
            }
          : null;

      // Use the first size's price as the base price (for compatibility)
      const basePrice =
        selectedSizes.length > 0 ? parseFloat(sizePrices[selectedSizes[0]]) : 0;

      // Calculate discount price if discount is enabled
      const salePrice =
        formData.hasDiscount && formData.discountPrice
          ? parseFloat(formData.discountPrice)
          : null;

      const productData = {
        id: productId, // Always include ID
        name: formData.name,
        description: formData.description || null,
        price: basePrice,
        salePrice: salePrice,
        image: imageUrls[0] || null,
        images: imageUrls.slice(1),
        categoryId: formData.categoryId || null,
        subcategoryIds: formData.subcategoryIds || [],
        featured: false,
        hidden: formData.hidden,
        stockQuantity: parseInt(formData.stockQuantity, 10) || 0,
        hemaFree: formData.hemaFree,
        purchaseAccess: formData.purchaseAccess,
        attributes,
        faq: faqItems,
        ...infoTabs,
        showcasingSections: formData.showcasingSections || [],
      };

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData),
      });

      if (res.ok) {
        if (action === "schedule") {
          // Handle schedule action (save as draft or schedule for later)
          router.push("/admin/products");
        } else {
          router.push("/admin/products");
        }
      } else {
        const data = await res.json();
        const errorMessage = data.details 
          ? `${data.error || t("admin.products.failedCreateProduct")}: ${data.details}`
          : (data.error || t("admin.products.failedCreateProduct"));
        console.error("Product creation error:", data);
        setError(errorMessage);
      }
    } catch (error) {
      console.error("Failed to process images:", error);
      setError(t("admin.products.imagesProcessingError"));
    } finally {
      setIsLoading(false);
    }
  };

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  const goBackToProducts = () => router.push("/admin/products");

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.products.addProduct")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.products.breadcrumbEcommerce")} · {t("admin.products.breadcrumbAdd")}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={goBackToProducts}>
          <ChevronLeft className="mr-1.5 h-4 w-4" />
          {t("common.back")}
        </Button>
      </div>

      {error && (
        <div className="mb-6 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
          {error}
        </div>
      )}

      <form onSubmit={(e) => handleSubmit(e, "add")} className="space-y-6">
        {/* Basic Information Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.basicInformation")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Product ID */}
              <div>
                <label
                  htmlFor="id"
                  className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                >
                  {t("admin.products.productId")}
                </label>
                <Input
                  id="id"
                  placeholder={t("admin.products.productIdAutoPlaceholder")}
                  value={formData.id}
                  onChange={(e) =>
                    setFormData({ ...formData, id: e.target.value })
                  }
                  className="w-full font-mono text-sm"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.products.productIdAutoHint")}
                </p>
              </div>

              {/* Product Name */}
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                >
                  {t("admin.products.productName")} <span className="text-red-500">*</span>
                </label>
                <Input
                  id="name"
                  placeholder={t("admin.products.productNamePlaceholder")}
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                  className="w-full"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("common.description")} <span className="text-red-500">*</span>
              </label>
              <RichTextEditor
                content={formData.description}
                onChange={(html) => setFormData({ ...formData, description: html })}
                placeholder={t("admin.products.descriptionPlaceholder")}
              />
              <p className="mt-2 text-xs text-brand-champagne dark:text-white/45">
                {t("admin.products.descriptionHint")}
              </p>
            </div>

            <ProductInfoTabsEditor value={infoTabs} onChange={setInfoTabs} />

            <BlogFaqEditor items={faqItems} onChange={setFaqItems} />
          </CardContent>
        </Card>

        {/* Category & Organization Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.categoryOrganization")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Category */}
            <div>
              <label
                htmlFor="categoryId"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("products.category")} <span className="text-red-500">*</span>
              </label>
              <select
                id="categoryId"
                className="flex h-10 w-full rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                value={formData.categoryId}
                onChange={(e) =>
                  setFormData({ ...formData, categoryId: e.target.value, subcategoryIds: [] })
                }
                required
              >
                <option value="">{t("admin.products.chooseCategory")}</option>
                {categories.filter((cat) => !cat.parentId).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subcategories */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                {t("admin.products.subcategoriesOptional")}
              </label>
              <p className="text-xs text-brand-champagne dark:text-white/45 mb-3">
                {t("admin.products.selectSubcategoriesHint")}
              </p>
              <div className="max-h-48 overflow-y-auto border border-brand-champagne/25 dark:border-white/10 rounded-lg p-3 bg-white dark:bg-[#211f1c]">
                {categories.length === 0 ? (
                  <p className="text-sm text-brand-champagne dark:text-white/45">{t("admin.products.noCategoriesAvailable")}</p>
                ) : (
                  (() => {
                    // Filter to only show actual subcategories (categories with parentId)
                    const subcategories = categories.filter((cat) => cat.parentId);
                    return subcategories.length === 0 ? (
                      <p className="text-sm text-brand-champagne dark:text-white/45">{t("admin.products.noSubcategoriesAvailable")}</p>
                    ) : (
                      subcategories.map((category) => (
                        <label
                          key={category.id}
                          className="flex items-center gap-2 py-2 px-2 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={formData.subcategoryIds.includes(category.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setFormData({
                                  ...formData,
                                  subcategoryIds: [...formData.subcategoryIds, category.id],
                                });
                              } else {
                                setFormData({
                                  ...formData,
                                  subcategoryIds: formData.subcategoryIds.filter((id) => id !== category.id),
                                });
                              }
                            }}
                            className="h-4 w-4 accent-pink-900"
                          />
                          <span className="text-sm text-[#211f1c] dark:text-white">{category.name}</span>
                        </label>
                      ))
                    );
                  })()
                )}
              </div>
              {formData.subcategoryIds.length > 0 && (
                <p className="mt-2 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.products.subcategoriesSelected", { count: String(formData.subcategoryIds.length) })}
                </p>
              )}
            </div>

            {/* {t("admin.products.showcasingSections")} */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                {t("admin.products.showcasingSections")}
              </label>
              <p className="text-xs text-brand-champagne dark:text-white/45 mb-3">
                {t("admin.products.showcasingSectionsHint")}
              </p>
              <div className="max-h-48 overflow-y-auto border border-brand-champagne/25 dark:border-white/10 rounded-lg p-3 bg-white dark:bg-[#211f1c]">
                {showcasingSections.map((section) => (
                  <label
                    key={section.value}
                    className="flex items-center gap-2 py-2 px-2 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={formData.showcasingSections.includes(section.value)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFormData({
                            ...formData,
                            showcasingSections: [...formData.showcasingSections, section.value],
                          });
                        } else {
                          setFormData({
                            ...formData,
                            showcasingSections: formData.showcasingSections.filter((id) => id !== section.value),
                          });
                        }
                      }}
                      className="h-4 w-4 accent-pink-900"
                    />
                    <span className="text-sm text-[#211f1c] dark:text-white">{section.label}</span>
                  </label>
                ))}
              </div>
              {formData.showcasingSections.length > 0 && (
                <p className="mt-2 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.products.sectionsSelected", { count: String(formData.showcasingSections.length) })}
                </p>
              )}
            </div>

            {/* {t("admin.products.productTags")} - Independent checkboxes */}
            <div>
              <label className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
                {t("admin.products.productTags")}
              </label>
              <p className="text-xs text-brand-champagne dark:text-white/45 mb-3">
                {t("admin.products.productTagsHint")}
              </p>
              <div className="space-y-2">
                <div>
                  <label htmlFor="new-stockQuantity" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-1">
                    {t("admin.products.stockQuantity")}
                  </label>
                  <input
                    type="number"
                    id="new-stockQuantity"
                    min={0}
                    value={formData.stockQuantity}
                    onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    className="h-10 w-32 rounded-md border border-brand-champagne/25 px-3 dark:border-white/10 dark:bg-white/5"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="new-hemaFree"
                    checked={formData.hemaFree}
                    onChange={(e) => setFormData({ ...formData, hemaFree: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <label htmlFor="new-hemaFree" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {t("admin.products.hemaFree")}
                  </label>
                </div>
                <div className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    id="new-hidden"
                    checked={formData.hidden}
                    onChange={(e) => setFormData({ ...formData, hidden: e.target.checked })}
                    className="mt-0.5 h-4 w-4"
                  />
                  <div>
                    <label htmlFor="new-hidden" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                      {t("admin.products.hiddenFromStore")}
                    </label>
                    <p className="text-xs text-brand-champagne dark:text-white/45">
                      {t("admin.products.hiddenFromStoreHintNew")}
                    </p>
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="new-purchaseAccess"
                    className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80"
                  >
                    {t("admin.products.purchaseAccess")}
                  </label>
                  <select
                    id="new-purchaseAccess"
                    value={formData.purchaseAccess}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        purchaseAccess: e.target.value as
                          | "FOLLOW_CATEGORY"
                          | "OPEN"
                          | "REQUIRE_CERTIFICATION",
                      })
                    }
                    className="h-10 w-full max-w-md rounded-md border border-brand-champagne/25 px-3 dark:border-white/10 dark:bg-white/5"
                  >
                    <option value="FOLLOW_CATEGORY">
                      {t("admin.products.purchaseAccessFollowCategory")}
                    </option>
                    <option value="OPEN">{t("admin.products.purchaseAccessOpen")}</option>
                    <option value="REQUIRE_CERTIFICATION">
                      {t("admin.products.purchaseAccessRequireCertification")}
                    </option>
                  </select>
                  <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                    {t("admin.products.purchaseAccessHint")}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Media & Variants Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Media Section */}
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.productMedia")}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-brand-champagne dark:text-white/50 mb-4">
                {t("admin.products.productMediaHint")}
              </p>
              <div className="grid grid-cols-3 gap-4 mb-4">
                {images.map((image, index) => (
                    <div
                      key={`${image.url}-${index}`}
                      className="relative aspect-square rounded-lg overflow-hidden border-2 border-brand-champagne/20 dark:border-white/10"
                    >
                      {image.type === 'video' ? (
                        <video
                          src={image.url}
                          className="w-full h-full object-cover"
                          muted
                          playsInline
                        />
                      ) : (
                        <Image
                          src={image.url}
                          alt={t("admin.products.productImageAlt", { n: String(index + 1) })}
                          fill
                          sizes="(max-width: 768px) 100vw, 33vw"
                          className="object-cover"
                          unoptimized={adminMediaUnoptimized(image.url)}
                        />
                      )}
                      <span className="absolute top-2 left-2 z-10 min-w-6 h-6 px-1.5 bg-black/70 text-white text-xs font-medium rounded-full flex items-center justify-center">
                        {index + 1}
                        {index === 0 ? t("admin.products.mainBadge") : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleImageRemove(index)}
                        className="absolute top-2 right-2 z-10 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                        aria-label={t("admin.products.removeImageAria", { n: String(index + 1) })}
                      >
                        <X className="h-4 w-4" />
                      </button>
                      {images.length > 1 && (
                        <div className="absolute bottom-2 left-2 right-2 z-10 flex justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => handleImageMove(index, -1)}
                            disabled={index === 0}
                            className="w-7 h-7 bg-black/60 text-white rounded-full flex items-center justify-center hover:bg-black/80 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                            aria-label={t("admin.products.moveImageEarlierAria", { n: String(index + 1) })}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleImageMove(index, 1)}
                            disabled={index === images.length - 1}
                            className="w-7 h-7 bg-black/60 text-white rounded-full flex items-center justify-center hover:bg-black/80 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                            aria-label={t("admin.products.moveImageLaterAria", { n: String(index + 1) })}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      {image.type === 'video' && (
                        <div className="absolute bottom-10 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
                          {t("admin.products.video")}
                        </div>
                      )}
                    </div>
                ))}
                {images.length < 12 && (
                    <div
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      className="relative aspect-square rounded-lg border-2 border-dashed border-brand-champagne/25 dark:border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 transition-colors bg-brand-sweet-bianca/30 dark:bg-white/10"
                    >
                      <input
                        type="file"
                        accept="image/*,video/*"
                        multiple
                        onChange={handleImageUpload}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      />
                      <Upload className="h-8 w-8 text-brand-champagne dark:text-white/40 mb-2" />
                      <p className="text-xs text-brand-champagne dark:text-white/45 text-center px-2">
                        {t("admin.products.dropImages")}
                      </p>
                    </div>
                )}
              </div>
              <p className="mt-4 text-xs text-brand-champagne dark:text-white/45">
                {t("admin.products.mediaGuidelines")}
              </p>
              {images.length > 0 && (
                <p className="mt-2 text-xs font-medium text-[#211f1c] dark:text-white/80">
                  {t("admin.products.mediaFilesUploaded", { count: String(images.length) })}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Sizes & Pricing Section */}
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.sizesPricing")}</CardTitle>
            </CardHeader>
            <CardContent>
              {availableSizes.length > 0 ? (
                <>
                  <div className="flex flex-wrap gap-2 mb-4">
                    {availableSizes.map((size) => {
                      const isSelected = selectedSizes.includes(size);
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedSizes(selectedSizes.filter((s) => s !== size));
                              // Remove price and images for this size
                              setSizePrices((prev) => {
                                const updated = { ...prev };
                                delete updated[size];
                                return updated;
                              });
                              setSizeImages((prev) => {
                                const updated = { ...prev };
                                delete updated[size];
                                return updated;
                              });
                            } else {
                              setSelectedSizes([...selectedSizes, size]);
                              // Initialize price and images for this size
                              setSizePrices((prev) => ({ ...prev, [size]: "" }));
                              setSizeImages((prev) => ({ ...prev, [size]: [] }));
                            }
                          }}
                          className={`px-4 py-2 rounded-lg text-sm font-medium border-2 transition-colors ${
 isSelected
 ? "border-pink-900 bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca hover:bg-brand-sweet-bianca/70"
 : "border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white/80 hover:border-pink-900/40 dark:hover:border-brand-sweet-bianca/40"
 }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-4">
                    {selectedSizes.map((size) => (
                    <div
                      key={size}
                      className="border border-brand-champagne/20 dark:border-white/10 rounded-lg p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                          {size}
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSizes(selectedSizes.filter((s) => s !== size));
                            setSizePrices((prev) => {
                              const updated = { ...prev };
                              delete updated[size];
                              return updated;
                            });
                            setSizeImages((prev) => {
                              const updated = { ...prev };
                              delete updated[size];
                              return updated;
                            });
                          }}
                          className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 text-xs"
                        >
                          {t("admin.products.remove")}
                        </button>
                      </div>
                      
                      {/* Price Input */}
                      <div>
                        <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-1">
                          {t("products.price")} <span className="text-red-500">*</span>
                        </label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={sizePrices[size] || ""}
                          onChange={(e) => handleSizePriceChange(size, e.target.value)}
                          placeholder="0.00"
                          required
                          className="w-full text-sm"
                        />
                      </div>
                      
                      {/* Images for this size */}
                      <div>
                        <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-2">
                          {t("admin.products.imagesAtLeastOne")}
                        </label>
                        <div className="grid grid-cols-3 gap-2 mb-2">
                          {sizeImages[size] && sizeImages[size].length > 0 ? (
                            sizeImages[size].map((imgUrl, imgIdx) => (
                              <div
                                key={imgIdx}
                                className="relative aspect-square rounded-lg overflow-hidden border-2 border-brand-champagne/20 dark:border-white/10"
                              >
                                <Image
                                  src={imgUrl}
                                  alt={`${size} image ${imgIdx + 1}`}
                                  fill
                                  sizes="(max-width: 768px) 33vw, 10vw"
                                  className="object-cover"
                                  unoptimized={adminMediaUnoptimized(imgUrl)}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSizeImageRemove(size, imgIdx)}
                                  className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors text-xs"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            ))
                          ) : null}
                          {(!sizeImages[size] || sizeImages[size].length < 10) && (
                            <label className="relative aspect-square rounded-lg border-2 border-dashed border-brand-champagne/25 dark:border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 transition-colors bg-brand-sweet-bianca/30 dark:bg-white/10">
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={(e) => handleSizeImageUpload(size, e.target.files)}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                              />
                              <Upload className="h-5 w-5 text-brand-champagne dark:text-white/40 mb-1" />
                              <span className="text-xs text-brand-champagne dark:text-white/45 text-center px-1">
                                {t("admin.products.addImage")}
                              </span>
                            </label>
                          )}
                        </div>
                        {sizeImages[size] && sizeImages[size].length > 0 && (
                          <p className="text-xs text-brand-champagne dark:text-white/45">
                            {t("admin.products.imagesUploaded", { count: String(sizeImages[size].length) })}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-brand-champagne dark:text-white/45">
                  {t("admin.products.noSizeAttributes")}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Pricing & Discount Section */}
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
            <CardHeader>
              <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.pricingDiscount")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Discount Checkbox */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="hasDiscount"
                  checked={formData.hasDiscount}
                  onChange={(e) => setFormData({ ...formData, hasDiscount: e.target.checked, discountPrice: e.target.checked ? formData.discountPrice : "" })}
                  className="h-4 w-4"
                />
                <label htmlFor="hasDiscount" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                  {t("admin.products.hasDiscount")}
                </label>
              </div>

              {/* Discount Price Field - Only show when discount is enabled */}
              {formData.hasDiscount && (
                <div>
                  <label htmlFor="discountPrice" className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
                    {t("admin.products.discountPrice")} <span className="text-red-500">*</span>
                  </label>
                  <Input
                    id="discountPrice"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.discountPrice}
                    onChange={(e) => setFormData({ ...formData, discountPrice: e.target.value })}
                    placeholder="0.00"
                    required={formData.hasDiscount}
                    className="w-full"
                  />
                  <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                    {t("admin.products.discountPriceHint")}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sticky action bar — always visible while scrolling */}
        <div className="sticky bottom-0 z-30 -mx-4 mt-2 border-t border-brand-champagne/20 bg-[#f7f5f2]/95 px-4 py-3 backdrop-blur-md dark:border-white/10 dark:bg-[#171614]/95 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="mx-auto flex max-w-[1600px] flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={goBackToProducts}
              disabled={isLoading}
              className="sm:min-w-[8rem]"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              onClick={(e) => handleSubmit(e, "save")}
              disabled={isLoading}
              variant="outline"
              className="sm:min-w-[8rem]"
            >
              {t("admin.products.saveAsDraft")}
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              className="bg-pink-900 text-white hover:bg-brand-black dark:bg-pink-900 dark:text-white dark:hover:bg-brand-sweet-bianca dark:hover:text-brand-black sm:min-w-[10rem]"
            >
              {isLoading ? t("common.creating") : t("admin.products.addProduct")}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

