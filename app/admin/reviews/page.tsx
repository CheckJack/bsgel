"use client";

export const dynamic = 'force-dynamic';

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Trash2, Star } from "lucide-react";
import Image from "next/image";

interface Review {
  id: string;
  rating: number;
  title: string | null;
  content: string;
  status: string;
  verifiedBuyer: boolean;
  createdAt: string;
  user: {
    name: string | null;
    email: string;
  };
  product: {
    id: string;
    name: string;
    image: string | null;
  };
  companyResponse: string | null;
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    fetchReviews();
  }, [statusFilter]);

  const fetchReviews = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/reviews?status=${statusFilter}`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
      } else {
        const errorData = await res.json().catch(() => ({}));
        console.error("Failed to fetch reviews:", errorData.error || "Unknown error");
        setReviews([]);
      }
    } catch (error) {
      console.error("Failed to fetch reviews:", error);
      setReviews([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (res.ok) {
        alert("Review approved successfully!");
        fetchReviews();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to approve review");
      }
    } catch (error) {
      console.error("Failed to approve review:", error);
      alert("Failed to approve review. Please try again.");
    }
  };

  const handleReject = async (id: string) => {
    if (!confirm("Are you sure you want to reject this review?")) return;
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject" }),
      });
      if (res.ok) {
        alert("Review rejected successfully!");
        fetchReviews();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to reject review");
      }
    } catch (error) {
      console.error("Failed to reject review:", error);
      alert("Failed to reject review. Please try again.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this review? This action cannot be undone.")) return;
    try {
      const res = await fetch(`/api/admin/reviews/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        alert("Review deleted successfully!");
        fetchReviews();
      } else {
        const data = await res.json();
        alert(data.error || "Failed to delete review");
      }
    } catch (error) {
      console.error("Failed to delete review:", error);
      alert("Failed to delete review. Please try again.");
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
            Product Reviews
          </h1>
          <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
            Moderate customer product evaluations
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={statusFilter === "ALL" ? "default" : "outline"}
          onClick={() => setStatusFilter("ALL")}
        >
          All
        </Button>
        <Button
          variant={statusFilter === "PENDING" ? "default" : "outline"}
          onClick={() => setStatusFilter("PENDING")}
        >
          Pending
        </Button>
        <Button
          variant={statusFilter === "APPROVED" ? "default" : "outline"}
          onClick={() => setStatusFilter("APPROVED")}
        >
          Approved
        </Button>
        <Button
          variant={statusFilter === "REJECTED" ? "default" : "outline"}
          onClick={() => setStatusFilter("REJECTED")}
        >
          Rejected
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-8"><div className="h-8 w-8 mx-auto animate-spin rounded-full border-2 border-brand-champagne/25 border-t-pink-900" /></div>
      ) : reviews.length === 0 ? (
        <div className="text-center py-8 text-brand-champagne">No reviews found</div>
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <Card key={review.id} className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex gap-4 flex-1">
                    {review.product.image && (
                      <div className="relative w-20 h-20 rounded-lg overflow-hidden flex-shrink-0">
                        <Image
                          src={review.product.image}
                          alt={review.product.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-semibold">
                          {review.user.name || review.user.email}
                        </span>
                        {review.verifiedBuyer && (
                          <span className="rounded px-2 py-1 text-xs bg-brand-sweet-bianca text-pink-900 dark:bg-brand-sweet-bianca/15 dark:text-brand-sweet-bianca">
                            Verified Buyer
                          </span>
                        )}
                        <span className={`rounded px-2 py-1 text-xs ${
 review.status === "APPROVED"
 ? "bg-brand-sweet-bianca text-pink-900 dark:bg-pink-900/35 dark:text-brand-sweet-bianca"
 : review.status === "REJECTED"
 ? "bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300"
 : "bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
 }`}>
                          {review.status}
                        </span>
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`h-4 w-4 ${
 i < review.rating
 ? "fill-yellow-400 text-yellow-400"
 : "text-brand-champagne/40 dark:text-white/20"
 }`}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-brand-champagne dark:text-white/50 mb-2">
                        Product: <span className="font-medium">{review.product.name}</span>
                      </p>
                      {review.title && (
                        <h3 className="font-medium mb-2">{review.title}</h3>
                      )}
                      <p className="text-[#211f1c] dark:text-white mb-2">{review.content}</p>
                      {review.companyResponse && (
                        <div className="mt-2 p-3 rounded-md border border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.04]">
                          <p className="text-sm font-medium mb-1">Company Response:</p>
                          <p className="text-sm text-[#211f1c] dark:text-white/80">{review.companyResponse}</p>
                        </div>
                      )}
                      <p className="text-xs text-brand-champagne mt-2">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    {review.status === "PENDING" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleApprove(review.id)}
                          className="text-pink-900 hover:text-pink-900/80 dark:text-brand-sweet-bianca dark:hover:text-brand-sweet-bianca/80"
                        >
                          <CheckCircle2 className="h-4 w-4 mr-2" />
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleReject(review.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          <XCircle className="h-4 w-4 mr-2" />
                          Reject
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDelete(review.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

