"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";

interface Role {
  id: string;
  name: string;
  createdAt: string;
}

export default function AdminRolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage] = useState(10);
  const [filteredRoles, setFilteredRoles] = useState<Role[]>([]);

  useEffect(() => {
    fetchRoles();
  }, []);

  useEffect(() => {
    // Filter roles based on search query
    let filtered = roles;

    if (searchQuery.trim()) {
      filtered = roles.filter((role) =>
        role.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredRoles(filtered);
    setCurrentPage(1); // Reset to first page on search
  }, [searchQuery, roles]);

  const fetchRoles = async () => {
    try {
      const res = await fetch("/api/roles");
      if (res.ok) {
        const data = await res.json();
        setRoles(data);
        setFilteredRoles(data);
      }
    } catch (error) {
      console.error("Failed to fetch roles:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate pagination
  const totalPages = Math.ceil(filteredRoles.length / entriesPerPage);
  const startIndex = (currentPage - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedRoles = filteredRoles.slice(startIndex, endIndex);

  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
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
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Roles
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Permission roles for admin users
        </p>
      </div>
        <div className="text-sm text-brand-champagne dark:text-brand-champagne">
          Dashboard <span className="mx-2">&gt;</span> Roles{" "}
          <span className="mx-2">&gt;</span> Role List
        </div>
      </div>

      {/* Search and Add Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Search Bar */}
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                <input
                  type="text"
                  placeholder="Search here..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-4 pr-10 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
                />
              </div>
            </div>

            {/* Add Role Button */}
            <div className="flex-shrink-0">
              <Link href="/admin/roles/new">
                <Button className="bg-brand-black text-white hover:bg-pink-900 w-full sm:w-auto">
                  <span className="mr-2">+</span> Add role
                </Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Roles Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    No
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    Name
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    Create at
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {paginatedRoles.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-12 text-center text-brand-champagne dark:text-brand-champagne"
                    >
                      No roles found
                    </td>
                  </tr>
                ) : (
                  paginatedRoles.map((role, index) => (
                    <tr
                      key={role.id}
                      className="transition-colors"
                    >
                      {/* No Column */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {String(startIndex + index + 1).padStart(2, "0")}
                        </span>
                      </td>

                      {/* Name Column */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {role.name}
                        </span>
                      </td>

                      {/* Create at Column */}
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-[#211f1c] dark:text-white">
                          {formatDate(role.createdAt)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filteredRoles.length > 0 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-brand-champagne dark:text-brand-champagne">
                  Showing {startIndex + 1} to {Math.min(endIndex, filteredRoles.length)} in{" "}
                  {filteredRoles.length} records
                </div>
                <div className="flex items-center gap-2 mx-auto sm:mx-0">
                  <button
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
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
                          <span className="px-2 text-brand-champagne dark:text-white/40">...</span>
                        )}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
 currentPage === page
 ? "bg-pink-900 text-white"
 : "border border-brand-champagne/25 dark:border-white/10 text-[#211f1c] dark:text-white/80 "
 }`}
                        >
                          {page}
                        </button>
                        {idx < arr.length - 1 &&
                          arr[idx + 1] !== page + 1 && (
                            <span className="px-2 text-brand-champagne dark:text-white/40">...</span>
                          )}
                      </div>
                    ))}

                  <button
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-[#211f1c] dark:text-white/80"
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

