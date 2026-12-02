"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { Search, Loader2, Calendar, User, Mail, MapPin, Clock } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import {
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface Booking {
  id: string;
  userId: string;
  user: {
    id: string;
    name: string | null;
    email: string;
  };
  programId: string;
  program: {
    id: string;
    title: string;
    price: number;
  };
  sessionId: string;
  session: {
    id: string;
    startDate: string;
    endDate: string;
    location: string | null;
  };
  status: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function AdminBookingsPage() {
  const { t } = useLanguage();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => {
    fetchBookings();
  }, [statusFilter]);

  const fetchBookings = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/trainings/bookings");
      if (res.ok) {
        const data = await res.json();
        let filtered = data;

        if (statusFilter !== "all") {
          filtered = filtered.filter((b: Booking) => b.status === statusFilter);
        }

        if (searchQuery.trim()) {
          filtered = filtered.filter(
            (b: Booking) =>
              b.user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
              b.user.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
              b.program.title.toLowerCase().includes(searchQuery.toLowerCase())
          );
        }

        setBookings(filtered);
      } else {
        const errorData = await res.json();
        toast(errorData.error || t("admin.trainings.fetchBookingsFailed"), "error");
        setBookings([]);
      }
    } catch (error) {
      console.error("Failed to fetch bookings:", error);
      toast(t("common.errorOccurred"), "error");
      setBookings([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleStatusUpdate = async (id: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/trainings/bookings/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        const updated = await res.json();
        setBookings((prev) =>
          prev.map((b) => (b.id === id ? updated : b))
        );
        toast(t("admin.trainings.statusUpdated"), "success");
      } else {
        const data = await res.json();
        toast(data.error || t("admin.trainings.updateFailed"), "error");
      }
    } catch (error) {
      console.error("Failed to update booking:", error);
      toast(t("admin.trainings.updateFailed"), "error");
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case "CONFIRMED":
        return "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-200";
      case "PENDING":
        return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-200";
      case "CANCELLED":
        return "bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-200";
      case "COMPLETED":
        return "bg-brand-sweet-bianca/70 text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca";
      default:
        return "bg-[#f7f5f2] text-[#514c45] dark:bg-white/10 dark:text-white/70";
    }
  };

  return (
    <div>
      <div className="mb-6 border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          {t("admin.trainings.bookingsTitle")}
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Session bookings and status
        </p>
      </div>

      {/* Filters */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Search */}
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                <input
                  type="text"
                  placeholder={t("admin.trainings.searchBookings")}
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    fetchBookings();
                  }}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
                />
              </div>
            </div>

            {/* Status Filter */}
            <div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
              >
                <option value="all">All Status</option>
                <option value="PENDING">{t("admin.trainings.pending")}</option>
                <option value="CONFIRMED">{t("admin.trainings.confirmed")}</option>
                <option value="CANCELLED">{t("admin.trainings.cancelled")}</option>
                <option value="COMPLETED">{t("admin.trainings.completed")}</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bookings Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          {isLoading && bookings.length === 0 ? (
            <div className="flex items-center justify-center min-h-[400px]">
              <Loader2 className="h-8 w-8 animate-spin text-brand-champagne" />
            </div>
          ) : bookings.length === 0 ? (
            <div className="text-center py-12 px-6">
              <p className="text-brand-champagne dark:text-brand-champagne">
                No bookings found
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-brand-champagne/15 dark:border-white/10 bg-[#f7f5f2]/80 dark:bg-white/[0.03]">
                    <th className="px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      User
                    </th>
                    <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Program
                    </th>
                    <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Session
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Status
                    </th>
                    <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider`}>
                      Booked
                    </th>
                    <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold text-brand-champagne dark:text-white/55 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                  {bookings.map((booking) => (
                    <tr
                      key={booking.id}
                    >
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-[#211f1c] dark:text-white">
                          {booking.user.name || "—"}
                        </div>
                        <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                          {booking.user.email}
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <div className="text-sm text-[#211f1c] dark:text-white">
                          {booking.program.title}
                        </div>
                        <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                          €{booking.program.price.toFixed(2)}
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <div className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(booking.session.startDate)}
                        </div>
                        <div className="text-xs text-brand-champagne dark:text-brand-champagne">
                          {formatTime(booking.session.startDate)} - {formatTime(booking.session.endDate)}
                        </div>
                        {booking.session.location && (
                          <div className="text-xs text-brand-champagne dark:text-brand-champagne mt-1">
                            <MapPin className="h-3 w-3 inline mr-1" />
                            {booking.session.location}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}
                        >
                          {booking.status}
                        </span>
                      </td>
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(booking.createdAt)}
                        </span>
                      </td>
                      <td className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}>
                        <div className="inline-flex flex-col gap-1">
                          <select
                            value={booking.status}
                            onChange={(e) => handleStatusUpdate(booking.id, e.target.value)}
                            className="text-xs px-2 py-1 rounded border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80"
                          >
                            <option value="PENDING">{t("admin.trainings.pending")}</option>
                            <option value="CONFIRMED">{t("admin.trainings.confirmed")}</option>
                            <option value="CANCELLED">{t("admin.trainings.cancelled")}</option>
                            <option value="COMPLETED">{t("admin.trainings.completed")}</option>
                          </select>
                        </div>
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

