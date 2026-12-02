"use client";

import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Upload, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";

interface ImagePreview {
  url: string;
  file?: File;
}

interface Category {
  id: string;
  name: string;
  parentId?: string | null;
}

export default function EditCategoryPage() {
  const { t } = useLanguage();
  const params = useParams();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    description: "",
    icon: "",
    parentId: "",
  });
  const [image, setImage] = useState<ImagePreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState("");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [parentCategories, setParentCategories] = useState<Category[]>([]);

  useEffect(() => {
    fetchCategory();
    fetchParentCategories();
  }, [params.id]);

  const fetchParentCategories = async () => {
    try {
      const res = await fetch("/api/categories?limit=10000");
      if (res.ok) {
        const data = await res.json();
        const categoriesList = data.categories || data || [];
        // Filter to only show main categories (no parentId) as potential parents
        // Also exclude the current category to prevent self-reference
        const mainCategories = categoriesList.filter(
          (cat: any) => !cat.parentId && cat.id !== params.id
        );
        setParentCategories(mainCategories);
      }
    } catch (error) {
      console.error("Failed to fetch parent categories:", error);
    }
  };

  const fetchCategory = async () => {
    try {
      setIsFetching(true);
      const res = await fetch(`/api/categories/${params.id}`);
      if (res.ok) {
        const category = await res.json();
        setFormData({
          name: category.name || "",
          slug: category.slug || "",
          description: category.description || "",
          icon: category.icon || "",
          parentId: category.parentId || "",
        });

        // Load existing image
        if (category.image) {
          setImage({ url: category.image });
        }
      } else {
        setError(t("admin.categories.loadFailed"));
      }
    } catch (error) {
      console.error("Failed to fetch category:", error);
      setError(t("admin.categories.loadFailed"));
    } finally {
      setIsFetching(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setImage({ url, file });
    }
  };

  const handleImageRemove = () => {
    if (image) {
      URL.revokeObjectURL(image.url);
      setImage(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setImage({ url, file });
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    // Only auto-generate slug if it hasn't been manually edited
    const newSlug = slugManuallyEdited ? formData.slug : generateSlug(name);
    setFormData({
      ...formData,
      name,
      slug: newSlug,
    });
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSlugManuallyEdited(true);
    setFormData({
      ...formData,
      slug: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim()) {
      setError(t("admin.categories.nameRequired"));
      return;
    }

    setIsLoading(true);

    try {
      // Convert image file to base64 for storage if it's a new file
      // If it's already a URL (existing image), use it directly
      let imageUrl = image?.url;

      if (image?.file) {
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64String = reader.result as string;
          await updateCategory(base64String);
        };
        reader.onerror = () => {
          setError(t("admin.categories.imageReadFailed"));
          setIsLoading(false);
        };
        reader.readAsDataURL(image.file);
      } else {
        // If it's already a URL (not a file), use it directly
        await updateCategory(imageUrl || null);
      }
    } catch (error) {
      console.error("Failed to update category:", error);
      setError(t("admin.categories.updateFailedRetry"));
      setIsLoading(false);
    }
  };

  const updateCategory = async (imageUrl: string | null) => {
    try {
      // Ensure slug is always normalized (lowercase)
      const finalSlug = (formData.slug || generateSlug(formData.name)).toLowerCase().trim();

      const res = await fetch(`/api/categories/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          slug: finalSlug,
          description: formData.description || null,
          image: imageUrl,
          icon: formData.icon || null,
          parentId: formData.parentId || null,
        }),
      });

      if (res.ok) {
        router.push("/admin/categories");
      } else {
        const data = await res.json();
        setError(data.error || t("admin.categories.updateFailed"));
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Failed to update category:", error);
      setError(t("admin.categories.updateFailedRetry"));
      setIsLoading(false);
    }
  };

  if (isFetching) {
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
            {t("admin.categories.editCategory")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("sidebar.dashboard")} · {t("admin.categories.breadcrumbCategory")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/admin/categories")}
          disabled={isLoading}
        >
          {t("common.cancel")}
        </Button>
      </div>

      {/* Form Card */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div className="p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
                {error}
              </div>
            )}

            {/* Category name field */}
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("admin.categories.nameLabel")} <span className="text-red-500">*</span>
              </label>
              <input
                id="name"
                type="text"
                value={formData.name}
                onChange={handleNameChange}
                required
                placeholder={t("admin.categories.namePlaceholder")}
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne/70 dark:placeholder:text-white/35"
              />
            </div>

            {/* Slug field */}
            <div>
              <label
                htmlFor="slug"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("admin.categories.slug")}
              </label>
              <input
                id="slug"
                type="text"
                value={formData.slug || generateSlug(formData.name)}
                onChange={handleSlugChange}
                placeholder={t("admin.categories.slugPlaceholder")}
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne/70 dark:placeholder:text-white/35 font-mono text-sm"
              />
              <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                {t("admin.categories.slugHint")}
              </p>
            </div>

            {/* Description field */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("common.description")}
              </label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder={t("admin.categories.descriptionPlaceholder")}
                rows={4}
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne/70 dark:placeholder:text-white/35"
              />
            </div>

            {/* Icon field */}
            <div>
              <label
                htmlFor="icon"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("admin.categories.iconEmoji")}
              </label>
              <input
                id="icon"
                type="text"
                value={formData.icon}
                onChange={(e) =>
                  setFormData({ ...formData, icon: e.target.value })
                }
                placeholder="📦"
                maxLength={2}
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne/70 dark:placeholder:text-white/35 text-2xl"
              />
              <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                {t("admin.categories.iconHint")}
              </p>
            </div>

            {/* Parent Category field (for creating/editing subcategories) */}
            <div>
              <label
                htmlFor="parentId"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("admin.categories.parentCategoryOptional")}
              </label>
              <select
                id="parentId"
                value={formData.parentId}
                onChange={(e) =>
                  setFormData({ ...formData, parentId: e.target.value })
                }
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] text-[#211f1c] dark:text-white rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent"
              >
                <option value="">{t("admin.categories.noneMainCategory")}</option>
                {parentCategories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-brand-champagne dark:text-white/45">
                {t("admin.categories.parentHintEdit")}
              </p>
            </div>

            {/* Upload images field */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                {t("admin.categories.uploadImage")}
              </label>
              {image ? (
                <div className="relative w-full h-48 rounded-lg border-2 border-brand-champagne/25 dark:border-white/10 overflow-hidden bg-[#f7f5f2] dark:bg-white/[0.04]">
                  <Image
                    src={image.url}
                    alt={t("admin.categories.imageAlt")}
                    fill
                    className="object-cover"
                  />
                  <button
                    type="button"
                    onClick={handleImageRemove}
                    className="absolute top-2 right-2 w-8 h-8 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  className="relative w-full h-48 rounded-lg border-2 border-dashed border-brand-champagne/25 dark:border-white/10 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 dark:hover:border-brand-sweet-bianca transition-colors bg-[#f7f5f2] dark:bg-white/[0.04]"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  <Upload className="h-10 w-10 text-pink-900 dark:text-brand-sweet-bianca mb-3" />
                  <p className="text-sm text-brand-champagne-dark/80 dark:text-white/50 text-center px-4">
                    {t("admin.categories.dropImage")}{" "}
                    <span className="text-pink-900 dark:text-brand-sweet-bianca cursor-pointer">{t("admin.categories.clickToBrowse")}</span>
                  </p>
                </div>
              )}
            </div>

            {/* Save button */}
            <div className="flex justify-end pt-4 gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push("/admin/categories")}
                disabled={isLoading}
              >
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                className="bg-brand-black text-white hover:bg-pink-900 px-8"
              >
                {isLoading ? t("common.saving") : t("admin.categories.saveChanges")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
