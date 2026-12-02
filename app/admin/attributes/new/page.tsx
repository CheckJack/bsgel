"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";

export default function NewAttributePage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [formData, setFormData] = useState({
    category: "",
    value: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!formData.category.trim()) {
      setError(t("admin.attributes.nameRequired"));
      return;
    }

    if (!formData.value.trim()) {
      setError(t("admin.attributes.valueRequired"));
      return;
    }

    setIsLoading(true);

    try {
      // Check if attribute category already exists
      const checkRes = await fetch("/api/attributes");
      const checkData = await checkRes.json();
      const existingAttribute = checkData.attributes?.find(
        (attr: any) => attr.category.toLowerCase() === formData.category.trim().toLowerCase()
      );

      let attribute;
      if (existingAttribute) {
        // Update existing attribute by adding the new value
        const updatedValues = [...existingAttribute.values, formData.value.trim()];
        const updateRes = await fetch(`/api/attributes/${existingAttribute.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: existingAttribute.category,
            values: updatedValues,
          }),
        });

        if (!updateRes.ok) {
          const data = await updateRes.json();
          const errorMsg = data.error || t("admin.attributes.addValueFailed");
          setError(errorMsg);
          toast(errorMsg, "error");
          setIsLoading(false);
          return;
        }
        toast(t("admin.attributes.valueAddedNamed", { name: existingAttribute.category }), "success");
      } else {
        // Create new attribute
        const res = await fetch("/api/attributes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: formData.category.trim(),
            values: [formData.value.trim()],
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          const errorMsg = data.error || t("admin.attributes.createFailed");
          setError(errorMsg);
          toast(errorMsg, "error");
          setIsLoading(false);
          return;
        }
        toast(t("admin.attributes.createSuccessNamed", { name: formData.category.trim() }), "success");
      }

      router.push("/admin/attributes");
    } catch (error) {
      console.error("Failed to create attribute:", error);
      const errorMsg = t("admin.attributes.createFailedRetry");
      setError(errorMsg);
      toast(errorMsg, "error");
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 border-b border-brand-champagne/15 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
            Bio Sculpture
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
            {t("admin.attributes.addAttribute")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.attributes.breadcrumbAttributes")} · {t("admin.attributes.addAttribute")}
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

            {/* Attribute name field */}
            <div className="flex items-center gap-4">
              <label
                htmlFor="category"
                className="text-sm font-semibold text-[#211f1c] dark:text-white min-w-[140px]"
              >
                {t("admin.attributes.attributeName")}
              </label>
              <input
                id="category"
                type="text"
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                required
                placeholder={t("admin.attributes.attributeName")}
                className="flex-1 px-4 py-2 border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-white/5 text-[#211f1c] dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-brand-champagne placeholder:text-brand-champagne dark:placeholder:text-brand-champagne dark:text-white/40"
              />
            </div>

            {/* Attribute value field */}
            <div className="flex items-center gap-4">
              <label
                htmlFor="value"
                className="text-sm font-semibold text-[#211f1c] dark:text-white min-w-[140px]"
              >
                {t("admin.attributes.attributeValue")}
              </label>
              <input
                id="value"
                type="text"
                value={formData.value}
                onChange={(e) =>
                  setFormData({ ...formData, value: e.target.value })
                }
                required
                placeholder={t("admin.attributes.attributeValue")}
                className="flex-1 px-4 py-2 border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-white/5 text-[#211f1c] dark:text-white rounded-md focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-brand-champagne placeholder:text-brand-champagne dark:placeholder:text-brand-champagne dark:text-white/40"
              />
            </div>

            {/* Save button */}
            <div className="flex justify-start pt-4">
              <Button
                type="submit"
                disabled={isLoading}
                className="bg-brand-black text-white hover:bg-pink-900 px-8"
              >
                {isLoading ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

