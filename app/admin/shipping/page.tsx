"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Edit, Trash2, Save, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";

interface ShippingZone {
  id: string;
  name: string;
  postalCodeStart: number;
  postalCodeEnd: number;
  shippingCost: string;
  freeShippingThreshold: string | null;
  isActive: boolean;
}

const formatPostal7 = (value: number | string): string => {
  const digits = String(value).replace(/\D/g, "").slice(0, 7);
  if (digits.length !== 7) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
};

export default function ShippingConfigPage() {
  const { t } = useLanguage();
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    postalCodeStart: "",
    postalCodeEnd: "",
    shippingCost: "",
    freeShippingThreshold: "",
    isActive: true,
  });

  const loadData = async () => {
    try {
      setIsLoading(true);
      const zonesRes = await fetch("/api/admin/shipping/zones");
      if (zonesRes.ok) {
        setZones(await zonesRes.json());
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({
      name: "",
      postalCodeStart: "",
      postalCodeEnd: "",
      shippingCost: "",
      freeShippingThreshold: "",
      isActive: true,
    });
    setError("");
  };

  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const startDigits = formData.postalCodeStart.replace(/\D/g, "");
    const endDigits = formData.postalCodeEnd.replace(/\D/g, "");
    if (startDigits.length !== 7 || endDigits.length !== 7) {
      setError(t("admin.shipping.postalCodeError"));
      return;
    }

    const payload = {
      name: formData.name,
      postalCodeStart: Number(startDigits),
      postalCodeEnd: Number(endDigits),
      shippingCost: Number(formData.shippingCost),
      freeShippingThreshold:
        formData.freeShippingThreshold.trim() === ""
          ? null
          : Number(formData.freeShippingThreshold),
      isActive: formData.isActive,
    };

    const res = await fetch(
      editingId ? `/api/admin/shipping/zones/${editingId}` : "/api/admin/shipping/zones",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || t("admin.shipping.saveFailed"));
      return;
    }

    resetForm();
    loadData();
  };

  const handleEdit = (zone: ShippingZone) => {
    setEditingId(zone.id);
    setShowForm(true);
    setFormData({
      name: zone.name,
      postalCodeStart: formatPostal7(zone.postalCodeStart),
      postalCodeEnd: formatPostal7(zone.postalCodeEnd),
      shippingCost: String(zone.shippingCost),
      freeShippingThreshold: zone.freeShippingThreshold
        ? String(zone.freeShippingThreshold)
        : "",
      isActive: zone.isActive,
    });
  };

  const handleDeactivate = async (id: string) => {
    if (!confirm(t("admin.shipping.deactivateConfirm"))) return;
    await fetch(`/api/admin/shipping/zones/${id}`, { method: "DELETE" });
    loadData();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-brand-champagne/25 border-t-pink-900" />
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
            {t("admin.shipping.title")}
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            {t("admin.shipping.subtitle")}
          </p>
        </div>
        {!showForm && (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="mr-2 h-4 w-4" />
            {t("admin.shipping.addZone")}
          </Button>
        )}
      </div>

      <h2 className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">
        {t("admin.shipping.zonesHeading")}
      </h2>

      {showForm && (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader>
            <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{editingId ? t("admin.shipping.editZone") : t("admin.shipping.addZoneTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveZone} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80">{t("admin.shipping.zoneName")}</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80">{t("admin.shipping.postalStart")}</label>
                  <Input
                    type="text"
                    value={formData.postalCodeStart}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        postalCodeStart: e.target.value.replace(/[^\d-]/g, "").slice(0, 8),
                      }))
                    }
                    placeholder="2685-005"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80">{t("admin.shipping.postalEnd")}</label>
                  <Input
                    type="text"
                    value={formData.postalCodeEnd}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        postalCodeEnd: e.target.value.replace(/[^\d-]/g, "").slice(0, 8),
                      }))
                    }
                    placeholder="2799-999"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80">{t("admin.shipping.shippingCost")}</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.shippingCost}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, shippingCost: e.target.value }))
                    }
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#211f1c] dark:text-white/80">
                    {t("admin.shipping.freeShippingFrom")}
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.freeShippingThreshold}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, freeShippingThreshold: e.target.value }))
                    }
                    placeholder={t("admin.shipping.freeShippingFromPlaceholder")}
                  />
                </div>
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <div className="flex gap-2">
                <Button type="submit">
                  <Save className="w-4 h-4 mr-2" />
                  {t("admin.shipping.saveZone")}
                </Button>
                <Button type="button" variant="outline" onClick={resetForm}>
                  <X className="w-4 h-4 mr-2" />
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardHeader>
          <CardTitle className="text-lg font-semibold tracking-tight text-[#211f1c] dark:text-white">{t("admin.shipping.configuredZones")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {zones.map((zone) => (
              <div
                key={zone.id}
                className="flex items-center justify-between gap-3 rounded-md border border-brand-champagne/20 p-3 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div>
                  <p className="font-medium text-[#211f1c] dark:text-white">{zone.name}</p>
                  <p className="text-sm text-brand-champagne">
                    {formatPostal7(zone.postalCodeStart)} - {formatPostal7(zone.postalCodeEnd)} • {Number(zone.shippingCost).toFixed(2)} EUR
                    {!zone.isActive ? ` • ${t("admin.shipping.inactive")}` : ""}
                  </p>
                  {zone.freeShippingThreshold && (
                    <p className="text-sm text-green-700">
                      {t("admin.shipping.freeShippingFromAmount", {
                        amount: Number(zone.freeShippingThreshold).toFixed(2),
                      })}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(zone)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleDeactivate(zone.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
            {zones.length === 0 && (
              <p className="text-sm text-brand-champagne">{t("admin.shipping.noZones")}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
