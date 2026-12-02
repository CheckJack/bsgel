"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useLanguage } from "@/contexts/language-context";

interface Category {
  id: string;
  name: string;
  slug: string;
}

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
}

export default function EditCertificationPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [categories, setCategories] = useState<Category[]>([]);
  const [certification, setCertification] = useState<Certification | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    isActive: true,
    categoryIds: [] as string[],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (id) {
      fetchCertification();
      fetchCategories();
    }
  }, [id]);

  const fetchCertification = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/certifications/${id}`);
      if (res.ok) {
        const data = await res.json();
        setCertification(data);
        setFormData({
          name: data.name,
          description: data.description || "",
          isActive: data.isActive,
          categoryIds: data.categories.map((c: { id: string }) => c.id),
        });
      } else {
        setError(t("admin.certifications.loadFailed"));
      }
    } catch (error) {
      console.error("Failed to fetch certification:", error);
      setError(t("admin.certifications.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categories?limit=1000");
      if (res.ok) {
        const data = await res.json();
        const categoriesArray = Array.isArray(data.categories)
          ? data.categories
          : Array.isArray(data)
          ? data
          : [];
        setCategories(categoriesArray);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
    }
  };

  const handleCategoryToggle = (categoryId: string) => {
    setFormData((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(categoryId)
        ? prev.categoryIds.filter((id) => id !== categoryId)
        : [...prev.categoryIds, categoryId],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim()) {
      setError(t("admin.certifications.nameRequired"));
      return;
    }

    setIsSaving(true);

    try {
      const res = await fetch(`/api/certifications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          description: formData.description.trim() || null,
          isActive: formData.isActive,
          categoryIds: formData.categoryIds,
        }),
      });

      if (res.ok) {
        router.push("/admin/certifications");
      } else {
        const data = await res.json();
        setError(data.error || t("admin.certifications.updateFailed"));
        setIsSaving(false);
      }
    } catch (error) {
      console.error("Failed to update certification:", error);
      setError(t("admin.certifications.updateFailed"));
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-brand-champagne/25 border-t-pink-900"></div>
      </div>
    );
  }

  if (!certification) {
    return (
      <div className="text-center py-12">
        <p className="text-brand-champagne dark:text-brand-champagne">Certification not found</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Edit certification
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Update certification details
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="p-6 space-y-6">
            {error && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
              </div>
            )}

            {/* Name */}
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Name <span className="text-red-500">*</span>
              </label>
              <Input
                id="name"
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder={t("admin.certifications.namePlaceholder")}
                required
                disabled={!!certification.isSystem}
                className="w-full"
              />
              {certification.isSystem && (
                <p className="text-xs text-brand-champagne dark:text-brand-champagne mt-1">
                  System name cannot be changed
                </p>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="description"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Description
              </label>
              <textarea
                id="description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder={t("admin.certifications.descriptionPlaceholder")}
                rows={4}
                className="w-full px-3 py-2 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              />
            </div>

            {/* Active Status */}
            {!certification.isSystem && (
              <div>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) =>
                      setFormData({ ...formData, isActive: e.target.checked })
                    }
                    className="w-4 h-4 text-pink-900 dark:text-brand-sweet-bianca border-brand-champagne/25 rounded focus:ring-brand-sweet-bianca/80"
                  />
                  <span className="text-sm font-medium text-[#211f1c] dark:text-white/80">
                    Active
                  </span>
                </label>
                <p className="text-xs text-brand-champagne dark:text-brand-champagne mt-1 ml-6">
                  Inactive certifications cannot be assigned to users
                </p>
              </div>
            )}

            {/* Categories */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-3">
                Allowed Categories
              </label>
              <p className="text-xs text-brand-champagne dark:text-brand-champagne mb-3">
                {certification.isSystem
                  ? "Select the product categories that final (non-professional) clients can purchase from"
                  : "Select the product categories that users with this certification can purchase from"}
              </p>
              <div className="border border-brand-champagne/25 dark:border-white/10 rounded-lg p-4 max-h-64 overflow-y-auto bg-[#f7f5f2] dark:bg-white/[0.03]/50">
                {categories.length === 0 ? (
                  <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                    No categories available
                  </p>
                ) : (
                  <div className="space-y-2">
                    {categories.map((category) => (
                      <label
                        key={category.id}
                        className="flex items-center gap-2 p-2 rounded cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={formData.categoryIds.includes(category.id)}
                          onChange={() => handleCategoryToggle(category.id)}
                          className="w-4 h-4 text-pink-900 dark:text-brand-sweet-bianca border-brand-champagne/25 rounded focus:ring-brand-sweet-bianca/80"
                        />
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {category.name}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              {formData.categoryIds.length > 0 && (
                <p className="text-xs text-brand-champagne dark:text-brand-champagne mt-2">
                  {formData.categoryIds.length} categor{formData.categoryIds.length === 1 ? "y" : "ies"} selected
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-4 pt-4 border-t border-brand-champagne/15 dark:border-white/10">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-brand-black text-white hover:bg-pink-900"
              >
                {isSaving ? t("admin.certifications.saving") : t("admin.certifications.saveChanges")}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isSaving}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}

