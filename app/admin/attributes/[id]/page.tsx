"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { Plus, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";

export default function EditAttributePage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [formData, setFormData] = useState({
    category: "",
    values: [""],
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAttribute();
  }, [id]);

  const fetchAttribute = async () => {
    try {
      const res = await fetch(`/api/attributes/${id}`);
      if (res.ok) {
        const data = await res.json();
        setFormData({
          category: data.category,
          values: data.values.length > 0 ? data.values : [""],
        });
      } else {
        const errorMsg = t("admin.attributes.loadFailed");
        setError(errorMsg);
        toast(errorMsg, "error");
      }
    } catch (error) {
      console.error("Failed to fetch attribute:", error);
      const errorMsg = t("admin.attributes.loadFailed");
      setError(errorMsg);
      toast(errorMsg, "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddValue = () => {
    setFormData({
      ...formData,
      values: [...formData.values, ""],
    });
  };

  const handleRemoveValue = (index: number) => {
    if (formData.values.length > 1) {
      setFormData({
        ...formData,
        values: formData.values.filter((_, i) => i !== index),
      });
    }
  };

  const handleValueChange = (index: number, value: string) => {
    const newValues = [...formData.values];
    newValues[index] = value;
    setFormData({
      ...formData,
      values: newValues,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.category.trim()) {
      setError(t("admin.attributes.categoryNameRequired"));
      return;
    }

    const validValues = formData.values
      .map((v) => v.trim())
      .filter((v) => v.length > 0);

    if (validValues.length === 0) {
      setError(t("admin.attributes.atLeastOneValue"));
      return;
    }

    setIsSaving(true);

    try {
      const res = await fetch(`/api/attributes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: formData.category.trim(),
          values: validValues,
        }),
      });

      if (res.ok) {
        toast(t("admin.attributes.updateSuccessNamed", { name: formData.category.trim() }), "success");
        router.push("/admin/attributes");
      } else {
        const data = await res.json();
        const errorMsg = data.error || t("admin.attributes.updateFailed");
        setError(errorMsg);
        toast(errorMsg, "error");
        setIsSaving(false);
      }
    } catch (error) {
      console.error("Failed to update attribute:", error);
      const errorMsg = t("admin.attributes.updateFailedRetry");
      setError(errorMsg);
      toast(errorMsg, "error");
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

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.attributes.attributeInformation")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.attributes.breadcrumbAttributes")} · {t("admin.attributes.editAttribute")}
          </p>
        </div>
                <Button type="button" variant="outline" onClick={() => router.push("/admin/attributes")}>
          {t("common.back")}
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
                htmlFor="category"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                {t("admin.attributes.categoryName")} <span className="text-red-500">*</span>
              </label>
              <input
                id="category"
                type="text"
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                required
                placeholder={t("admin.attributes.categoryPlaceholder")}
                className="w-full px-4 py-2 border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-white/5 text-[#211f1c] dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-brand-champagne placeholder:text-brand-champagne dark:placeholder:text-brand-champagne dark:text-white/40"
              />
            </div>

            {/* Values field */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                {t("admin.attributes.values")} <span className="text-red-500">*</span>
              </label>
              <div className="space-y-2">
                {formData.values.map((value, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={value}
                      onChange={(e) => handleValueChange(index, e.target.value)}
                      placeholder={t("admin.attributes.valueN", { n: String(index + 1) })}
                      className="flex-1 px-4 py-2 border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-white/5 text-[#211f1c] dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-brand-champagne placeholder:text-brand-champagne dark:placeholder:text-brand-champagne dark:text-white/40"
                    />
                    {formData.values.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveValue(index)}
                        className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddValue}
                className="mt-2 flex items-center gap-2 text-sm text-pink-900 dark:text-brand-sweet-bianca hover:text-brand-black dark:hover:text-white"
              >
                <Plus className="h-4 w-4" />
                {t("admin.attributes.addValue")}
              </button>
            </div>

            {/* Save button */}
            <div className="flex justify-end pt-4">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-brand-black text-white hover:bg-pink-900 px-8"
              >
                {isSaving ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

