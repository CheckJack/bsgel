"use client";

import { useState, useEffect, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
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
import { parseFaq, type FaqItem } from "@/lib/faq";
import { X, Upload, ChevronLeft, ChevronRight } from "lucide-react";
import {
  healAdminMediaUrls,
  uploadProductMediaFile,
} from "@/lib/products/admin-media-client";
import { useAdminShowcasingSections } from "@/hooks/use-admin-showcasing-sections";
import { useLanguage } from "@/contexts/language-context";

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

interface Attribute {
  id: string;
  category: string;
  values: string[];
}

interface AttributeValue {
  value: string;
  price?: number | null;
  images?: string[];
}

interface AttributeImagePreview {
  url: string;
  file?: File;
}

function EditProductPageContent() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [formData, setFormData] = useState({
    id: "",
    name: "",
    description: "",
    price: "",
    image: "",
    categoryId: "",
    subcategoryIds: [] as string[],
    featured: false,
    hidden: false,
    stockQuantity: "0",
    hemaFree: false,
    purchaseAccess: "FOLLOW_CATEGORY" as
      | "FOLLOW_CATEGORY"
      | "OPEN"
      | "REQUIRE_CERTIFICATION",
    showcasingSections: [] as string[],
    hasDiscount: false,
    discountPrice: "",
    costPrice: "",
  });

  const showcasingSections = useAdminShowcasingSections();
  const [images, setImages] = useState<ImagePreview[]>([]);
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [productAttributes, setProductAttributes] = useState<Record<string, AttributeValue[]>>({});
  const [faqItems, setFaqItems] = useState<FaqItem[]>([]);
  const [infoTabs, setInfoTabs] = useState<ProductInfoTabsValue>(EMPTY_PRODUCT_INFO_TABS);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCategories();
    fetchAttributes();
    fetchProduct();
  }, [params.id]);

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
        console.log("Fetched categories:", allCategories);
        console.log("Categories with parentId:", allCategories.filter((cat: Category) => cat.parentId));
        setCategories(allCategories);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      setCategories([]); // Set empty array on error
    }
  };

  const fetchAttributes = async () => {
    try {
      const res = await fetch("/api/attributes");
      if (res.ok) {
        const data = await res.json();
        const attributesArray = data.attributes || [];
        setAttributes(attributesArray);
      }
    } catch (error) {
      console.error("Failed to fetch attributes:", error);
      setAttributes([]);
    }
  };

  const fetchProduct = async () => {
    setIsFetching(true);
    setError("");
    try {
      const productId = typeof params.id === 'string' ? params.id : params.id?.[0];
      if (!productId) {
        setError(t("admin.products.productIdMissing"));
        setIsFetching(false);
        return;
      }

      const res = await fetch(`/api/products/${productId}`);
      const data = await res.json();
      
      if (!res.ok) {
        // Handle error response
        const errorMessage = data.error || t("admin.products.failedLoadProduct") + ` (${res.status})`;
        setError(errorMessage);
        console.error("Failed to fetch product:", errorMessage, data);
        setIsFetching(false);
        return;
      }

      const product = data;
      console.log("Fetched product data:", product);
      
      // Extract subcategory IDs from the product
      const subcategoryIds = (product as any).subcategories 
        ? (product as any).subcategories.map((sub: any) => sub.categoryId || sub.category?.id).filter(Boolean)
        : [];
      
      // Handle price conversion - Prisma Decimal can be a string or number
      let priceString = "";
      if (product.price !== undefined && product.price !== null) {
        if (typeof product.price === 'object' && product.price.toString) {
          // Prisma Decimal type
          priceString = product.price.toString();
        } else {
          priceString = String(product.price);
        }
      }
      
      // Handle salePrice (discount price) conversion
      let discountPriceString = "";
      // Check if salePrice exists and is not null/empty
      const salePriceValue = product.salePrice;
      const hasDiscount = salePriceValue !== undefined && salePriceValue !== null && salePriceValue !== "" && salePriceValue !== "null";
      if (hasDiscount) {
        if (typeof salePriceValue === 'object' && salePriceValue.toString) {
          discountPriceString = salePriceValue.toString();
        } else {
          discountPriceString = String(salePriceValue);
        }
      }
      console.log("Loading product - salePrice:", salePriceValue, "hasDiscount:", hasDiscount, "discountPriceString:", discountPriceString);
      
      setFormData({
        id: product.id || "",
        name: product.name || "",
        description: product.description || "",
        price: priceString,
        image: product.image || "",
        categoryId: product.categoryId || "",
        subcategoryIds: subcategoryIds,
        featured: product.featured || false,
        hidden: Boolean((product as any).hidden),
        stockQuantity: String((product as any).stockQuantity ?? ((product as any).outOfStock ? 0 : 999)),
        hemaFree: (product as any).hemaFree || false,
        purchaseAccess:
          (product as any).purchaseAccess === "OPEN" ||
          (product as any).purchaseAccess === "REQUIRE_CERTIFICATION"
            ? (product as any).purchaseAccess
            : "FOLLOW_CATEGORY",
        showcasingSections: (product as any).showcasingSections || [],
        hasDiscount: hasDiscount,
        discountPrice: discountPriceString,
        costPrice:
          (product as any).costPrice != null && (product as any).costPrice !== ""
            ? String((product as any).costPrice)
            : "",
      });
      setFaqItems(parseFaq(product.faq));
      setInfoTabs({
        howToUse: product.howToUse || "",
        ingredients: product.ingredients || "",
        specifications: product.specifications || "",
      });
      
      // Load existing images; prefer local /uploads over dead WordPress URLs
      const existingImages: ImagePreview[] = [];
      const isVideo = (url: string) =>
        /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url) || url.startsWith("data:video/");
      const rawUrls: string[] = [];
      if (product.image) rawUrls.push(product.image);
      if (product.images && Array.isArray(product.images)) {
        product.images.forEach((img: string) => {
          if (img) rawUrls.push(img);
        });
      }
      healAdminMediaUrls(rawUrls).forEach((url) => {
        existingImages.push({ url, type: isVideo(url) ? "video" : "image" });
      });
      setImages(existingImages);

      // Load existing attributes - handle both old format (string[]) and new format (AttributeValue[])
      if (product.attributes && typeof product.attributes === 'object') {
        const attrs = product.attributes as Record<string, any>;
        const convertedAttrs: Record<string, AttributeValue[]> = {};
        
        Object.entries(attrs).forEach(([category, values]) => {
          if (Array.isArray(values)) {
            // Check if it's old format (string[]) or new format (AttributeValue[])
            if (values.length > 0 && typeof values[0] === 'string') {
              // Old format: convert to new format
              convertedAttrs[category] = values.map((v: string) => ({
                value: v,
                price: null,
                images: [],
              }));
            } else {
              // New format: use as is
              convertedAttrs[category] = values.map((v: any) => ({
                value: v.value || v,
                price: v.price !== undefined ? v.price : null,
                images: v.images || [],
              }));
            }
          }
        });
        
        setProductAttributes(convertedAttrs);
      }
    } catch (error: any) {
      console.error("Failed to fetch product:", error);
      setError(error?.message || t("admin.products.failedLoadProductRetry"));
    } finally {
      setIsFetching(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    const productId =
      formData.id.trim() ||
      (typeof params.id === "string" ? params.id : params.id?.[0] || "");
    if (!productId) {
      setError(t("admin.products.productIdRequiredUpload"));
      return;
    }

    setError("");
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
          continue;
        }
        if (!file.size) {
          throw new Error(
            t("admin.products.emptyFileHint")
          );
        }
        const type = file.type.startsWith("video/") ? "video" : "image";
        const url = await uploadProductMediaFile(
          productId,
          file,
          `gallery-${Date.now()}-${i}`
        );
        setImages((prev) => [...prev, { url, type }]);
      }
    } catch (error: any) {
      console.error("Failed to upload product media:", error);
      setError(error?.message || t("admin.products.failedUploadImages"));
    }
  };

  const handleImageRemove = (index: number) => {
    setImages((prev) => {
      const updated = [...prev];
      const removed = updated[index];
      if (removed?.url?.startsWith("blob:")) {
        URL.revokeObjectURL(removed.url);
      }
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

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;

    const productId =
      formData.id.trim() ||
      (typeof params.id === "string" ? params.id : params.id?.[0] || "");
    if (!productId) {
      setError(t("admin.products.productIdRequiredUpload"));
      return;
    }

    setError("");
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
          continue;
        }
        if (!file.size) {
          throw new Error(
            t("admin.products.emptyFileHint")
          );
        }
        const type = file.type.startsWith("video/") ? "video" : "image";
        const url = await uploadProductMediaFile(
          productId,
          file,
          `gallery-${Date.now()}-${i}`
        );
        setImages((prev) => [...prev, { url, type }]);
      }
    } catch (error: any) {
      console.error("Failed to upload product media:", error);
      setError(error?.message || t("admin.products.failedUploadImages"));
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleAttributeToggle = (category: string, value: string) => {
    setProductAttributes((prev) => {
      const currentValues = prev[category] || [];
      const existingIndex = currentValues.findIndex((v) => v.value === value);
      
      let newValues: AttributeValue[];
      if (existingIndex >= 0) {
        // Remove attribute value
        newValues = currentValues.filter((v) => v.value !== value);
      } else {
        // Add attribute value with default structure
        newValues = [...currentValues, { value, price: null, images: [] }];
      }
      
      if (newValues.length === 0) {
        const { [category]: _, ...rest } = prev;
        return rest;
      }
      
      return { ...prev, [category]: newValues };
    });
  };

  const handleAttributePriceChange = (category: string, value: string, price: string) => {
    setProductAttributes((prev) => {
      const currentValues = prev[category] || [];
      const updatedValues = currentValues.map((attr) =>
        attr.value === value
          ? { ...attr, price: price === '' ? null : parseFloat(price) || null }
          : attr
      );
      return { ...prev, [category]: updatedValues };
    });
  };

  const handleAttributeImageUpload = async (
    category: string,
    value: string,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;

    const productId =
      formData.id.trim() ||
      (typeof params.id === "string" ? params.id : params.id?.[0] || "");
    if (!productId) {
      setError(t("admin.products.productIdRequiredUpload"));
      return;
    }

    try {
      const uploaded: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (!file.type.startsWith("image/")) continue;
        const url = await uploadProductMediaFile(
          productId,
          file,
          `attr-${category}-${i}`
        );
        uploaded.push(url);
      }
      if (uploaded.length === 0) return;

      setProductAttributes((prev) => {
        const currentValues = prev[category] || [];
        const updatedValues = currentValues.map((attr) =>
          attr.value === value
            ? { ...attr, images: [...(attr.images || []), ...uploaded] }
            : attr
        );
        return { ...prev, [category]: updatedValues };
      });
    } catch (error: any) {
      console.error("Failed to upload attribute images:", error);
      setError(error?.message || t("admin.products.failedUploadImages"));
    }
  };

  const handleAttributeImageRemove = (category: string, value: string, imageIndex: number) => {
    setProductAttributes((prev) => {
      const currentValues = prev[category] || [];
      const updatedValues = currentValues.map((attr) =>
        attr.value === value
          ? {
              ...attr,
              images: (attr.images || []).filter((_, idx) => idx !== imageIndex),
            }
          : attr
      );
      return { ...prev, [category]: updatedValues };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const currentProductId = typeof params.id === "string" ? params.id : params.id[0];
      const productId = formData.id.trim();

      // Ensure ID is present
      if (!productId) {
        setError(t("admin.products.productIdRequiredValid"));
        setIsLoading(false);
        return;
      }

      // Media should already be uploaded to /uploads on select.
      // Only send stable public URLs — never blob: previews.
      const resolvedUrls: string[] = [];
      for (const img of images) {
        if (img.file) {
          // Legacy leftover: upload any file still pending
          const url = await uploadProductMediaFile(
            currentProductId,
            img.file,
            `gallery-${resolvedUrls.length}`
          );
          resolvedUrls.push(url);
        } else if (img.url && !img.url.startsWith("blob:")) {
          resolvedUrls.push(img.url);
        } else if (img.url?.startsWith("blob:")) {
          throw new Error(
            t("admin.products.mediaStillUploading")
          );
        }
      }
      const imageUrls = healAdminMediaUrls(resolvedUrls);
      setImages(
        imageUrls.map((url) => ({
          url,
          type: /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url) ? "video" : "image",
        }))
      );

      // Calculate base price from first size attribute if available
      let basePrice = 0;
      if (productAttributes && Object.keys(productAttributes).length > 0) {
        const sizeAttr = productAttributes["size"] || productAttributes["Size"];
        if (
          sizeAttr &&
          sizeAttr.length > 0 &&
          sizeAttr[0].price !== null &&
          sizeAttr[0].price !== undefined
        ) {
          basePrice = sizeAttr[0].price;
        }
      }

      // Calculate discount price if discount is enabled
      const salePrice =
        formData.hasDiscount &&
        formData.discountPrice &&
        formData.discountPrice.trim() !== ""
          ? parseFloat(formData.discountPrice)
          : null;

      console.log(
        "Submitting product - hasDiscount:",
        formData.hasDiscount,
        "discountPrice:",
        formData.discountPrice,
        "salePrice:",
        salePrice
      );

      const res = await fetch(`/api/products/${currentProductId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: productId, // Always send the ID from the form
          name: formData.name,
          description: formData.description || null,
          price: basePrice,
          salePrice: salePrice,
          costPrice:
            formData.costPrice.trim() !== ""
              ? parseFloat(formData.costPrice)
              : null,
          image: imageUrls[0] || null,
          images: imageUrls.slice(1),
          categoryId: formData.categoryId || null,
          subcategoryIds: formData.subcategoryIds || [],
          featured: formData.featured,
          hidden: formData.hidden,
          stockQuantity: parseInt(formData.stockQuantity, 10) || 0,
          hemaFree: formData.hemaFree,
          purchaseAccess: formData.purchaseAccess,
          attributes:
            Object.keys(productAttributes).length > 0 ? productAttributes : null,
          faq: faqItems,
          ...infoTabs,
          showcasingSections: formData.showcasingSections || [],
        }),
      });

      if (res.ok) {
        const responseData = await res.json();
        console.log("Product updated successfully:", responseData);
        
        // If ID changed, we need to update the URL
        const currentIdForRedirect = typeof params.id === 'string' ? params.id : params.id?.[0];
        if (responseData.id && currentIdForRedirect && responseData.id !== currentIdForRedirect) {
          // ID changed - redirect to new ID
          router.push(`/admin/products/${responseData.id}`);
          return;
        }
        
        // Reload the product to show updated discount
        await fetchProduct();
        
        // Show success message
        alert(t("admin.products.updateSuccess"));
        
        // Preserve query parameters (filters, pagination, etc.) when redirecting back
        const queryParams = new URLSearchParams();
        const search = searchParams.get("search");
        const category = searchParams.get("category");
        const page = searchParams.get("page");
        const entries = searchParams.get("entries");
        
        if (search) queryParams.set("search", search);
        if (category) queryParams.set("category", category);
        if (page) queryParams.set("page", page);
        if (entries) queryParams.set("entries", entries);
        
        const queryString = queryParams.toString();
        // Don't redirect immediately - let user see the updated form
        // router.push(queryString ? `/admin/products?${queryString}` : "/admin/products");
      } else {
        // Try to parse JSON, but handle cases where response might not be JSON
        let errorMessage = t("admin.products.failedUpdateProduct");
        if (res.status === 413) {
          errorMessage =
            t("admin.products.uploadTooLarge");
        } else {
          try {
            const data = await res.json();
            console.error("API Error:", data);
            errorMessage = data.details || data.error || errorMessage;
          } catch (parseError) {
            // If JSON parsing fails, try to get text response
            try {
              const text = await res.text();
              console.error("API Error (text):", text);
              errorMessage = text || errorMessage;
            } catch (textError) {
              console.error("Failed to parse error response:", textError);
              errorMessage = `Server error (${res.status}): ${res.statusText}`;
            }
          }
        }
        setError(errorMessage);
      }
    } catch (error: any) {
      console.error("Error updating product:", error);
      // Check if it's an image processing error or API error
      if (error?.message?.includes("image") || error?.message?.includes("FileReader")) {
        setError(t("admin.products.imagesProcessingError"));
      } else {
        setError(error?.message || t("admin.products.updateProcessingError"));
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (!session || session.user.role !== "ADMIN") {
    return null;
  }

  if (isFetching) {
    return <div className="container mx-auto px-4 py-8 text-center text-[#211f1c] dark:text-white">{t("common.loading")}</div>;
  }

  const productsListHref = (() => {
    const queryParams = new URLSearchParams();
    const search = searchParams.get("search");
    const category = searchParams.get("category");
    const page = searchParams.get("page");
    const entries = searchParams.get("entries");
    if (search) queryParams.set("search", search);
    if (category) queryParams.set("category", category);
    if (page) queryParams.set("page", page);
    if (entries) queryParams.set("entries", entries);
    const qs = queryParams.toString();
    return qs ? `/admin/products?${qs}` : "/admin/products";
  })();

  const goBackToProducts = () => router.push(productsListHref);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.products.editProduct")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.products.breadcrumbEcommerce")} · {t("admin.products.breadcrumbEdit")}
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

      <form onSubmit={handleSubmit} className="space-y-6">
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
                  placeholder={t("admin.products.productIdPlaceholder")}
                  value={formData.id}
                  onChange={(e) =>
                    setFormData({ ...formData, id: e.target.value })
                  }
                  className="w-full font-mono text-sm"
                />
                <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.products.productIdEditHint")}
                </p>
              </div>

              {/* Product Name */}
              <div>
                <label htmlFor="name" className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
                  {t("admin.products.productName")} <span className="text-red-500">*</span>
                </label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="w-full"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
                {t("common.description")}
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
              <label htmlFor="categoryId" className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
                {t("products.category")}
              </label>
              <select
                id="categoryId"
                className="flex h-10 w-full rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                value={formData.categoryId}
                onChange={(e) => setFormData({ ...formData, categoryId: e.target.value, subcategoryIds: [] })}
              >
                <option value="">{t("products.noCategory")}</option>
                {categories.filter((cat) => !cat.parentId).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subcategories */}
            <div>
              <label className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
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
              <label className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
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
          </CardContent>
        </Card>

        {/* Product Settings Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.productSettings")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Featured */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="featured"
                checked={formData.featured}
                onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                className="h-4 w-4"
              />
              <label htmlFor="featured" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                {t("admin.products.featuredProduct")}
              </label>
            </div>

            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="hidden"
                checked={formData.hidden}
                onChange={(e) => setFormData({ ...formData, hidden: e.target.checked })}
                className="mt-0.5 h-4 w-4"
              />
              <div>
                <label htmlFor="hidden" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                  {t("admin.products.hiddenFromStore")}
                </label>
                <p className="text-xs text-brand-champagne dark:text-white/45">
                  {t("admin.products.hiddenFromStoreHintEdit")}
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="purchaseAccess"
                className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80"
              >
                {t("admin.products.purchaseAccess")}
              </label>
              <select
                id="purchaseAccess"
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
                  <label htmlFor="stockQuantity" className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-1">
                    {t("admin.products.stockQuantity")}
                  </label>
                  <input
                    type="number"
                    id="stockQuantity"
                    min={0}
                    value={formData.stockQuantity}
                    onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    className="h-10 w-32 rounded-md border border-brand-champagne/25 px-3 dark:border-white/10 dark:bg-white/5"
                  />
                  <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">{t("admin.products.stockEditableHint")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="hemaFree"
                    checked={formData.hemaFree}
                    onChange={(e) => setFormData({ ...formData, hemaFree: e.target.checked })}
                    className="h-4 w-4"
                  />
                  <label htmlFor="hemaFree" className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {t("admin.products.hemaFree")}
                  </label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pricing & Discount Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.pricingDiscount")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <label htmlFor="costPrice" className="block text-sm font-medium mb-2 text-[#211f1c] dark:text-white/80">
                {t("admin.financials.costPrice")}
              </label>
              <Input
                id="costPrice"
                type="number"
                step="0.01"
                min="0"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                placeholder="0.00"
                className="w-full"
              />
              <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                {t("admin.financials.costPriceHint")}
              </p>
            </div>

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

        {/* Attributes Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.productAttributes")}</CardTitle>
          </CardHeader>
          <CardContent>
            {attributes.length > 0 ? (
                  <div className="space-y-6">
                    {attributes.map((attribute) => {
                      const selectedValues = productAttributes[attribute.category] || [];
                      return (
                        <div key={attribute.id} className="border border-brand-champagne/20 dark:border-white/10 rounded-lg p-4">
                          <h4 className="text-sm font-semibold text-[#211f1c] dark:text-white mb-3 capitalize">
                            {attribute.category}
                          </h4>
                          <div className="flex flex-wrap gap-2 mb-4">
                            {attribute.values.map((value) => {
                              const isSelected = selectedValues.some((attr) => attr.value === value);
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  onClick={() => handleAttributeToggle(attribute.category, value)}
                                  className={`px-4 py-2 rounded-lg text-sm font-medium border-2 transition-colors ${
 isSelected
 ? "border-pink-900 bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca hover:bg-brand-sweet-bianca/70"
 : "border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white/80 hover:border-pink-900/40 dark:hover:border-brand-sweet-bianca/40"
 }`}
                                >
                                  {value}
                                </button>
                              );
                            })}
                          </div>
                          
                          {/* Selected Attributes with Price and Images */}
                          {selectedValues.length > 0 && (
                            <div className="mt-4 space-y-4 border-t border-brand-champagne/15 dark:border-white/10 pt-4">
                              {selectedValues.map((attrValue, idx) => (
                                <div
                                  key={idx}
                                  className="bg-[#f7f5f2]/80 dark:bg-white/[0.03]/50 rounded-lg p-4 space-y-3"
                                >
                                  <div className="flex items-center justify-between">
                                    <h5 className="text-sm font-medium text-[#211f1c] dark:text-white">
                                      {attrValue.value}
                                    </h5>
                                    <button
                                      type="button"
                                      onClick={() => handleAttributeToggle(attribute.category, attrValue.value)}
                                      className="text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 text-xs"
                                    >
                                      {t("admin.products.remove")}
                                    </button>
                                  </div>
                                  
                                  {/* Price Input */}
                                  <div>
                                    <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-1">
                                      {t("products.price")} {attribute.category.toLowerCase() === 'size' ? <span className="text-red-500">*</span> : t("admin.products.priceOptional")}
                                    </label>
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={attrValue.price !== null && attrValue.price !== undefined ? attrValue.price : ''}
                                      onChange={(e) =>
                                        handleAttributePriceChange(attribute.category, attrValue.value, e.target.value)
                                      }
                                      placeholder="0.00"
                                      required={attribute.category.toLowerCase() === 'size'}
                                      className="w-full text-sm"
                                    />
                                  </div>
                                  
                                  {/* Images for this attribute value */}
                                  <div>
                                    <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-2">
                                      {t("admin.products.imagesAtLeastOneForSizes")}
                                    </label>
                                    <div className="grid grid-cols-3 gap-2 mb-2">
                                      {attrValue.images && attrValue.images.length > 0 ? (
                                        attrValue.images.map((imgUrl, imgIdx) => (
                                          <div
                                            key={imgIdx}
                                            className="relative aspect-square rounded-lg overflow-hidden border-2 border-brand-champagne/20 dark:border-white/10"
                                          >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                              src={imgUrl}
                                              alt={`${attrValue.value} image ${imgIdx + 1}`}
                                              className="absolute inset-0 h-full w-full object-cover"
                                            />
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleAttributeImageRemove(attribute.category, attrValue.value, imgIdx)
                                              }
                                              className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors text-xs"
                                            >
                                              <X className="h-3 w-3" />
                                            </button>
                                          </div>
                                        ))
                                      ) : null}
                                      {(!attrValue.images || attrValue.images.length < 10) && (
                                        <label className="relative aspect-square rounded-lg border-2 border-dashed border-brand-champagne/25 dark:border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 transition-colors bg-brand-sweet-bianca/30 dark:bg-white/10">
                                          <input
                                            type="file"
                                            accept="image/*"
                                            multiple
                                            onChange={(e) =>
                                              handleAttributeImageUpload(attribute.category, attrValue.value, e.target.files)
                                            }
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                          />
                                          <Upload className="h-5 w-5 text-brand-champagne dark:text-white/40 mb-1" />
                                          <span className="text-xs text-brand-champagne dark:text-white/45 text-center px-1">
                                            {t("admin.products.addImage")}
                                          </span>
                                        </label>
                                      )}
                                    </div>
                                    {attrValue.images && attrValue.images.length > 0 && (
                                      <p className="text-xs text-brand-champagne dark:text-white/45">
                                        {t("admin.products.imagesUploaded", { count: String(attrValue.images.length) })}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
            ) : (
              <p className="text-sm text-brand-champagne dark:text-white/45">
                {t("admin.products.noAttributesAvailable")}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Media Section */}
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.products.productMedia")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-brand-champagne dark:text-white/50 mb-4">
              {t("admin.products.productMediaHintEdit")}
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
                          // Native img avoids Next optimizer breaking dead/remote admin previews
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={image.url}
                            alt={t("admin.products.productImageAlt", { n: String(index + 1) })}
                            className="absolute inset-0 h-full w-full object-cover"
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
              {t("admin.products.mediaGuidelinesEdit")}
            </p>
            {images.length > 0 && (
              <p className="mt-2 text-xs font-medium text-[#211f1c] dark:text-white/80">
                {t("admin.products.mediaFilesUploaded", { count: String(images.length) })}
              </p>
            )}
          </CardContent>
        </Card>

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
              type="submit"
              disabled={isLoading}
              className="bg-pink-900 text-white hover:bg-brand-black dark:bg-pink-900 dark:text-white dark:hover:bg-brand-sweet-bianca dark:hover:text-brand-black sm:min-w-[10rem]"
            >
              {isLoading ? t("common.updating") : t("admin.products.updateProduct")}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

function EditProductLoadingFallback() {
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

export default function EditProductPage() {
  return (
    <Suspense fallback={<EditProductLoadingFallback />}>
      <EditProductPageContent />
    </Suspense>
  );
}

