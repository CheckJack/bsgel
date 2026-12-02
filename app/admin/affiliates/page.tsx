"use client";

export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search, Eye, CheckCircle, XCircle, TrendingUp, Users, Coins, Award } from "lucide-react";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
  ADMIN_COL_TERTIARY,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface Affiliate {
  id: string;
  affiliateCode: string;
  isActive: boolean;
  totalPointsEarned: number;
  currentPointsBalance: number;
  totalReferrals: number;
  activeReferrals: number;
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
  };
  approvedAt: string | null;
  createdAt: string;
}

export default function AdminAffiliatesPage() {
  const [affiliates, setAffiliates] = useState<Affiliate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({
    totalAffiliates: 0,
    activeAffiliates: 0,
    totalPointsIssued: 0,
    totalPointsRedeemed: 0,
  });

  const fetchStats = useCallback(async () => {
    try {
      const [affiliatesRes, transactionsRes] = await Promise.all([
        fetch("/api/admin/affiliates"),
        fetch("/api/admin/points-transactions"),
      ]);

      if (affiliatesRes.ok) {
        const data = await affiliatesRes.json();
        const allAffiliates = data.affiliates || [];
        setStats({
          totalAffiliates: allAffiliates.length,
          activeAffiliates: allAffiliates.filter((a: Affiliate) => a.isActive).length,
          totalPointsIssued: 0, // Will be calculated from transactions
          totalPointsRedeemed: 0,
        });
      }

      if (transactionsRes.ok) {
        const data = await transactionsRes.json();
        const transactions = data.transactions || [];
        const issued = transactions
          .filter((t: any) => t.amount > 0)
          .reduce((sum: number, t: any) => sum + t.amount, 0);
        const redeemed = Math.abs(
          transactions
            .filter((t: any) => t.amount < 0 && t.type === "REDEMPTION")
            .reduce((sum: number, t: any) => sum + t.amount, 0)
        );
        setStats((prev) => ({
          ...prev,
          totalPointsIssued: issued,
          totalPointsRedeemed: redeemed,
        }));
      }
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  }, []);

  const fetchAffiliates = useCallback(async () => {
    try {
      setIsLoading(true);
      const status = statusFilter === "all" ? null : statusFilter;
      const url = `/api/admin/affiliates?page=${currentPage}&perPage=20${status ? `&status=${status}` : ""}${searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : ""}`;
      
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setAffiliates(data.affiliates || []);
        setTotalPages(data.pagination?.totalPages || 1);
      }
    } catch (error) {
      console.error("Failed to fetch affiliates:", error);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, statusFilter, searchQuery]);

  useEffect(() => {
    fetchAffiliates();
    fetchStats();
  }, [fetchAffiliates, fetchStats]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (currentPage === 1) {
        fetchAffiliates();
      } else {
        setCurrentPage(1);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, currentPage, fetchAffiliates]);

  const handleToggleStatus = async (affiliate: Affiliate) => {
    try {
      const res = await fetch(`/api/admin/affiliates/${affiliate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isActive: !affiliate.isActive,
        }),
      });

      if (res.ok) {
        fetchAffiliates();
      }
    } catch (error) {
      console.error("Failed to update affiliate:", error);
    }
  };

  if (isLoading && affiliates.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black dark:border-white"></div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="border-b border-brand-champagne/15 pb-5 dark:border-white/10">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-brand-champagne dark:text-white/45">
          Bio Sculpture
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
          Affiliates
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Manage affiliate accounts and track performance
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-brand-champagne dark:text-white/50 flex items-center gap-2">
              <Users className="h-4 w-4" />
              Total Affiliates
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.totalAffiliates}</div>
            <p className="text-sm text-brand-champagne dark:text-brand-champagne mt-1">
              {stats.activeAffiliates} active
            </p>
          </CardContent>
        </Card>

        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-brand-champagne dark:text-white/50 flex items-center gap-2">
              <Coins className="h-4 w-4" />
              Points Issued
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.totalPointsIssued.toLocaleString()}</div>
            <p className="text-sm text-brand-champagne dark:text-brand-champagne mt-1">
              All time
            </p>
          </CardContent>
        </Card>

        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-brand-champagne dark:text-white/50 flex items-center gap-2">
              <Award className="h-4 w-4" />
              Points Redeemed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.totalPointsRedeemed.toLocaleString()}</div>
            <p className="text-sm text-brand-champagne dark:text-brand-champagne mt-1">
              For rewards
            </p>
          </CardContent>
        </Card>

        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-brand-champagne dark:text-white/50 flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Net Points
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {(stats.totalPointsIssued - stats.totalPointsRedeemed).toLocaleString()}
            </div>
            <p className="text-sm text-brand-champagne dark:text-brand-champagne mt-1">
              Outstanding balance
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne" />
                <Input
                  type="text"
                  placeholder="Search affiliates..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-10"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={statusFilter === "all" ? "default" : "outline"}
                onClick={() => setStatusFilter("all")}
              >
                All
              </Button>
              <Button
                variant={statusFilter === "active" ? "default" : "outline"}
                onClick={() => setStatusFilter("active")}
              >
                Active
              </Button>
              <Button
                variant={statusFilter === "inactive" ? "default" : "outline"}
                onClick={() => setStatusFilter("inactive")}
              >
                Inactive
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Affiliates Table */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                  <th className="px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider">
                    Affiliate
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    Code
                  </th>
                  <th className={`${ADMIN_COL_SECONDARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    Referrals
                  </th>
                  <th className={`${ADMIN_COL_TERTIARY} px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider`}>
                    Points
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 sm:px-6 py-4 text-right text-xs font-semibold text-[#211f1c] dark:text-white/80 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {affiliates.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-brand-champagne">
                      No affiliates found
                    </td>
                  </tr>
                ) : (
                  affiliates.map((affiliate) => (
                    <tr key={affiliate.id}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-pink-900 flex items-center justify-center text-white font-semibold">
                            {affiliate.user.name?.[0] || affiliate.user.email[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-[#211f1c] dark:text-white">
                              {affiliate.user.name || affiliate.user.email.split("@")[0]}
                            </p>
                            <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                              {affiliate.user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <code className="text-sm font-mono bg-[#f7f5f2] dark:bg-white/10 px-2 py-1 rounded">
                          {affiliate.affiliateCode}
                        </code>
                      </td>
                      <td className={`${ADMIN_COL_SECONDARY} px-6 py-4`}>
                        <div>
                          <p className="font-medium">{affiliate.totalReferrals}</p>
                          <p className="text-sm text-brand-champagne">
                            {affiliate.activeReferrals} active
                          </p>
                        </div>
                      </td>
                      <td className={`${ADMIN_COL_TERTIARY} px-6 py-4`}>
                        <div>
                          <p className="font-medium">{affiliate.currentPointsBalance.toLocaleString()}</p>
                          <p className="text-sm text-brand-champagne">
                            {affiliate.totalPointsEarned.toLocaleString()} earned
                          </p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {affiliate.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca">
                            <CheckCircle className="h-3 w-3" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
                            <XCircle className="h-3 w-3" />
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-4 sm:px-6 py-4 text-right">
                        <AdminRowActions
                          menuLabel="Actions"
                          actions={[
                            {
                              id: "view",
                              label: "View",
                              icon: <Eye className="h-3.5 w-3.5" />,
                              href: `/admin/affiliates/${affiliate.id}`,
                            },
                            {
                              id: "toggle",
                              label: affiliate.isActive ? "Deactivate" : "Activate",
                              onClick: () => handleToggleStatus(affiliate),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                  Page {currentPage} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

