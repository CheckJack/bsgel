"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Edit, Trash2, X, Eye, Award } from "lucide-react";
import Link from "next/link";
import { AdminRowActions,
  ADMIN_COL_ACTIONS,
} from "@/components/admin/admin-row-actions";

interface Reward {
  id: string;
  name: string;
  description: string | null;
  pointsCost: number;
  discountType: string;
  discountValue: number;
  minPurchaseAmount: number | null;
  maxDiscountAmount: number | null;
  isActive: boolean;
  stock: number | null;
  redeemedCount: number;
  validFrom: string;
  validUntil: string | null;
  redemptionCount?: number;
}

export default function AdminRewardsPage() {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchRewards();
  }, []);

  const fetchRewards = async () => {
    try {
      setIsLoading(true);
      const res = await fetch("/api/admin/rewards");
      if (res.ok) {
        const data = await res.json();
        setRewards(data);
      }
    } catch (error) {
      console.error("Failed to fetch rewards:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this reward?")) return;

    try {
      const res = await fetch(`/api/admin/rewards/${id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        fetchRewards();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete reward");
      }
    } catch (error) {
      console.error("Failed to delete reward:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black dark:border-white"></div>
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
            Rewards Catalog
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            Manage discount rewards purchasable with points
          </p>
        </div>
        <Link href="/admin/rewards/new" className="flex-shrink-0">
          <Button className="w-full bg-brand-black text-white hover:bg-pink-900 sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            Create Reward
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rewards.map((reward) => (
          <Card key={reward.id}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  {reward.name}
                </CardTitle>
                {reward.isActive ? (
                  <span className="px-2 py-1 rounded-full text-xs font-medium bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca">
                    Active
                  </span>
                ) : (
                  <span className="px-2 py-1 rounded-full text-xs font-medium bg-[#f4f0eb] text-brand-champagne-dark dark:bg-white/10 dark:text-white/55">
                    Inactive
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-brand-champagne dark:text-brand-champagne mb-4">{reward.description}</p>

              <div className="space-y-2 mb-4">
                <div className="flex justify-between">
                  <span className="text-sm text-brand-champagne dark:text-brand-champagne">Points Cost:</span>
                  <span className="font-medium">{reward.pointsCost.toLocaleString()} pts</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-brand-champagne dark:text-brand-champagne">Discount:</span>
                  <span className="font-medium">
                    {reward.discountType === "PERCENTAGE"
                      ? `${reward.discountValue}%`
                      : `€${Number(reward.discountValue).toFixed(2)}`}
                  </span>
                </div>
                {reward.stock !== null && (
                  <div className="flex justify-between">
                    <span className="text-sm text-brand-champagne dark:text-brand-champagne">Stock:</span>
                    <span className="font-medium">
                      {reward.stock - reward.redeemedCount} / {reward.stock}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-sm text-brand-champagne dark:text-brand-champagne">Redemptions:</span>
                  <span className="font-medium">{reward.redemptionCount || reward.redeemedCount}</span>
                </div>
              </div>

              <AdminRowActions
                collapseBelow="md"
                menuLabel="Actions"
                className="w-full"
                actions={[
                  {
                    id: "edit",
                    label: "Edit",
                    icon: <Edit className="h-3.5 w-3.5" />,
                    href: `/admin/rewards/${reward.id}`,
                  },
                  {
                    id: "delete",
                    label: "Delete",
                    icon: <Trash2 className="h-3.5 w-3.5" />,
                    variant: "destructive",
                    onClick: () => handleDelete(reward.id),
                  },
                ]}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      {rewards.length === 0 && (
        <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
          <CardContent className="py-12 text-center">
            <p className="text-brand-champagne mb-4">No rewards yet. Create one to get started.</p>
            <Link href="/admin/rewards/new">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Create First Reward
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

