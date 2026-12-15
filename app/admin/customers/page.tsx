"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AdminRowActions,
  ADMIN_COL_SECONDARY,
} from "@/components/admin/admin-row-actions";
import { formatPrice, cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { Search, ChevronLeft, ChevronRight, Plus, Eye, EyeOff, X, FileText, CheckCircle, XCircle, Download, Pencil, Trash2, Ban, CheckCircle2, Check } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { RejectionModal } from "@/components/admin/rejection-modal";
import { refreshAdminNavBadges } from "@/lib/admin-nav-badges";
import {
  CustomerFicheSections,
  type CustomerFicheChatThread,
  type CustomerFicheOrder,
} from "@/components/admin/customer-fiche-sections";

interface Certification {
  id: string;
  name: string;
  description: string | null;
}

interface Customer {
  id: string;
  email: string;
  name: string | null;
  phone?: string | null;
  marketingConsent?: boolean;
  role: string;
  certificationId?: string | null;
  certification: Certification | null;
  certificateUrl: string | null;
  certificationStatus?: "NONE" | "PENDING" | "APPROVED" | "REJECTED" | null;
  createdAt: string;
  totalSpent: number;
  orderCount: number;
  shippingAddress?: string | null;
  billingNif?: string | null;
  billingAddress?: string | null;
  billingPostalCode?: string | null;
  adminNotes?: string | null;
  orders?: CustomerFicheOrder[];
  chatThreads?: CustomerFicheChatThread[];
}

interface BannedEmail {
  id: string;
  email: string;
  reason: string | null;
  createdAt: string;
}

export default function AdminCustomersPage() {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage] = useState(10);
  const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>([]);
  const [certificationFilter, setCertificationFilter] = useState<string>("all"); // "all", "pending", "approved"
  const [marketingConsentFilter, setMarketingConsentFilter] = useState<string>("all"); // "all", "yes", "no"
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [customerToDelete, setCustomerToDelete] = useState<Customer | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    marketingConsent: false,
    certificationId: "" as string | null,
  });
  const [editFormData, setEditFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    certificationId: "" as string | null,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [showEditConfirmPassword, setShowEditConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [bannedEmails, setBannedEmails] = useState<Set<string>>(new Set());
  const [isBanning, setIsBanning] = useState(false);
  const [showBanModal, setShowBanModal] = useState(false);
  const [customerToBan, setCustomerToBan] = useState<Customer | null>(null);
  const [banReason, setBanReason] = useState("");
  const [isUpdatingCertification, setIsUpdatingCertification] = useState(false);
  const [rejectModalCustomer, setRejectModalCustomer] = useState<Customer | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    fetchCustomers();
    fetchBannedEmails();
    fetchCertifications();
    
    // Check URL parameters for filter and userId
    const filter = searchParams.get("filter");
    const userId = searchParams.get("userId");
    
    if (filter === "pending") {
      setCertificationFilter("pending");
    }
    
  }, [searchParams]);

  // Handle userId parameter after customers are loaded
  useEffect(() => {
    const userId = searchParams.get("userId");
    console.log("🔍 [Customers Page] URL userId:", userId, "customers:", customers.length);
    
    if (userId && customers.length > 0) {
      const customer = customers.find(c => c.id === userId);
      if (customer) {
        console.log("✅ [Customers Page] Found customer from URL, opening details:", customer.name);
        handleViewDetails(customer);
      } else {
        console.warn("⚠️ [Customers Page] User ID from URL not found in customers list:", userId);
      }
    }
  }, [customers, searchParams]);

  const fetchCertifications = async () => {
    try {
      const res = await fetch("/api/certifications?isActive=true&assignable=true");
      if (res.ok) {
        const data = await res.json();
        setCertifications(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error("Failed to fetch certifications:", error);
    }
  };

  const fetchBannedEmails = async () => {
    try {
      const res = await fetch("/api/banned-emails");
      if (res.ok) {
        const data: BannedEmail[] = await res.json();
        const emailSet = new Set(data.map((item) => item.email.toLowerCase()));
        setBannedEmails(emailSet);
      }
    } catch (error) {
      console.error("Failed to fetch banned emails:", error);
    }
  };

  useEffect(() => {
    // Filter customers based on search, certification, and marketing consent (view-only; never deletes data)
    let filtered = customers;

    // Apply certification filter
    if (certificationFilter === "pending") {
      filtered = filtered.filter((customer) => {
        if (customer.certificationStatus === "PENDING") return true;
        if (customer.certificationStatus) return false;
        // Legacy fallback before status column was populated in the client payload
        const hasCertificationId = !!customer.certificationId;
        const hasCertificateUrl = !!customer.certificateUrl;
        const hasCertification = hasCertificationId && hasCertificateUrl;
        const isApproved = customer.certification && !(customer.certification as any).pending;
        return hasCertification && !isApproved;
      });
    } else if (certificationFilter === "approved") {
      filtered = filtered.filter((customer) => {
        if (customer.certificationStatus === "APPROVED") return true;
        if (customer.certificationStatus) return false;
        return !!(customer.certification && !(customer.certification as any).pending);
      });
    }

    // Apply marketing consent filter
    if (marketingConsentFilter === "yes") {
      filtered = filtered.filter((customer) => !!customer.marketingConsent);
    } else if (marketingConsentFilter === "no") {
      filtered = filtered.filter((customer) => !customer.marketingConsent);
    }

    // Apply search query filter
    if (searchQuery.trim()) {
      filtered = filtered.filter(
        (customer) =>
          customer.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          customer.email.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    setFilteredCustomers(filtered);
    setCurrentPage(1); // Reset to first page on search/filter change
  }, [searchQuery, customers, certificationFilter, marketingConsentFilter]);

  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      // Only fetch USER role customers (people who buy)
      const res = await fetch("/api/users?role=USER");
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: t("common.error") }));
        console.error("❌ Failed to fetch customers:", res.status, res.statusText, errorData);
        setError(t("admin.customers.fetchFailedDetail", { detail: `${errorData.error || res.statusText} (${res.status})` }));
        setCustomers([]);
        setFilteredCustomers([]);
        return;
      }
      
      const data = await res.json();
      console.log("✅ Customers fetched successfully:", data.length, "customers");
      setCustomers(data);
      setFilteredCustomers(data);
      setError("");
    } catch (error: any) {
      console.error("❌ Error fetching customers:", error);
      setError(t("admin.customers.fetchFailedDetail", { detail: error?.message || t("admin.customers.networkError") }));
      setCustomers([]);
      setFilteredCustomers([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    // Validation
    if (!formData.name || !formData.email || !formData.phone || !formData.password) {
      setError(t("admin.customers.fillRequired"));
      return;
    }

    if (formData.password.length < 6) {
      setError(t("admin.customers.passwordMinLength"));
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError(t("admin.customers.passwordsDoNotMatch"));
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          marketingConsent: formData.marketingConsent,
          password: formData.password,
          certificationId: formData.certificationId || null,
        }),
      });

      if (res.ok) {
        // Reset form and close modal
        setFormData({
          name: "",
          email: "",
          phone: "",
          password: "",
          confirmPassword: "",
          marketingConsent: false,
          certificationId: null,
        });
        setShowAddModal(false);
        // Refresh customers list
        await fetchCustomers();
      } else {
        const data = await res.json();
        setError(data.error || t("admin.customers.createFailed"));
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleViewDetails = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setShowDetailsModal(true);
    setIsLoadingDetails(true);
    try {
      const res = await fetch(`/api/users/${customer.id}`);
      if (!res.ok) {
        toast(t("admin.customers.ficheLoadFailed"), "error");
        return;
      }
      const detail = await res.json();
      setSelectedCustomer((prev) =>
        prev && prev.id === customer.id
          ? {
              ...prev,
              ...detail,
              totalSpent: Number(detail.totalSpent ?? prev.totalSpent),
              orderCount: Number(detail.orderCount ?? prev.orderCount),
            }
          : prev
      );
    } catch {
      toast(t("admin.customers.ficheLoadFailed"), "error");
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const handleValidateCertificate = async (customerId: string, approve: boolean) => {
    setIsValidating(true);
    try {
      // Find a certification to assign (you may want to make this more specific)
      const professionalCert = certifications.find(c => c.name.toLowerCase().includes("professional"));
      const res = await fetch(`/api/users/${customerId}/certification`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificationId: approve && professionalCert ? professionalCert.id : null,
        }),
      });

      if (res.ok) {
        await fetchCustomers();
        if (selectedCustomer?.id === customerId) {
          const updatedCustomer = await res.json();
          setSelectedCustomer(updatedCustomer);
        }
      } else {
        const data = await res.json();
        setError(data.error || t("admin.customers.certUpdateFailed"));
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
    } finally {
      setIsValidating(false);
    }
  };

  const handleUpdateCertification = async (
    customerId: string,
    certificationId: string | null,
    options?: { reject?: boolean; reason?: string }
  ) => {
    setIsUpdatingCertification(true);
    try {
      const res = await fetch(`/api/users/${customerId}/certification`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          certificationId: certificationId || null,
          ...(options?.reject
            ? { reject: true, reason: options.reason }
            : {}),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await fetchCustomers();
        if (selectedCustomer?.id === customerId) {
          setSelectedCustomer((prev) =>
            prev && prev.id === customerId
              ? {
                  ...prev,
                  ...data,
                  certification: data.certification
                    ? {
                        ...data.certification,
                        pending: data.certificationStatus === "PENDING",
                      }
                    : data.certification ?? null,
                  certificationStatus: data.certificationStatus ?? prev.certificationStatus,
                  certificateUrl:
                    data.certificateUrl !== undefined
                      ? data.certificateUrl
                      : prev.certificateUrl,
                  certificationId:
                    data.certification?.id ??
                    data.certificationId ??
                    (options?.reject ? null : prev.certificationId),
                }
              : prev
          );
        }
        refreshAdminNavBadges();
        if (options?.reject) {
          toast(t("admin.customers.certRefuseSuccess"), "success");
        } else if (certificationId) {
          toast(t("admin.customers.certApproveSuccess"), "success");
        }
        return true;
      } else {
        const message = data.error || t("admin.customers.certUpdateFailed");
        setError(message);
        toast(message, "error");
        return false;
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
      toast(t("common.errorOccurred"), "error");
      return false;
    } finally {
      setIsUpdatingCertification(false);
    }
  };

  const handleRejectCertification = async (reason: string) => {
    if (!rejectModalCustomer) return;
    const ok = await handleUpdateCertification(rejectModalCustomer.id, null, {
      reject: true,
      reason,
    });
    if (ok) {
      setRejectModalCustomer(null);
    }
  };

  const hasDownloadableCertificate = (certificateUrl: string | null | undefined) => {
    const url = certificateUrl?.trim() || "";
    return Boolean(url) && url !== "PENDING_REVIEW";
  };

  const handleDownloadCertificate = (customerId: string, certificateUrl: string | null) => {
    if (!hasDownloadableCertificate(certificateUrl)) {
      toast(t("admin.customers.certificateUnavailable"), "warning");
      return;
    }
    window.open(`/api/users/${customerId}/certificate`, "_blank");
  };

  const handleEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    setEditFormData({
      name: customer.name || "",
      email: customer.email,
      password: "",
      confirmPassword: "",
      certificationId: customer.certification?.id || null,
    });
    setShowEditModal(true);
    setError("");
  };

  const handleUpdateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!editFormData.name || !editFormData.email) {
      setError(t("admin.customers.fillRequired"));
      return;
    }

    if (editFormData.password && editFormData.password.length < 6) {
      setError(t("admin.customers.passwordMinLength"));
      return;
    }

    if (editFormData.password !== editFormData.confirmPassword) {
      setError(t("admin.customers.passwordsDoNotMatch"));
      return;
    }

    setIsSubmitting(true);

    try {
      const updateData: any = {
        name: editFormData.name,
        email: editFormData.email,
        certificationId: editFormData.certificationId || null,
      };

      if (editFormData.password) {
        updateData.password = editFormData.password;
      }

      const res = await fetch(`/api/users/${selectedCustomer?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updateData),
      });

      if (res.ok) {
        setShowEditModal(false);
        setSelectedCustomer(null);
        await fetchCustomers();
      } else {
        const data = await res.json();
        setError(data.error || t("admin.customers.updateFailed"));
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = (customer: Customer) => {
    setCustomerToDelete(customer);
    setShowDeleteModal(true);
    setError("");
  };

  const handleDeleteCustomer = async () => {
    if (!customerToDelete) return;

    setIsDeleting(true);
    setError("");

    try {
      const res = await fetch(`/api/users/${customerToDelete.id}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setShowDeleteModal(false);
        setCustomerToDelete(null);
        await fetchCustomers();
      } else {
        const data = await res.json();
        setError(data.error || t("admin.customers.deleteFailed"));
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBanClick = (customer: Customer) => {
    setCustomerToBan(customer);
    setBanReason("");
    setShowBanModal(true);
    setError("");
  };

  const handleUnbanClick = async (customer: Customer) => {
    setIsBanning(true);
    setError("");

    try {
      const res = await fetch(`/api/banned-emails?email=${encodeURIComponent(customer.email)}`, {
        method: "DELETE",
      });

      if (res.ok) {
        // Update banned emails set
        const newBannedEmails = new Set(bannedEmails);
        newBannedEmails.delete(customer.email.toLowerCase());
        setBannedEmails(newBannedEmails);
      } else {
        const data = await res.json();
        setError(data.error || t("admin.customers.unbanFailed"));
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
    } finally {
      setIsBanning(false);
    }
  };

  const handleConfirmBan = async () => {
    if (!customerToBan) return;

    setIsBanning(true);
    setError("");

    try {
      const res = await fetch("/api/banned-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: customerToBan.email,
          reason: banReason || null,
        }),
      });

      if (res.ok) {
        // Update banned emails set
        const newBannedEmails = new Set(bannedEmails);
        newBannedEmails.add(customerToBan.email.toLowerCase());
        setBannedEmails(newBannedEmails);
        setShowBanModal(false);
        setCustomerToBan(null);
        setBanReason("");
      } else {
        const data = await res.json();
        setError(data.error || t("admin.customers.banFailed"));
      }
    } catch (error) {
      setError(t("common.errorOccurred"));
    } finally {
      setIsBanning(false);
    }
  };

  const isCustomerBanned = (email: string) => {
    return bannedEmails.has(email.toLowerCase());
  };

  const escapeCsv = (value: string) => {
    if (/[",\n\r]/.test(value)) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  /** Export currently filtered customers as CSV (view-only; does not delete or change data). */
  const handleExport = () => {
    if (filteredCustomers.length === 0) {
      toast(t("admin.customers.exportEmpty"), "warning");
      return;
    }

    if (marketingConsentFilter !== "yes") {
      const proceed = window.confirm(t("admin.customers.exportMarketingWarning"));
      if (!proceed) return;
    }

    setIsExporting(true);
    try {
      // Brevo-friendly headers: EMAIL + FIRSTNAME (+ optional SMS)
      const headers = ["EMAIL", "FIRSTNAME", "SMS", "MARKETING_CONSENT"];
      const rows = filteredCustomers.map((customer) => [
        escapeCsv(customer.email || ""),
        escapeCsv(customer.name || ""),
        escapeCsv(customer.phone || ""),
        customer.marketingConsent ? "true" : "false",
      ]);

      const csvContent = ["\uFEFF" + headers.join(","), ...rows.map((row) => row.join(","))].join(
        "\n"
      );
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      const suffix =
        marketingConsentFilter === "yes"
          ? "marketing"
          : marketingConsentFilter === "no"
            ? "sem-marketing"
            : "todos";
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `clientes_${suffix}_${new Date().toISOString().split("T")[0]}.csv`
      );
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast(
        t("admin.customers.exportSuccessCount", {
          count: String(filteredCustomers.length),
        }),
        "success"
      );
    } catch (error) {
      console.error("Failed to export customers:", error);
      toast(t("admin.customers.exportFailed"), "error");
    } finally {
      setIsExporting(false);
    }
  };

  // Calculate pagination
  const totalPages = Math.ceil(filteredCustomers.length / entriesPerPage);
  const startIndex = (currentPage - 1) * entriesPerPage;
  const endIndex = startIndex + entriesPerPage;
  const paginatedCustomers = filteredCustomers.slice(startIndex, endIndex);

  // Generate avatar initials
  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return email.charAt(0).toUpperCase();
  };

  // Brand avatar — always Bio Sculpture pink
  const getAvatarColor = (_id: string) => "bg-pink-900";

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
          Customers
        </h1>
        <p className="mt-1 text-sm text-brand-champagne-dark/80 dark:text-white/50">
          Shop customers and certifications
        </p>
      </div>
        <div className="flex items-center gap-4 flex-wrap justify-end">
          <div className="text-sm text-brand-champagne dark:text-brand-champagne">
            Dashboard <span className="mx-2">&gt;</span> Customers
          </div>
          <Button
            onClick={handleExport}
            variant="outline"
            disabled={isExporting || filteredCustomers.length === 0}
            className="font-medium px-4 py-2 flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            {isExporting ? t("common.exporting") : t("common.export")}
          </Button>
          <Button
            onClick={() => setShowAddModal(true)}
            className="bg-brand-black text-white hover:bg-pink-900 text-white font-medium px-4 py-2 flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            {t("admin.customers.addCustomer")}
          </Button>
        </div>
      </div>

      {/* Search Section */}
      <Card className="mb-6 border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c]">
        <CardContent className="p-5">
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            {/* Search Bar */}
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-brand-champagne dark:text-white/40" />
                <input
                  type="text"
                  placeholder={t("admin.customers.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-4 pr-10 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent placeholder:text-brand-champagne dark:placeholder:text-brand-champagne"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              {/* Marketing consent filter — view only, does not change stored data */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-[#211f1c] dark:text-white/80 whitespace-nowrap">
                  {t("admin.customers.marketingConsent")}:
                </label>
                <select
                  value={marketingConsentFilter}
                  onChange={(e) => setMarketingConsentFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent"
                >
                  <option value="all">{t("admin.customers.all")}</option>
                  <option value="yes">{t("admin.customers.marketingConsentYes")}</option>
                  <option value="no">{t("admin.customers.marketingConsentNo")}</option>
                </select>
              </div>
              {/* Certification Filter */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-[#211f1c] dark:text-white/80 whitespace-nowrap">
                  {t("admin.customers.certification")}:
                </label>
                <select
                  value={certificationFilter}
                  onChange={(e) => setCertificationFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent"
                >
                  <option value="all">{t("admin.customers.all")}</option>
                  <option value="pending">{t("admin.customers.pendingApproval")}</option>
                  <option value="approved">{t("admin.customers.approved")}</option>
                </select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Customers Table — slim list; detail lives in the customer fiche */}
      <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] table-fixed">
              <thead>
                <tr className="border-b border-brand-champagne/15 bg-[#f7f5f2]/80 dark:border-white/10 dark:bg-white/[0.03]">
                  <th className="w-[40%] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    {t("admin.customers.colName")}
                  </th>
                  <th className="w-[22%] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80">
                    {t("admin.customers.accountStatus")}
                  </th>
                  <th
                    className={`${ADMIN_COL_SECONDARY} w-[16%] px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80`}
                  >
                    {t("admin.customers.colOrders")}
                  </th>
                  <th className="w-[22%] px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#211f1c] dark:text-white/80 sticky right-0 bg-[#f7f5f2] dark:bg-white/[0.03] shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.12)]">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#211f1c] divide-y divide-brand-champagne/10 dark:divide-white/10">
                {paginatedCustomers.length === 0 ? (
                  <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-12 text-center text-brand-champagne dark:text-brand-champagne"
                      >
                        {t("admin.customers.noCustomers")}
                      </td>
                  </tr>
                ) : (
                  paginatedCustomers.map((customer) => {
                    const isBanned = isCustomerBanned(customer.email);
                    const isApproved =
                      customer.certificationStatus === "APPROVED" ||
                      (!customer.certificationStatus &&
                        !!customer.certification &&
                        !(customer.certification as { pending?: boolean }).pending);
                    const isPending =
                      customer.certificationStatus === "PENDING" ||
                      (!customer.certificationStatus &&
                        !!customer.certificationId &&
                        !!customer.certificateUrl &&
                        !isApproved);
                    return (
                    <tr
                      key={customer.id}
                      className={cn(
                        isBanned && "bg-red-50/60 dark:bg-red-950/20"
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`relative flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg text-sm font-semibold text-white ${getAvatarColor(
                              customer.id
                            )}`}
                          >
                            {getInitials(customer.name, customer.email)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#211f1c] dark:text-white">
                              {customer.name || customer.email.split("@")[0]}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-brand-champagne">
                              {customer.email}
                            </p>
                            {isBanned ? (
                              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-800 dark:bg-red-900/30 dark:text-red-400">
                                <Ban className="h-3 w-3" />
                                {t("admin.customers.banned")}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1.5">
                          {isPending ? (
                            <>
                              <span className="inline-flex items-center rounded-full border border-pink-900/30 bg-brand-sweet-bianca/40 px-2.5 py-0.5 text-xs font-medium text-pink-900 dark:border-brand-sweet-bianca/30 dark:bg-brand-sweet-bianca/10 dark:text-brand-sweet-bianca">
                                {t("admin.customers.pendingReview")}
                              </span>
                              {customer.certification?.name ? (
                                <span className="text-[11px] text-brand-champagne">
                                  {customer.certification.name}
                                </span>
                              ) : null}
                              <div className="mt-0.5 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleUpdateCertification(
                                      customer.id,
                                      customer.certificationId!
                                    );
                                  }}
                                  className="text-[11px] font-medium text-pink-900 hover:underline dark:text-brand-sweet-bianca"
                                >
                                  {t("admin.customers.approve")}
                                </button>
                                <span className="text-brand-champagne/40">·</span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setRejectModalCustomer(customer);
                                  }}
                                  className="text-[11px] font-medium text-brand-champagne hover:text-[#211f1c] hover:underline dark:hover:text-white"
                                >
                                  {t("admin.customers.reject")}
                                </button>
                              </div>
                            </>
                          ) : isApproved && customer.certification ? (
                            <span className="inline-flex items-center rounded-full bg-pink-900 px-2.5 py-0.5 text-xs font-medium text-white">
                              {customer.certification.name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-brand-champagne/30 px-2.5 py-0.5 text-xs font-medium text-brand-champagne">
                              {t("admin.customers.statusActive")}
                            </span>
                          )}
                          {hasDownloadableCertificate(customer.certificateUrl) ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-brand-champagne">
                              <FileText className="h-3 w-3" />
                              {t("admin.customers.certificate")}
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td className={`${ADMIN_COL_SECONDARY} whitespace-nowrap px-4 py-3`}>
                        <p className="text-sm font-medium text-[#211f1c] dark:text-white">
                          {customer.orderCount.toLocaleString()}
                        </p>
                        <p className="text-xs text-brand-champagne">
                          {formatPrice(customer.totalSpent)}
                        </p>
                      </td>

                      <td className="sticky right-0 whitespace-nowrap bg-white px-4 py-3 text-right shadow-[-6px_0_8px_-6px_rgba(0,0,0,0.08)] dark:bg-[#211f1c]">
                        <AdminRowActions
                          className="inline-flex justify-end"
                          menuLabel={t("common.actions")}
                          actions={[
                            {
                              id: "view",
                              label: t("admin.customers.viewDetails"),
                              icon: <Eye className="h-3.5 w-3.5" />,
                              iconOnly: true,
                              onClick: () => handleViewDetails(customer),
                            },
                            {
                              id: "edit",
                              label: t("common.edit"),
                              icon: <Pencil className="h-3.5 w-3.5" />,
                              iconOnly: true,
                              onClick: () => handleEdit(customer),
                            },
                            isBanned
                              ? {
                                  id: "unban",
                                  label: t("admin.customers.unbanUser"),
                                  icon: <CheckCircle2 className="h-3.5 w-3.5" />,
                                  iconOnly: true,
                                  disabled: isBanning,
                                  onClick: () => handleUnbanClick(customer),
                                }
                              : {
                                  id: "ban",
                                  label: t("admin.customers.banUser"),
                                  icon: <Ban className="h-3.5 w-3.5" />,
                                  iconOnly: true,
                                  variant: "destructive",
                                  onClick: () => handleBanClick(customer),
                                },
                            {
                              id: "delete",
                              label: t("common.delete"),
                              icon: <Trash2 className="h-3.5 w-3.5" />,
                              iconOnly: true,
                              variant: "destructive",
                              onClick: () => handleDeleteClick(customer),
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
          {filteredCustomers.length > 0 && (
            <div className="px-6 py-4 border-t border-brand-champagne/15 dark:border-white/10">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="text-sm text-brand-champagne dark:text-brand-champagne">
                  {t("common.showing")} {entriesPerPage} {t("common.results")}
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

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-md">
            <CardContent className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
                  {t("admin.customers.addNewCustomer")}
                </h2>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setError("");
                    setFormData({
                      name: "",
                      email: "",
                      phone: "",
                      password: "",
                      confirmPassword: "",
                      marketingConsent: false,
                      certificationId: null,
                    });
                  }}
                  className="text-brand-champagne hover:text-brand-champagne dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
                  {error}
                </div>
              )}

              <form onSubmit={handleAddCustomer} className="space-y-4">
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("common.name")} *
                  </label>
                  <Input
                    id="name"
                    type="text"
                    placeholder={t("admin.customers.customerName")}
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("common.email")} *
                  </label>
                  <Input
                    id="email"
                    type="email"
                    placeholder={t("admin.customers.emailPlaceholder")}
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.phone")} *
                  </label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+351 9xx xxx xxx"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    className="w-full"
                    required
                  />
                </div>

                <div className="flex items-start gap-2">
                  <input
                    id="marketingConsent"
                    type="checkbox"
                    checked={formData.marketingConsent}
                    onChange={(e) =>
                      setFormData({ ...formData, marketingConsent: e.target.checked })
                    }
                    className="mt-1 h-4 w-4"
                  />
                  <label
                    htmlFor="marketingConsent"
                    className="text-sm text-[#211f1c] dark:text-white/80"
                  >
                    {t("admin.customers.marketingConsentCheckbox")}
                  </label>
                </div>

                <div>
                  <label
                    htmlFor="certification"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.colCertification")}
                  </label>
                  <select
                    id="certification"
                    value={formData.certificationId || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        certificationId: e.target.value || null,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent"
                  >
                    <option value="">{t("admin.customers.none")}</option>
                    {certifications.map((cert) => (
                      <option key={cert.id} value={cert.id}>
                        {cert.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.password")} *
                  </label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder={t("admin.customers.enterPassword")}
                      value={formData.password}
                      onChange={(e) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      className="w-full pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-brand-champagne dark:text-white/40 hover:text-brand-champagne dark:hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.confirmPassword")} *
                  </label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder={t("admin.customers.confirmPassword")}
                      value={formData.confirmPassword}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          confirmPassword: e.target.value,
                        })
                      }
                      className="w-full pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-brand-champagne dark:text-white/40 hover:text-brand-champagne dark:hover:text-white"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <Button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      setError("");
                      setFormData({
                        name: "",
                        email: "",
                        phone: "",
                        password: "",
                        confirmPassword: "",
                        marketingConsent: false,
                        certificationId: null,
                      });
                    }}
                    className="flex-1 bg-[#f4f0eb] hover:bg-brand-champagne/30 text-[#211f1c] dark:bg-white/10 dark:hover:bg-brand-champagne dark:text-white"
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 bg-brand-black text-white hover:bg-pink-900 text-white"
                  >
                    {isSubmitting ? t("common.creating") : t("admin.customers.createCustomer")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Customer Details Modal */}
      {showDetailsModal &&
        selectedCustomer &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <button
              type="button"
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
              aria-label={t("common.close")}
              onClick={() => {
                setShowDetailsModal(false);
                setSelectedCustomer(null);
              }}
            />
            <div className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-brand-champagne/25 bg-white shadow-[0_20px_55px_rgba(43,38,32,0.18)] dark:border-white/10 dark:bg-[#211f1c]">
              <div className="flex shrink-0 items-start justify-between gap-4 border-b border-brand-champagne/15 bg-white px-5 py-4 dark:border-white/10 dark:bg-[#211f1c]">
                <div className="flex min-w-0 items-center gap-4">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg text-lg font-semibold text-white ${getAvatarColor(
                      selectedCustomer.id
                    )}`}
                  >
                    {getInitials(selectedCustomer.name, selectedCustomer.email)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-semibold text-[#211f1c] dark:text-white">
                      {selectedCustomer.name ||
                        selectedCustomer.email.split("@")[0]}
                    </h2>
                    <p className="truncate text-sm text-brand-champagne">
                      {selectedCustomer.email}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-brand-champagne/80">
                      {t("admin.customers.customerIdLabel")} {selectedCustomer.id}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      try {
                        const res = await fetch(
                          "/api/admin/crm/people/ensure-user",
                          {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              userId: selectedCustomer.id,
                            }),
                          }
                        );
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok || !data?.id) {
                          toast(
                            data.error || t("crm.errors.save"),
                            "error"
                          );
                          return;
                        }
                        window.location.href = `/admin/crm/people/${data.id}`;
                      } catch {
                        toast(t("crm.errors.save"), "error");
                      }
                    }}
                  >
                    {t("crm.openInCrm")}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDetailsModal(false);
                      setSelectedCustomer(null);
                    }}
                    className="rounded-full p-1.5 text-brand-champagne transition-colors hover:bg-[#f7f5f2] hover:text-[#211f1c] dark:hover:bg-white/10 dark:hover:text-white"
                    aria-label={t("common.close")}
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto bg-[#f7f5f2]/40 px-5 py-4 dark:bg-black/20">
                {isLoadingDetails ? (
                  <p className="text-sm text-brand-champagne">
                    {t("admin.customers.loadingFiche")}
                  </p>
                ) : null}

                <section className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
                  <h3 className="mb-3 text-sm font-semibold text-[#211f1c] dark:text-white">
                    {t("admin.customers.sectionProfile")}
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("common.name")}
                      </p>
                      <p className="text-sm text-[#211f1c] dark:text-white">
                        {selectedCustomer.name || t("admin.customers.notProvided")}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("common.email")}
                      </p>
                      <p className="text-sm text-[#211f1c] dark:text-white">
                        {selectedCustomer.email}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.colPhone")}
                      </p>
                      <p className="text-sm text-[#211f1c] dark:text-white">
                        {selectedCustomer.phone || t("admin.customers.notProvided")}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.marketingConsent")}
                      </p>
                      <p className="text-sm text-[#211f1c] dark:text-white">
                        {selectedCustomer.marketingConsent
                          ? t("common.yes")
                          : t("common.no")}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.role")}
                      </p>
                      <p className="text-sm text-[#211f1c] dark:text-white">
                        {selectedCustomer.role}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.accountCreated")}
                      </p>
                      <p className="text-sm text-[#211f1c] dark:text-white">
                        {new Date(selectedCustomer.createdAt).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
                  <h3 className="mb-3 text-sm font-semibold text-[#211f1c] dark:text-white">
                    {t("admin.customers.sectionCommerce")}
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.colSpent")}
                      </p>
                      <p className="text-base font-semibold text-[#211f1c] dark:text-white">
                        {formatPrice(selectedCustomer.totalSpent)}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.totalOrders")}
                      </p>
                      <p className="text-base font-semibold text-[#211f1c] dark:text-white">
                        {selectedCustomer.orderCount.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.averageOrderValue")}
                      </p>
                      <p className="text-base font-semibold text-[#211f1c] dark:text-white">
                        {selectedCustomer.orderCount > 0
                          ? formatPrice(
                              selectedCustomer.totalSpent /
                                selectedCustomer.orderCount
                            )
                          : t("admin.customers.notProvided")}
                      </p>
                    </div>
                  </div>
                </section>

                <section className="rounded-md border border-brand-champagne/20 bg-white p-4 dark:border-white/10 dark:bg-[#211f1c]">
                  <h3 className="mb-3 text-sm font-semibold text-[#211f1c] dark:text-white">
                    {t("admin.customers.sectionCertification")}
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-brand-champagne">
                        {t("admin.customers.colCertification")}
                      </p>
                      <select
                        value={selectedCustomer.certification?.id || ""}
                        onChange={(e) => {
                          const newCertificationId = e.target.value || null;
                          void handleUpdateCertification(
                            selectedCustomer.id,
                            newCertificationId
                          );
                        }}
                        disabled={isUpdatingCertification}
                        className="w-full rounded-md border border-brand-champagne/25 bg-white px-3 py-2 text-sm text-[#211f1c] focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 dark:border-white/10 dark:bg-[#211f1c] dark:text-white"
                      >
                        <option value="">{t("admin.customers.none")}</option>
                        {certifications.map((cert) => (
                          <option key={cert.id} value={cert.id}>
                            {cert.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(() => {
                      const pending =
                        selectedCustomer.certificationStatus === "PENDING" ||
                        (!selectedCustomer.certificationStatus &&
                          !!(selectedCustomer.certification as { pending?: boolean } | null)
                            ?.pending);
                      if (!pending) return null;
                      return (
                        <div className="flex flex-wrap items-center gap-3 rounded-md border border-pink-900/20 bg-brand-sweet-bianca/30 px-3 py-2.5 dark:border-brand-sweet-bianca/20 dark:bg-brand-sweet-bianca/10">
                          <span className="text-xs font-medium text-pink-900 dark:text-brand-sweet-bianca">
                            {t("admin.customers.pendingReview")}
                          </span>
                          <div className="ml-auto flex gap-2">
                            <Button
                              onClick={() => {
                                const certId =
                                  selectedCustomer.certificationId ||
                                  selectedCustomer.certification?.id ||
                                  null;
                                if (!certId) {
                                  toast(
                                    t("admin.customers.certUpdateFailed"),
                                    "error"
                                  );
                                  return;
                                }
                                void handleUpdateCertification(
                                  selectedCustomer.id,
                                  certId
                                );
                              }}
                              disabled={isUpdatingCertification}
                              size="sm"
                              className="bg-pink-900 text-white hover:bg-pink-950"
                            >
                              <Check className="mr-1.5 h-3.5 w-3.5" />
                              {t("admin.customers.approveCertification")}
                            </Button>
                            <Button
                              onClick={() =>
                                setRejectModalCustomer(selectedCustomer)
                              }
                              disabled={isUpdatingCertification}
                              size="sm"
                              variant="outline"
                            >
                              <X className="mr-1.5 h-3.5 w-3.5" />
                              {t("admin.customers.rejectApplication")}
                            </Button>
                          </div>
                        </div>
                      );
                    })()}

                    {hasDownloadableCertificate(
                      selectedCustomer.certificateUrl
                    ) ? (
                      <div className="space-y-3">
                        <div className="overflow-hidden rounded-md border border-brand-champagne/20 bg-[#f7f5f2]/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                          {(() => {
                            const url = selectedCustomer.certificateUrl!;
                            const isImage =
                              url.startsWith("data:image/") ||
                              /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url);
                            return isImage ? (
                            <img
                              src={url}
                              alt={t("admin.customers.certificate")}
                              className="mx-auto max-h-80 max-w-full rounded"
                            />
                            ) : (
                            <iframe
                              src={url}
                              className="min-h-[320px] w-full rounded border-0"
                              title={t("admin.customers.certificatePdf")}
                            />
                            );
                          })()}
                        </div>
                        <Button
                          onClick={() =>
                            handleDownloadCertificate(
                              selectedCustomer.id,
                              selectedCustomer.certificateUrl
                            )
                          }
                          size="sm"
                          className="bg-pink-900 text-white hover:bg-pink-950"
                        >
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                          {t("admin.customers.downloadCertificate")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </section>

                {!isLoadingDetails ? (
                  <CustomerFicheSections
                    t={t}
                    customerId={selectedCustomer.id}
                    shippingAddress={selectedCustomer.shippingAddress ?? null}
                    billingNif={selectedCustomer.billingNif ?? null}
                    billingAddress={selectedCustomer.billingAddress ?? null}
                    billingPostalCode={
                      selectedCustomer.billingPostalCode ?? null
                    }
                    adminNotes={selectedCustomer.adminNotes ?? null}
                    orders={selectedCustomer.orders || []}
                    chatThreads={selectedCustomer.chatThreads || []}
                    onNotesSaved={(notes) =>
                      setSelectedCustomer((prev) =>
                        prev ? { ...prev, adminNotes: notes } : prev
                      )
                    }
                  />
                ) : null}
              </div>

              <div className="flex shrink-0 justify-end border-t border-brand-champagne/15 bg-white px-5 py-3 dark:border-white/10 dark:bg-[#211f1c]">
                <Button
                  onClick={() => {
                    setShowDetailsModal(false);
                    setSelectedCustomer(null);
                  }}
                  variant="outline"
                >
                  {t("common.close")}
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Edit Customer Modal */}
      {showEditModal && selectedCustomer && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-md">
            <CardContent className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
                  {t("admin.customers.editCustomer")}
                </h2>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedCustomer(null);
                    setError("");
                    setEditFormData({
                      name: "",
                      email: "",
                      password: "",
                      confirmPassword: "",
                      certificationId: null,
                    });
                  }}
                  className="text-brand-champagne hover:text-brand-champagne dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
                  {error}
                </div>
              )}

              <form onSubmit={handleUpdateCustomer} className="space-y-4">
                <div>
                  <label
                    htmlFor="edit-name"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("common.name")} *
                  </label>
                  <Input
                    id="edit-name"
                    type="text"
                    placeholder={t("admin.customers.customerName")}
                    value={editFormData.name}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, name: e.target.value })
                    }
                    className="w-full"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-email"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("common.email")} *
                  </label>
                  <Input
                    id="edit-email"
                    type="email"
                    placeholder={t("admin.customers.emailPlaceholder")}
                    value={editFormData.email}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, email: e.target.value })
                    }
                    className="w-full"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="edit-certification"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.colCertification")}
                  </label>
                  <select
                    id="edit-certification"
                    value={editFormData.certificationId || ""}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        certificationId: e.target.value || null,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-sweet-bianca/80 focus:border-transparent"
                  >
                    <option value="">{t("admin.customers.none")}</option>
                    {certifications.map((cert) => (
                      <option key={cert.id} value={cert.id}>
                        {cert.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-password"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.newPasswordLeaveBlank")}
                  </label>
                  <div className="relative">
                    <Input
                      id="edit-password"
                      type={showEditPassword ? "text" : "password"}
                      placeholder={t("admin.customers.enterNewPassword")}
                      value={editFormData.password}
                      onChange={(e) =>
                        setEditFormData({ ...editFormData, password: e.target.value })
                      }
                      className="w-full pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword(!showEditPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-brand-champagne dark:text-white/40 hover:text-brand-champagne dark:hover:text-white"
                    >
                      {showEditPassword ? (
                        <EyeOff className="h-5 w-5" />
                      ) : (
                        <Eye className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>

                {editFormData.password && (
                  <div>
                    <label
                      htmlFor="edit-confirmPassword"
                      className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                    >
                      {t("admin.customers.confirmNewPassword")}
                    </label>
                    <div className="relative">
                      <Input
                        id="edit-confirmPassword"
                        type={showEditConfirmPassword ? "text" : "password"}
                        placeholder={t("admin.customers.confirmNewPassword")}
                        value={editFormData.confirmPassword}
                        onChange={(e) =>
                          setEditFormData({
                            ...editFormData,
                            confirmPassword: e.target.value,
                          })
                        }
                        className="w-full pr-10"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowEditConfirmPassword(!showEditConfirmPassword)
                        }
                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-brand-champagne dark:text-white/40 hover:text-brand-champagne dark:hover:text-white"
                      >
                        {showEditConfirmPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-4">
                  <Button
                    type="button"
                    onClick={() => {
                      setShowEditModal(false);
                      setSelectedCustomer(null);
                      setError("");
                      setEditFormData({
                        name: "",
                        email: "",
                        password: "",
                        confirmPassword: "",
                        certificationId: null,
                      });
                    }}
                    className="flex-1 bg-[#f4f0eb] hover:bg-brand-champagne/30 text-[#211f1c] dark:bg-white/10 dark:hover:bg-brand-champagne dark:text-white"
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 bg-brand-black text-white hover:bg-pink-900 text-white"
                  >
                    {isSubmitting ? t("common.updating") : t("admin.customers.editCustomer")}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && customerToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-md">
            <CardContent className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
                  {t("admin.customers.deleteCustomer")}
                </h2>
                <button
                  onClick={() => {
                    setShowDeleteModal(false);
                    setCustomerToDelete(null);
                    setError("");
                  }}
                  className="text-brand-champagne hover:text-brand-champagne dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
                  {error}
                </div>
              )}

              <div className="mb-6">
                <p className="text-[#211f1c] dark:text-white/80 mb-4">
                  {t("admin.customers.deleteConfirmLong")}
                </p>
                <div className="bg-[#f7f5f2] dark:bg-white/[0.03] p-4 rounded-lg">
                  <p className="font-semibold text-[#211f1c] dark:text-white">
                    {customerToDelete.name || customerToDelete.email.split("@")[0]}
                  </p>
                  <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                    {customerToDelete.email}
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  onClick={() => {
                    setShowDeleteModal(false);
                    setCustomerToDelete(null);
                    setError("");
                  }}
                  className="flex-1 bg-[#f4f0eb] hover:bg-brand-champagne/30 text-[#211f1c] dark:bg-white/10 dark:hover:bg-brand-champagne dark:text-white"
                  disabled={isDeleting}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="button"
                  onClick={handleDeleteCustomer}
                  disabled={isDeleting}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  {isDeleting ? t("common.deleting") : t("admin.customers.deleteCustomer")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ban Customer Modal */}
      {showBanModal && customerToBan && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="border-brand-champagne/20 bg-white shadow-[0_10px_30px_rgba(43,38,32,0.04)] dark:border-white/10 dark:bg-[#211f1c] w-full max-w-md">
            <CardContent className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-semibold tracking-tight text-[#211f1c] dark:text-white sm:text-3xl">
                  {t("admin.customers.banCustomer")}
                </h2>
                <button
                  onClick={() => {
                    setShowBanModal(false);
                    setCustomerToBan(null);
                    setBanReason("");
                    setError("");
                  }}
                  className="text-brand-champagne hover:text-brand-champagne dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-md">
                  {error}
                </div>
              )}

              <div className="mb-6">
                <p className="text-[#211f1c] dark:text-white/80 mb-4">
                  {t("admin.customers.banConfirmLong")}
                </p>
                <div className="bg-[#f7f5f2] dark:bg-white/[0.03] p-4 rounded-lg mb-4">
                  <p className="font-semibold text-[#211f1c] dark:text-white">
                    {customerToBan.name || customerToBan.email.split("@")[0]}
                  </p>
                  <p className="text-sm text-brand-champagne dark:text-brand-champagne">
                    {customerToBan.email}
                  </p>
                </div>
                <div>
                  <label
                    htmlFor="ban-reason"
                    className="block text-sm font-medium text-[#211f1c] dark:text-white/80 mb-2"
                  >
                    {t("admin.customers.banReasonOptional")}
                  </label>
                  <textarea
                    id="ban-reason"
                    placeholder={t("admin.customers.banReasonPlaceholder")}
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-brand-champagne/25 dark:border-white/10 bg-white dark:bg-[#211f1c] text-[#211f1c] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
                    rows={3}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  onClick={() => {
                    setShowBanModal(false);
                    setCustomerToBan(null);
                    setBanReason("");
                    setError("");
                  }}
                  className="flex-1 bg-[#f4f0eb] hover:bg-brand-champagne/30 text-[#211f1c] dark:bg-white/10 dark:hover:bg-brand-champagne dark:text-white"
                  disabled={isBanning}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  type="button"
                  onClick={handleConfirmBan}
                  disabled={isBanning}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  {isBanning ? t("admin.customers.banning") : t("admin.customers.banCustomer")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <RejectionModal
        isOpen={!!rejectModalCustomer}
        onClose={() => setRejectModalCustomer(null)}
        onConfirm={handleRejectCertification}
        title={t("admin.customers.refuseCertificationTitle")}
        reasonLabel={t("admin.customers.refuseCertificationReasonLabel")}
        placeholder={t("admin.customers.refuseCertificationPlaceholder")}
        confirmLabel={t("admin.customers.refuseCertificationConfirm")}
        confirmingLabel={t("admin.customers.refuseCertificationConfirming")}
        helpText={t("admin.customers.refuseCertificationHelp")}
        emptyError={t("admin.customers.refuseCertificationEmptyError")}
        overlayClassName="z-[220]"
      />
    </div>
  );
}

