"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";
import {
  Search,
  Plus,
  ArrowUp,
  ArrowDown,
  Edit,
  Trash2,
  Calendar,
  Loader2,
  Clock,
} from "lucide-react";

interface TrainingProgram {
  id: string;
  title: string;
  description: string | null;
  duration: number;
  price: number;
  image: string | null;
  displayOrder: number;
  isActive: boolean;
  openBooking?: boolean;
  upcomingSessions: number;
  totalBookings: number;
  includedProducts?: Array<{
    id: string;
    name: string;
    price: number;
    image: string | null;
    quantity: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export default function AdminTrainingsPage() {
  const { t } = useLanguage();
  const [programs, setPrograms] = useState<TrainingProgram[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingStatus, setTogglingStatus] = useState<string | null>(null);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    fetchPrograms();
  }, [debouncedSearchQuery]);

  const fetchPrograms = async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({ admin: "true" });
      if (debouncedSearchQuery.trim()) {
        // Note: API doesn't support search yet, but we can filter client-side
      }
      const res = await fetch(`/api/trainings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        let filtered = data;
        if (debouncedSearchQuery.trim()) {
          filtered = data.filter((p: TrainingProgram) =>
            p.title.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
            p.description?.toLowerCase().includes(debouncedSearchQuery.toLowerCase())
          );
        }
        setPrograms(filtered);
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("admin.trainings.fetchProgramsFailed"), "error");
        setPrograms([]);
      }
    } catch (error) {
      console.error("Failed to fetch training programs:", error);
      toast(t("admin.trainings.fetchProgramsFailedRetry"), "error");
      setPrograms([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    setTogglingStatus(id);
    try {
      const res = await fetch(`/api/trainings/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      });

      if (res.ok) {
        const updated = await res.json();
        setPrograms((prev) =>
          prev.map((p) => (p.id === id ? { ...p, isActive: updated.isActive } : p))
        );
        toast(!currentStatus ? t("admin.trainings.programActivated") : t("admin.trainings.programDeactivated"), "success");
      } else {
        const data = await res.json();
        toast(data.error || t("admin.trainings.updateStatusFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to toggle status:", error);
      toast(t("common.errorOccurred"), "error");
    } finally {
      setTogglingStatus(null);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (
      !confirm(
        `Are you sure you want to delete the training program "${title}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/trainings/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast(t("admin.trainings.deleteProgramSuccess"), "success");
        fetchPrograms();
      } else {
        const data = await res.json();
        toast(data.error || t("admin.trainings.deleteProgramFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to delete training program:", error);
      toast(t("admin.trainings.programDeleteFailedRetry"), "error");
    } finally {
      setDeletingId(null);
    }
  };

  const handleMove = async (id: string, direction: "up" | "down") => {
    try {
      const currentIdx = programs.findIndex((p) => p.id === id);
      if (currentIdx === -1) return;
      const targetIdx = direction === "up" ? currentIdx - 1 : currentIdx + 1;
      if (targetIdx < 0 || targetIdx >= programs.length) return;

      const updated = [...programs];
      const temp = updated[currentIdx];
      updated[currentIdx] = updated[targetIdx];
      updated[targetIdx] = temp;
      const reindexed = updated.map((p, index) => ({ ...p, displayOrder: index + 1 }));
      setPrograms(reindexed);

      const orderedIds = reindexed.map((p) => p.id);
      const res = await fetch("/api/trainings/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderedIds }),
      });
      if (!res.ok) {
        toast(t("admin.trainings.orderFailed"), "error");
        fetchPrograms();
        return;
      }
      toast(t("admin.trainings.orderUpdated"), "success");
    } catch (error) {
      console.error("Failed to reorder programs:", error);
      toast(t("admin.trainings.orderFailed"), "error");
      fetchPrograms();
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div>
      <div className="mb-6 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          {t("admin.trainings.title")}
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Training programs
        </p>
      </div>

      {/* Search and Add Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Search Bar */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                <input
                  type="text"
                  placeholder={t("admin.trainings.searchPrograms")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
                />
              </div>
            </div>

            {/* Add New Button */}
            <div className="flex gap-2">
              <Link href="/admin/trainings/new">
                <Button className="bg-brand-black text-white hover:bg-pink-900">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Program
                </Button>
              </Link>
              <Link href="/admin/trainings/sessions">
                <Button variant="outline">
                  <Calendar className="h-4 w-4 mr-2" />
                  Manage Sessions
                </Button>
              </Link>
              <Link href="/admin/trainings/bookings">
                <Button variant="outline">
                  <Calendar className="h-4 w-4 mr-2" />
                  View Bookings
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Programs Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          {isLoading && programs.length === 0 ? (
            <div className="flex items-center justify-center min-h-[400px]">
              <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
            </div>
          ) : programs.length === 0 ? (
            <div className="text-center py-12 px-6">
              <div className="max-w-md mx-auto">
                <div className="mb-4">
                  <div className="mx-auto w-16 h-16 bg-[#f7f5f2] dark:bg-white/10 rounded-full flex items-center justify-center">
                    <Search className="h-8 w-8 text-brand-champagne" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-[#211f1c] dark:text-white mb-2">
                  No training programs found
                </h3>
                <p className="text-sm text-brand-champagne dark:text-brand-champagne mb-6">
                  {debouncedSearchQuery
                    ? t("admin.trainings.adjustSearch")
                    : t("admin.trainings.emptyPrograms")}
                </p>
                {!debouncedSearchQuery && (
                  <Link href="/admin/trainings/new">
                    <Button className="bg-brand-black text-white hover:bg-pink-900">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Program
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2]/80 dark:bg-white/[0.03]">
                    <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Order
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Program
                    </th>
                    <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Details
                    </th>
                    <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Sessions
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Status
                    </th>
                    <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Created
                    </th>
                    <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {programs.map((program) => (
                    <tr
                      key={program.id}
                    >
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-brand-champagne w-6 text-center">
                            {program.displayOrder}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMove(program.id, "up")}
                            disabled={isLoading || programs[0]?.id === program.id}
                          >
                            <ArrowUp className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleMove(program.id, "down")}
                            disabled={isLoading || programs[programs.length - 1]?.id === program.id}
                          >
                            <ArrowDown className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>

                      {/* Program Column */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {program.image && (
                            <div className="flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden">
                              <img
                                src={program.image}
                                alt={program.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#211f1c] dark:text-white truncate max-w-xs">
                              {program.title}
                            </p>
                            {program.openBooking && (
                              <span className="mt-1 inline-flex rounded-full bg-brand-sweet-bianca/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca">
                                {t("admin.trainings.openBookingBadge")}
                              </span>
                            )}
                            {program.description && (
                              <p className="text-xs text-brand-champagne dark:text-brand-champagne truncate max-w-xs mt-1">
                                {program.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Details Column */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <div className="flex flex-col gap-1 text-sm">
                          <div className="flex items-center gap-1 text-[#514c45] dark:text-white/70">
                            <Clock className="h-4 w-4" />
                            <span>{program.duration} hours</span>
                          </div>
                          <div className="flex items-center gap-1 text-[#514c45] dark:text-white/70">
                            <span>€{program.price.toFixed(2)}</span>
                          </div>
                          {program.includedProducts && program.includedProducts.length > 0 && (
                            <div className="text-xs text-brand-champagne dark:text-brand-champagne mt-1">
                              {program.includedProducts.length} product{program.includedProducts.length !== 1 ? "s" : ""} included
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Sessions Column */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <div className="text-sm text-[#211f1c] dark:text-white">
                          <div>{program.upcomingSessions} upcoming</div>
                          <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                            {program.totalBookings} bookings
                          </div>
                        </div>
                      </td>

                      {/* Status Column */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              handleToggleStatus(program.id, program.isActive)
                            }
                            disabled={togglingStatus === program.id}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:ring-offset-2 ${
 program.isActive
 ? "bg-green-500"
 : "bg-brand-champagne/40 dark:bg-white/20"
 } ${togglingStatus === program.id ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                            title={
                              program.isActive
                                ? t("admin.trainings.clickDeactivate")
                                : t("admin.trainings.clickActivate")
                            }
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
 program.isActive ? "translate-x-6" : "translate-x-1"
 }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-medium ${
 program.isActive
 ? "text-green-800 dark:text-green-200"
 : "text-brand-champagne dark:text-brand-champagne"
 }`}
                          >
                            {program.isActive ? t("admin.trainings.active") : t("admin.trainings.inactive")}
                          </span>
                        </div>
                      </td>

                      {/* Created Date Column */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(program.createdAt)}
                        </span>
                      </td>

                      {/* Actions Column */}
                      <td className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}>
                        <AdminRowActions
                          menuLabel="Actions"
                          actions={[
                            {
                              id: "edit",
                              label: "Edit",
                              icon: <Edit className="h-3.5 w-3.5" />,
                              href: `/admin/trainings/${program.id}`,
                            },
                            {
                              id: "delete",
                              label: deletingId === program.id ? "Deleting..." : "Delete",
                              icon:
                                deletingId === program.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                ),
                              variant: "destructive",
                              className:
                                "text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20",
                              disabled: deletingId === program.id,
                              onClick: () => handleDelete(program.id, program.title),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

