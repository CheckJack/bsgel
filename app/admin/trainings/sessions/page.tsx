"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Calendar,
  Loader2,
  MapPin,
  Users,
  Clock,
} from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface TrainingSession {
  id: string;
  programId: string;
  program: {
    id: string;
    title: string;
    price: number;
  };
  startDate: string;
  endDate: string;
  location: string | null;
  maxParticipants: number;
  currentBookings: number;
  availableSpots: number;
  isActive: boolean;
}

interface TrainingProgram {
  id: string;
  title: string;
}

export default function AdminSessionsPage() {
  const { t } = useLanguage();
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [programs, setPrograms] = useState<TrainingProgram[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProgramId, setSelectedProgramId] = useState<string>("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingStatus, setTogglingStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchPrograms();
    fetchSessions();
  }, []);

  useEffect(() => {
    if (selectedProgramId) {
      fetchSessions(selectedProgramId);
    } else {
      fetchSessions();
    }
  }, [selectedProgramId]);

  const fetchPrograms = async () => {
    try {
      const res = await fetch("/api/trainings?admin=true");
      if (res.ok) {
        const data = await res.json();
        setPrograms(data);
      }
    } catch (error) {
      console.error("Failed to fetch programs:", error);
    }
  };

  const fetchSessions = async (programId?: string) => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({ admin: "true", includePast: "true" });
      if (programId) {
        params.append("programId", programId);
      }
      const res = await fetch(`/api/trainings/sessions?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSessions(data);
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("admin.trainings.fetchSessionsFailed"), "error");
        setSessions([]);
      }
    } catch (error) {
      console.error("Failed to fetch sessions:", error);
      toast(t("common.errorOccurred"), "error");
      setSessions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: boolean) => {
    setTogglingStatus(id);
    try {
      const res = await fetch(`/api/trainings/sessions/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !currentStatus }),
      });

      if (res.ok) {
        const updated = await res.json();
        setSessions((prev) =>
          prev.map((s) => (s.id === id ? { ...s, isActive: updated.isActive } : s))
        );
        toast(!currentStatus ? t("admin.trainings.sessionActivated") : t("admin.trainings.sessionDeactivated"), "success");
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

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this session? This action cannot be undone.")) {
      return;
    }

    setDeletingId(id);
    try {
      const res = await fetch(`/api/trainings/sessions/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast(t("admin.trainings.deleteSessionSuccess"), "success");
        fetchSessions(selectedProgramId || undefined);
      } else {
        const data = await res.json();
        toast(data.error || t("admin.trainings.deleteSessionFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to delete session:", error);
      toast(t("admin.trainings.deleteSessionFailed"), "error");
    } finally {
      setDeletingId(null);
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

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div>
      <div className="mb-6 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          {t("admin.trainings.sessionsTitle")}
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Scheduled training sessions
        </p>
      </div>

      {/* Filter and Add Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Program Filter */}
            <div className="flex-1">
              <select
                value={selectedProgramId}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              >
                <option value="">All Programs</option>
                {programs.map((program) => (
                  <option key={program.id} value={program.id}>
                    {program.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Add New Button */}
            <Link href="/admin/trainings/sessions/new">
              <Button className="bg-brand-black text-white hover:bg-pink-900">
                <Plus className="h-4 w-4 mr-2" />
                Add Session
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Sessions Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          {isLoading && sessions.length === 0 ? (
            <div className="flex items-center justify-center min-h-[400px]">
              <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-12 px-6">
              <p className="text-brand-champagne dark:text-brand-champagne mb-4">
                No sessions found
              </p>
              <Link href="/admin/trainings/sessions/new">
                <Button className="bg-brand-black text-white hover:bg-pink-900">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Session
                </Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2]/80 dark:bg-white/[0.03]">
                    <th className="px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Program
                    </th>
                    <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Date & Time
                    </th>
                    <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Location
                    </th>
                    <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Capacity
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                    >
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-[#211f1c] dark:text-white">
                          {session.program.title}
                        </div>
                        <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                          €{session.program.price.toFixed(2)}
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <div className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(session.startDate)}
                        </div>
                        <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                          {formatTime(session.startDate)} - {formatTime(session.endDate)}
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <div className="text-sm text-[#211f1c] dark:text-white">
                          {session.location || "—"}
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4`}>
                        <div className="text-sm text-[#211f1c] dark:text-white">
                          {session.currentBookings} / {session.maxParticipants}
                        </div>
                        <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                          {session.availableSpots} available
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              handleToggleStatus(session.id, session.isActive)
                            }
                            disabled={togglingStatus === session.id}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:ring-offset-2 ${
 session.isActive
 ? "bg-green-500"
 : "bg-brand-champagne/40 dark:bg-white/20"
 } ${togglingStatus === session.id ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                          >
                            <span
                              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
 session.isActive ? "translate-x-6" : "translate-x-1"
 }`}
                            />
                          </button>
                          <span
                            className={`text-xs font-medium ${
 session.isActive
 ? "text-green-800 dark:text-green-200"
 : "text-brand-champagne dark:text-brand-champagne"
 }`}
                          >
                            {session.isActive ? t("admin.trainings.active") : t("admin.trainings.inactive")}
                          </span>
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}>
                        <AdminRowActions
                          menuLabel="Actions"
                          actions={[
                            {
                              id: "edit",
                              label: "Edit",
                              icon: <Edit className="h-3.5 w-3.5" />,
                              href: `/admin/trainings/sessions/${session.id}`,
                            },
                            {
                              id: "delete",
                              label: deletingId === session.id ? "Deleting..." : "Delete",
                              icon:
                                deletingId === session.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                ),
                              variant: "destructive",
                              className:
                                "text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20",
                              disabled: deletingId === session.id,
                              onClick: () => handleDelete(session.id),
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

