"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { Loader2, ArrowLeft, Search, X, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "@/contexts/language-context";

interface Product {
  id: string;
  name: string;
  price: string;
  image: string | null;
}

interface SelectedProduct {
  productId: string;
  quantity: number;
  product: Product;
}

interface TrainingDay {
  day: number;
  hours: number;
  content: string;
  format: "ONLINE" | "PRESENTIAL" | "HYBRID";
}

interface ImagePreview {
  url: string;
  file?: File;
}

export default function EditTrainingPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProducts, setSelectedProducts] = useState<SelectedProduct[]>([]);
  const [showProductSelector, setShowProductSelector] = useState(false);
  const [days, setDays] = useState<TrainingDay[]>([{ day: 1, hours: 8, content: "", format: "PRESENTIAL" }]);
  const [image, setImage] = useState<ImagePreview | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    content: "",
    price: "",
    image: "",
    isActive: true,
    openBooking: false,
    curriculumLabel: "DAYS" as "DAYS" | "CONTENTS",
  });

  useEffect(() => {
    fetchProducts();
  }, []);

  // Close product selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showProductSelector && !target.closest('.product-selector-container')) {
        setShowProductSelector(false);
      }
    };

    if (showProductSelector) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showProductSelector]);

  // Close product selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showProductSelector && !target.closest('.product-selector-container')) {
        setShowProductSelector(false);
      }
    };

    if (showProductSelector) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showProductSelector]);

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/products?limit=1000");
      if (res.ok) {
        const data = await res.json();
        const productsArray = Array.isArray(data) ? data : (data.products || []);
        setProducts(productsArray);
      }
    } catch (error) {
      console.error("Failed to fetch products:", error);
    }
  };

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleAddProduct = (product: Product) => {
    if (selectedProducts.some((sp) => sp.productId === product.id)) {
      toast(t("toasts.productAlreadyAdded"), "info");
      return;
    }
    setSelectedProducts([
      ...selectedProducts,
      {
        productId: product.id,
        quantity: 1,
        product,
      },
    ]);
    setSearchQuery("");
    setShowProductSelector(false);
  };

  const handleRemoveProduct = (productId: string) => {
    setSelectedProducts(selectedProducts.filter((sp) => sp.productId !== productId));
  };

  const handleQuantityChange = (productId: string, quantity: number) => {
    if (quantity < 1) return;
    setSelectedProducts(
      selectedProducts.map((sp) =>
        sp.productId === productId ? { ...sp, quantity } : sp
      )
    );
  };

  const handleAddDay = () => {
    setDays([...days, { day: days.length + 1, hours: 8, content: "", format: "PRESENTIAL" }]);
  };

  const handleRemoveDay = (index: number) => {
    if (days.length <= 1) {
      toast(t("toasts.atLeastOneDayRequired"), "error");
      return;
    }
    const newDays = days.filter((_, i) => i !== index).map((d, i) => ({ ...d, day: i + 1 }));
    setDays(newDays);
  };

  const handleDayChange = (index: number, field: keyof TrainingDay, value: any) => {
    const newDays = [...days];
    newDays[index] = { ...newDays[index], [field]: value };
    setDays(newDays);
  };

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast(t("toasts.uploadImageFile"), "error");
      return;
    }

    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("action", "upload");

      const res = await fetch("/api/gallery", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        const imageUrl = data.url;
        setImage({ url: imageUrl, file });
        setFormData((prev) => ({ ...prev, image: imageUrl }));
        toast(t("toasts.imageUploaded"), "success");
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("toasts.imageUploadFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to upload image:", error);
      toast(t("toasts.imageUploadFailedRetry"), "error");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageUpload(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) {
      handleImageUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleRemoveImage = () => {
    setImage(null);
    setFormData((prev) => ({ ...prev, image: "" }));
  };

  useEffect(() => {
    if (id) {
      fetchTraining();
    }
  }, [id]);

  const fetchTraining = async () => {
    try {
      setIsLoading(true);
      const res = await fetch(`/api/trainings/${id}`);
      if (res.ok) {
        const data = await res.json();
        setFormData({
          title: data.title,
          description: data.description || "",
          content: data.content || "",
          price: data.price.toString(),
          image: data.image || "",
          isActive: data.isActive,
          openBooking: Boolean(data.openBooking),
          curriculumLabel:
            data.curriculumLabel === "CONTENTS" ? "CONTENTS" : "DAYS",
        });
        
        // Load image
        if (data.image) {
          setImage({ url: data.image });
        }
        
        // Load days
        if (data.days && Array.isArray(data.days) && data.days.length > 0) {
          setDays(data.days.map((d: any) => ({
            day: d.day || 1,
            hours: d.hours || 8,
            content: d.content || "",
            format: d.format || "PRESENTIAL",
          })));
        } else {
          // Default to one day if no days exist
          setDays([{ day: 1, hours: 8, content: "", format: "PRESENTIAL" }]);
        }
        
        // Load included products
        if (data.includedProducts && Array.isArray(data.includedProducts)) {
          setSelectedProducts(
            data.includedProducts.map((ip: any) => ({
              productId: ip.id,
              quantity: ip.quantity || 1,
              product: {
                id: ip.id,
                name: ip.name,
                price: ip.price.toString(),
                image: ip.image,
              },
            }))
          );
        }
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("admin.trainings.programLoadFailed"), "error");
        router.push("/admin/trainings");
      }
    } catch (error) {
      console.error("Failed to fetch training program:", error);
      toast(t("admin.trainings.programLoadFailedRetry"), "error");
      router.push("/admin/trainings");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const res = await fetch(`/api/trainings/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description || null,
          content: formData.content || null,
          days: days,
          price: parseFloat(formData.price),
          image: formData.image || null,
          isActive: formData.isActive,
          openBooking: formData.openBooking,
          curriculumLabel: formData.curriculumLabel,
          productIds: selectedProducts.map((sp) => ({
            productId: sp.productId,
            quantity: sp.quantity,
          })),
        }),
      });

      if (res.ok) {
        toast(t("admin.trainings.programUpdated"), "success");
        router.push("/admin/trainings");
      } else {
        const data = await res.json();
        toast(data.error || t("admin.trainings.programUpdateFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to update training program:", error);
      toast(t("admin.trainings.programUpdateFailedRetry"), "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Edit Training Program
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Edit training program
        </p>
      </div>

      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Title */}
            <div>
              <label
                htmlFor="title"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="title"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              />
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
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              />
            </div>

            {/* General Overview */}
            <div>
              <label
                htmlFor="content"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                General Program Overview
              </label>
              <textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                rows={4}
                className="w-full px-3 py-2 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                placeholder="Overall program overview, learning objectives, prerequisites, what students will gain from this training..."
              />
              <p className="mt-1 text-xs text-brand-champagne dark:text-brand-champagne">
                General overview of the program. Detailed day-by-day curriculum is added below.
              </p>
            </div>

            {/* Curriculum blocks */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80">
                  {t("admin.trainings.trainingBlocks")} <span className="text-red-500">*</span>
                </label>
                <Button
                  type="button"
                  onClick={handleAddDay}
                  variant="outline"
                  size="sm"
                  className="text-xs"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {t("admin.trainings.addBlock")}
                </Button>
              </div>
              <div className="space-y-4">
                {days.map((day, index) => (
                  <div
                    key={index}
                    className="p-4 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-[#f7f5f2]/60 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold text-[#211f1c] dark:text-white">
                        {formData.curriculumLabel === "CONTENTS"
                          ? t("admin.trainings.blockContent", { n: String(day.day) })
                          : t("admin.trainings.blockDay", { n: String(day.day) })}
                      </h4>
                      {days.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDay(index)}
                          className="text-red-600 hover:text-red-700 text-sm"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="grid md:grid-cols-2 gap-4 mb-3">
                      <div>
                        <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-1">
                          {t("admin.trainings.blockHours")} <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={day.hours}
                          onChange={(e) =>
                            handleDayChange(index, "hours", parseInt(e.target.value) || 1)
                          }
                          className="w-full px-3 py-2 text-sm border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-1">
                          {t("admin.trainings.blockFormat")}
                        </label>
                        <select
                          value={day.format}
                          onChange={(e) =>
                            handleDayChange(index, "format", e.target.value as "ONLINE" | "PRESENTIAL" | "HYBRID")
                          }
                          className="w-full px-3 py-2 text-sm border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                        >
                          <option value="PRESENTIAL">{t("training.inPerson")}</option>
                          <option value="ONLINE">{t("training.online")}</option>
                          <option value="HYBRID">{t("training.hybrid")}</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#211f1c] dark:text-white/80 mb-1">
                        {t("admin.trainings.blockCurriculum")}
                      </label>
                      <textarea
                        value={day.content}
                        onChange={(e) => handleDayChange(index, "content", e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 text-sm border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                        placeholder={t("admin.trainings.blockCurriculumPlaceholder")}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-brand-champagne dark:text-brand-champagne">
                {t("admin.trainings.totalHoursLabel", {
                  n: String(days.reduce((sum, d) => sum + d.hours, 0)),
                })}
              </p>
            </div>

            {/* Price */}
            <div>
              <label
                htmlFor="price"
                className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
              >
                Price (€) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                id="price"
                required
                min="0"
                step="0.01"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                className="w-full px-3 py-2 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              />
            </div>

            {/* Image Upload */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                Training Program Image
              </label>
              
              {image ? (
                <div className="relative">
                  <img
                    src={image.url}
                    alt="Training program preview"
                    className="w-full h-64 object-cover rounded-lg border border-brand-champagne/25 dark:border-white/10"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onClick={() => fileInputRef.current?.click()}
                  className="relative border-2 border-dashed border-brand-champagne/25 dark:border-white/10 rounded-lg p-8 flex flex-col items-center justify-center cursor-pointer hover:border-pink-900 transition-colors bg-[#f7f5f2]/60 dark:bg-white/[0.03]"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageSelect}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  />
                  {isUploadingImage ? (
                    <>
                      <Loader2 className="h-8 w-8 text-brand-champagne mb-2 animate-spin" />
                      <p className="text-xs text-brand-champagne dark:text-brand-champagne text-center">
                        Uploading...
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-brand-champagne dark:text-white/40 mb-2" />
                      <p className="text-xs text-brand-champagne dark:text-brand-champagne text-center">
                        Drop your image here or{" "}
                        <span className="text-pink-900 dark:text-brand-sweet-bianca underline">click</span> to browse
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Included Products */}
            <div>
              <label className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2">
                Included Products (Training Package)
              </label>
              
              {/* Selected Products */}
              {selectedProducts.length > 0 && (
                <div className="mb-3 space-y-2">
                  {selectedProducts.map((sp) => (
                    <div
                      key={sp.productId}
                      className="flex items-center gap-3 p-3 bg-[#f7f5f2]/60 dark:bg-white/[0.03] rounded-lg border border-brand-champagne/20 dark:border-white/10"
                    >
                      {sp.product.image && (
                        <img
                          src={sp.product.image}
                          alt={sp.product.name}
                          className="w-12 h-12 object-cover rounded"
                        />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#211f1c] dark:text-white truncate">
                          {sp.product.name}
                        </p>
                        <p className="text-xs text-brand-champagne dark:text-brand-champagne">
                          €{parseFloat(sp.product.price).toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-brand-champagne dark:text-brand-champagne">Qty:</label>
                        <input
                          type="number"
                          min="1"
                          value={sp.quantity}
                          onChange={(e) =>
                            handleQuantityChange(sp.productId, parseInt(e.target.value) || 1)
                          }
                          className="w-16 px-2 py-1 text-sm border border-brand-champagne/25 dark:border-white/10 rounded bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveProduct(sp.productId)}
                        className="p-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Product Button */}
              <div className="relative product-selector-container">
                <button
                  type="button"
                  onClick={() => setShowProductSelector(!showProductSelector)}
                  className="w-full px-3 py-2 border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Add Product to Training Package
                  </span>
                </button>

                {/* Product Selector Dropdown */}
                {showProductSelector && (
                  <div className="absolute z-10 w-full mt-1 bg-white dark:bg-[#211f1c] border border-brand-champagne/25 dark:border-white/10 rounded-lg shadow-lg max-h-64 overflow-y-auto">
                    <div className="p-2 border-b border-brand-champagne/15 dark:border-white/10">
                      <div className="relative">
                        <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne" />
                        <input
                          type="text"
                          placeholder="Search products..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 text-sm border border-brand-champagne/25 dark:border-white/10 rounded bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                          autoFocus
                        />
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {filteredProducts.length === 0 ? (
                        <div className="p-4 text-center text-sm text-brand-champagne dark:text-brand-champagne">
                          No products found
                        </div>
                      ) : (
                        filteredProducts
                          .filter((p) => !selectedProducts.some((sp) => sp.productId === p.id))
                          .map((product) => (
                            <button
                              key={product.id}
                              type="button"
                              onClick={() => handleAddProduct(product)}
                              className="w-full px-4 py-3 text-left border-b border-brand-champagne/10 dark:border-white/10 last:border-b-0 flex items-center gap-3"
                            >
                              {product.image && (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="w-10 h-10 object-cover rounded"
                                />
                              )}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-[#211f1c] dark:text-white truncate">
                                  {product.name}
                                </p>
                                <p className="text-xs text-brand-champagne dark:text-brand-champagne">
                                  €{parseFloat(product.price).toFixed(2)}
                                </p>
                              </div>
                            </button>
                          ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs text-brand-champagne dark:text-brand-champagne">
                Select products that are included in this training package
              </p>
            </div>

            {/* Curriculum labels + open booking */}
            <div className="rounded-lg border border-brand-champagne/20 dark:border-white/10 p-4 space-y-4">
              <div>
                <label
                  htmlFor="curriculumLabel"
                  className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                >
                  {t("admin.trainings.curriculumLabel")}
                </label>
                <select
                  id="curriculumLabel"
                  value={formData.curriculumLabel}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      curriculumLabel: e.target.value as "DAYS" | "CONTENTS",
                    })
                  }
                  className="w-full max-w-xs px-3 py-2 text-sm border border-brand-champagne/25 dark:border-white/10 rounded-lg bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                >
                  <option value="DAYS">{t("admin.trainings.curriculumDays")}</option>
                  <option value="CONTENTS">{t("admin.trainings.curriculumContents")}</option>
                </select>
                <p className="mt-1 text-xs text-brand-champagne dark:text-brand-champagne">
                  {t("admin.trainings.curriculumLabelHelp")}
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="openBooking"
                    checked={formData.openBooking}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFormData({
                        ...formData,
                        openBooking: checked,
                        curriculumLabel: checked ? "CONTENTS" : formData.curriculumLabel,
                      });
                    }}
                    className="w-4 h-4 text-pink-900 border-brand-champagne/40 rounded focus:ring-brand-sweet-bianca/80"
                  />
                  <label
                    htmlFor="openBooking"
                    className="text-sm font-medium text-[#211f1c] dark:text-white/80"
                  >
                    {t("admin.trainings.openBooking")}
                  </label>
                </div>
                <p className="text-xs text-brand-champagne dark:text-brand-champagne pl-6">
                  {t("admin.trainings.openBookingHelp")}
                </p>
              </div>
            </div>

            {/* Active Status */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isActive"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                className="w-4 h-4 text-pink-900 border-brand-champagne/40 rounded focus:ring-brand-sweet-bianca/80"
              />
              <label
                htmlFor="isActive"
                className="text-sm font-medium text-[#211f1c] dark:text-white/80"
              >
                Active (visible to users)
              </label>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-4">
              <Link href="/admin/trainings">
                <Button type="button" variant="outline">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
              </Link>
              <Button
                type="submit"
                className="bg-brand-black text-white hover:bg-pink-900"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

