"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Lightbulb, ChevronLeft, ChevronRight, Bell, Trash2, Edit, ExternalLink } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { resolveNotificationCopy } from "@/lib/notifications/i18n";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface Notification {
  id: string;
  title: string;
  message: string;
  linkUrl: string | null;
  type: string;
  scheduledFor: string | null;
  isScheduled: boolean;
  createdAt: string;
  updatedAt: string;
  status: "active" | "scheduled";
  isBroadcast: boolean;
  totalUsers: number;
  readCount: number;
  unreadCount: number;
  notificationIds: string[];
}

export default function AdminNotificationsPage() {
  const { t } = useLanguage();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [filteredNotifications, setFilteredNotifications] = useState<Notification[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deletingAll, setDeletingAll] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, [statusFilter]);

  useEffect(() => {
    // Filter notifications based on search query
    let filtered = notifications;

    if (searchQuery.trim()) {
      filtered = notifications.filter(
        (notification) =>
          notification.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          notification.message.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (notification.linkUrl && notification.linkUrl.toLowerCase().includes(searchQuery.toLowerCase()))
      );
    }

    setFilteredNotifications(filtered);
    setCurrentPage(1); // Reset to first page on search
  }, [searchQuery, notifications]);

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const statusParam = statusFilter !== "all" ? `&status=${statusFilter}` : "";
      const res = await fetch(`/api/admin/notifications?page=1&perPage=1000${statusParam}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setFilteredNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (notification: Notification) => {
    if (!confirm("Are you sure you want to delete this notification? This action cannot be undone.")) {
      return;
    }

    try {
      // Delete all notification IDs if it's a broadcast
      const idsToDelete = notification.notificationIds || [notification.id];
      
      for (const id of idsToDelete) {
        const res = await fetch(`/api/admin/notifications/${id}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          throw new Error(`Failed to delete notification ${id}`);
        }
      }

      fetchNotifications();
    } catch (error) {
      console.error("Failed to delete notification:", error);
      alert("Failed to delete notification. Please try again.");
    }
  };

  const deleteAllNotifications = async () => {
    if (!confirm("Are you sure you want to delete all notifications? This action cannot be undone.")) {
      return;
    }

    setDeletingAll(true);
    try {
      const res = await fetch("/api/admin/notifications?type=system", {
        method: "DELETE",
      });

      if (res.ok) {
        const data = await res.json();
        alert(`Successfully deleted ${data.count} notification(s).`);
        fetchNotifications();
      } else {
        const error = await res.json();
        alert(error.error || "Failed to delete notifications. Please try again.");
      }
    } catch (error) {
      console.error("Failed to delete notifications:", error);
      alert("Failed to delete notifications. Please try again.");
    } finally {
      setDeletingAll(false);
    }
  };

  // Calculate pagination
  const totalPages = Math.ceil(filteredNotifications.length / entriesPerPage);
  const startIndex = (currentPage - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedNotifications = filteredNotifications.slice(startIndex, endIndex);

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDateTime = (dateString: string | null) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black dark:border-white"></div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">{t("admin.notifications.title")}</h1>
        <div className="text-sm text-gray-600 dark:text-gray-400">
          Dashboard <span className="mx-2">&gt;</span> Notifications
        </div>
      </div>

      {/* Search and Filter Section */}
      <Card className="mb-6 bg-white dark:bg-gray-800">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Left side: Tip and Entries */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              {/* Tip Message */}
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                <Lightbulb className="h-4 w-4 text-yellow-500" />
                <span>Tip: Search by title, message, or link URL</span>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600 dark:text-gray-400">
                  Status:
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="active">Active</option>
                </select>
              </div>

              {/* Entries Dropdown */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600 dark:text-gray-400">
                  Showing
                </label>
                <select
                  value={entriesPerPage}
                  onChange={(e) => {
                    setEntriesPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={10}>10 entries</option>
                  <option value={25}>25 entries</option>
                  <option value={50}>50 entries</option>
                  <option value={100}>100 entries</option>
                </select>
              </div>
            </div>

            {/* Right side: Search and Add Button */}
            <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center flex-1 lg:flex-initial lg:max-w-2xl">
              {/* Search Bar */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <input
                    type="text"
                    placeholder={t("admin.notifications.searchPlaceholder")}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-gray-500 dark:placeholder:text-gray-400"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 flex-shrink-0">
                {filteredNotifications.length > 0 && (
                  <Button
                    variant="destructive"
                    onClick={deleteAllNotifications}
                    disabled={deletingAll}
                    className="w-full sm:w-auto"
                  >
                    {deletingAll ? (
                      "Deleting..."
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete All
                      </>
                    )}
                  </Button>
                )}
                <Link href="/admin/notifications/new" className="flex-shrink-0">
                  <Button className="bg-blue-600 hover:bg-blue-700 w-full sm:w-auto">
                    + Add new
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notifications Table */}
      <Card className="bg-white dark:bg-gray-800 overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Title
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider`}>
                    Message
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider`}>
                    Link
                  </th>
                  <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider`}>
                    Target
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Status
                  </th>
                  <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider`}>
                    Scheduled For
                  </th>
                  <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider`}>
                    Stats
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider`}>
                    Created
                  </th>
                  <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {paginatedNotifications.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-6 py-12 text-center text-gray-500 dark:text-gray-400"
                    >
                      No notifications found
                    </td>
                  </tr>
                ) : (
                  paginatedNotifications.map((notification) => {
                    const copy = resolveNotificationCopy(
                      {
                        type: notification.type,
                        title: notification.title,
                        message: notification.message,
                        metadata: null,
                      },
                      t
                    );
                    return (
                    <tr
                      key={notification.id}
                    >
                      {/* Title */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Bell className="h-4 w-4 text-blue-500" />
                          <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                            {copy.title}
                          </span>
                        </div>
                      </td>

                      {/* Message */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <span className="text-sm text-gray-900 dark:text-gray-100 line-clamp-2">
                          {copy.message}
                        </span>
                      </td>

                      {/* Link */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        {notification.linkUrl ? (
                          <a
                            href={notification.linkUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 flex items-center gap-1"
                          >
                            {notification.linkUrl.length > 30
                              ? `${notification.linkUrl.substring(0, 30)}...`
                              : notification.linkUrl}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-sm text-gray-500 dark:text-gray-400">No link</span>
                        )}
                      </td>

                      {/* Target */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-gray-900 dark:text-gray-100">
                          {notification.isBroadcast
                            ? `All Users (${notification.totalUsers})`
                            : "Specific Users"}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`text-xs px-2 py-1 rounded ${
 notification.status === "scheduled"
 ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300"
 : "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300"
 }`}
                        >
                          {notification.status === "scheduled" ? "Scheduled" : "Active"}
                        </span>
                      </td>

                      {/* Scheduled For */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-gray-900 dark:text-gray-100">
                          {notification.isScheduled
                            ? formatDateTime(notification.scheduledFor)
                            : "Immediate"}
                        </span>
                      </td>

                      {/* Stats */}
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4 whitespace-nowrap`}>
                        {notification.isBroadcast ? (
                          <div className="text-xs text-gray-600 dark:text-gray-400">
                            <div>Read: {notification.readCount}</div>
                            <div>Unread: {notification.unreadCount}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-500">-</span>
                        )}
                      </td>

                      {/* Created */}
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4 whitespace-nowrap`}>
                        <span className="text-sm text-gray-900 dark:text-gray-100">
                          {formatDate(notification.createdAt)}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className={`${ADMIN_COL_ACTIONS} px-4 sm:px-6 py-4 whitespace-nowrap text-right`}>
                        <AdminRowActions
                          menuLabel="Actions"
                          actions={[
                            {
                              id: "edit",
                              label: "Edit",
                              icon: <Edit className="h-3.5 w-3.5" />,
                              href: `/admin/notifications/${notification.id}`,
                            },
                            {
                              id: "delete",
                              label: "Delete",
                              icon: <Trash2 className="h-3.5 w-3.5" />,
                              variant: "destructive",
                              onClick: () => handleDelete(notification),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filteredNotifications.length > 0 && (
            <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {startIndex + 1} to{" "}
                  {Math.min(endIndex, filteredNotifications.length)} of{" "}
                  {filteredNotifications.length} entries
                </div>
                <div className="flex items-center gap-2 mx-auto sm:mx-0">
                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-gray-700 dark:text-gray-300"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(
                      (page) =>
                        page === 1 ||
                        page === totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                    )
                    .map((page, idx, arr) => (
                      <div key={page} className="flex items-center gap-1">
                        {idx > 0 && arr[idx - 1] !== page - 1 && (
                          <span className="px-2 text-gray-400 dark:text-gray-500">
                            ...
                          </span>
                        )}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
 currentPage === page
 ? "bg-blue-600 text-white"
 : "border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
 }`}
                        >
                          {page}
                        </button>
                        {idx < arr.length - 1 &&
                          arr[idx + 1] !== page + 1 && (
                            <span className="px-2 text-gray-400 dark:text-gray-500">
                              ...
                            </span>
                          )}
                      </div>
                    ))}

                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-gray-700 dark:text-gray-300"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

