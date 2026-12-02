"use client";

export const dynamic = "force-dynamic";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Loader2,
  Shield,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils";
import { ChangeCertificationModal } from "@/components/dashboard/change-certification-modal";
import { WarningModal } from "@/components/dashboard/warning-modal";

const CERT_UPLOAD_OPEN_KEY = "bsgel:cert-upload-open";

type AccountStatusPayload = {
  type: "professional" | "final_client" | "customer";
  status: "pending" | "approved" | "rejected" | "active";
  isPending: boolean;
  isApproved: boolean;
  isRejected: boolean;
  isFinalClient: boolean;
  certification: { id: string; name: string; isSystem: boolean } | null;
  pendingCertificationName: string | null;
  certificateUploaded: boolean;
  rejectionReason: string | null;
  rejectedAt: string | null;
  rejectedCertificationName: string | null;
  createdAt: string;
  updatedAt: string;
};

export default function AccountStatusPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const { t, language } = useLanguage();
  const [isLoading, setIsLoading] = useState(true);
  const [accountStatus, setAccountStatus] = useState<AccountStatusPayload | null>(null);
  const [certificationId, setCertificationId] = useState<string | null>(null);
  const [isChangeOpen, setIsChangeOpen] = useState(false);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const hasLoadedRef = useRef(false);
  const userId = session?.user?.id;

  // Restore upload modal after Android remount (camera / file picker).
  useEffect(() => {
    try {
      if (sessionStorage.getItem(CERT_UPLOAD_OPEN_KEY) === "1") {
        setIsChangeOpen(true);
      }
    } catch {
      /* private mode */
    }
  }, []);

  const persistUploadOpen = (open: boolean) => {
    try {
      if (open) sessionStorage.setItem(CERT_UPLOAD_OPEN_KEY, "1");
      else sessionStorage.removeItem(CERT_UPLOAD_OPEN_KEY);
    } catch {
      /* ignore */
    }
  };

  const openChangeModal = () => {
    persistUploadOpen(true);
    setIsChangeOpen(true);
  };

  const closeChangeModal = () => {
    persistUploadOpen(false);
    setIsChangeOpen(false);
  };

  const loadStatus = async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    try {
      // Never blank the page on silent refresh — that unmounts the upload modal on Android.
      if (!silent) setIsLoading(true);
      const res = await fetch("/api/users/profile");
      if (!res.ok) {
        if (!silent) {
          toast(t("clientPanel.dashboard.accountStatusPage.loadFailed"), "error");
        }
        return;
      }
      const data = await res.json();
      setAccountStatus(data.user?.accountStatus || null);
      setCertificationId(data.user?.certificationId || null);
      hasLoadedRef.current = true;
    } catch {
      if (!silent) {
        toast(t("clientPanel.dashboard.accountStatusPage.loadFailed"), "error");
      }
    } finally {
      if (!silent) setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.push("/login?callbackUrl=/dashboard/account-status");
      return;
    }
    if (authStatus === "authenticated" && userId) {
      void loadStatus({ silent: hasLoadedRef.current });
    }
    // Depend on stable user id — not the whole session object (refetch on focus would remount UI).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, authStatus, router]);

  const formatDate = (value?: string | null) => {
    if (!value) return "—";
    try {
      return new Date(value).toLocaleDateString(language === "pt" ? "pt-PT" : "en-GB", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const typeLabel = () => {
    if (!accountStatus) return "—";
    if (accountStatus.type === "professional") {
      return t("clientPanel.dashboard.accountStatusPage.typeProfessional");
    }
    if (accountStatus.type === "final_client") {
      return t("clientPanel.dashboard.accountStatusPage.typeFinalClient");
    }
    return t("clientPanel.dashboard.accountStatusPage.typeCustomer");
  };

  const statusLabel = () => {
    if (!accountStatus) return "—";
    switch (accountStatus.status) {
      case "pending":
        return t("clientPanel.dashboard.accountStatusPage.statusPending");
      case "approved":
        return t("clientPanel.dashboard.accountStatusPage.statusApproved");
      case "rejected":
        return t("clientPanel.dashboard.accountStatusPage.statusRejected");
      default:
        return t("clientPanel.dashboard.accountStatusPage.statusActive");
    }
  };

  const certName =
    accountStatus?.certification?.name ||
    accountStatus?.pendingCertificationName ||
    accountStatus?.rejectedCertificationName ||
    t("clientPanel.dashboard.accountStatusPage.none");

  const openUploadFlow = () => {
    if (accountStatus?.isApproved) {
      setIsWarningOpen(true);
      return;
    }
    openChangeModal();
  };

  const onUploadSuccess = () => {
    persistUploadOpen(false);
    toast(t("clientPanel.dashboard.accountStatusPage.submittedSuccess"), "success");
    void loadStatus({ silent: true });
  };

  const uploadButtons = accountStatus ? (
    <div className="flex flex-wrap gap-3">
      {(accountStatus.isRejected ||
        accountStatus.type === "customer" ||
        accountStatus.type === "final_client") &&
        !accountStatus.isPending &&
        !accountStatus.isApproved && (
          <Button type="button" onClick={openUploadFlow} className="gap-2">
            <Upload className="h-4 w-4" />
            {accountStatus.isRejected
              ? t("clientPanel.dashboard.accountStatusPage.reupload")
              : t("clientPanel.dashboard.accountStatusPage.submitProfessional")}
          </Button>
        )}
      {(accountStatus.isPending || accountStatus.isApproved) && (
        <Button type="button" variant="outline" onClick={openUploadFlow} className="gap-2">
          <Upload className="h-4 w-4" />
          {accountStatus.isApproved
            ? t("clientPanel.dashboard.accountStatusPage.changeCertification")
            : t("clientPanel.dashboard.accountStatusPage.reupload")}
        </Button>
      )}
    </div>
  ) : null;

  // Only block the whole page on the first load — keep modal mounted on later refreshes.
  if (authStatus === "loading" || (isLoading && !accountStatus)) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-black/30" />
      </div>
    );
  }

  if (!accountStatus) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-brand-black">
          {t("clientPanel.dashboard.accountStatusPage.title")}
        </h1>
        <p className="text-sm text-brand-black/60">
          {t("clientPanel.dashboard.accountStatusPage.loadFailed")}
        </p>
        <Button type="button" onClick={() => void loadStatus()}>
          {t("clientPanel.dashboard.accountStatusPage.tryAgain")}
        </Button>
      </div>
    );
  }

  const statusTone =
    accountStatus.status === "pending"
      ? "border-amber-200 bg-amber-50 text-amber-900"
      : accountStatus.status === "approved"
        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
        : accountStatus.status === "rejected"
          ? "border-red-200 bg-red-50 text-red-900"
          : "border-black/10 bg-black/[0.03] text-brand-black";

  const StatusIcon =
    accountStatus.status === "pending"
      ? Clock
      : accountStatus.status === "approved"
        ? CheckCircle2
        : accountStatus.status === "rejected"
          ? AlertCircle
          : BadgeCheck;

  return (
    <div className="space-y-8 max-lg:pb-[max(7.5rem,calc(env(safe-area-inset-bottom,0px)+6.5rem))]">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-brand-black sm:text-3xl">
          {t("clientPanel.dashboard.accountStatusPage.title")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-brand-black/60">
          {t("clientPanel.dashboard.accountStatusPage.description")}
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="border border-black/10 bg-white p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-black/45">
            {t("clientPanel.dashboard.accountStatusPage.accountType")}
          </p>
          <p className="mt-2 text-lg font-semibold text-brand-black">{typeLabel()}</p>
        </div>
        <div className="border border-black/10 bg-white p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-black/45">
            {t("clientPanel.dashboard.accountStatusPage.statusLabel")}
          </p>
          <div className={cn("mt-2 inline-flex items-center gap-2 border px-3 py-1.5 text-sm font-medium", statusTone)}>
            <StatusIcon className="h-4 w-4" />
            {statusLabel()}
          </div>
        </div>
        <div className="border border-black/10 bg-white p-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-black/45">
            {t("clientPanel.dashboard.accountStatusPage.certification")}
          </p>
          <p className="mt-2 text-lg font-semibold text-brand-black">{certName}</p>
        </div>
      </section>

      <section className={cn("border p-5 sm:p-6", statusTone)}>
        <div className="flex items-start gap-3">
          <StatusIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-2">
            {accountStatus.isPending && (
              <p className="text-sm leading-relaxed">
                {t("clientPanel.dashboard.accountStatusPage.pendingMessage")}
              </p>
            )}
            {accountStatus.isApproved && (
              <p className="text-sm leading-relaxed">
                {t("clientPanel.dashboard.accountStatusPage.approvedMessage")}
              </p>
            )}
            {accountStatus.isRejected && (
              <>
                <p className="text-sm leading-relaxed">
                  {t("clientPanel.dashboard.accountStatusPage.rejectedMessage")}
                </p>
                {accountStatus.rejectionReason && (
                  <div className="mt-3 border border-red-200/80 bg-white/70 p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-red-800/70">
                      {t("clientPanel.dashboard.accountStatusPage.rejectionReason")}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-red-950">
                      {accountStatus.rejectionReason}
                    </p>
                    {accountStatus.rejectedAt && (
                      <p className="mt-2 text-xs text-red-800/70">
                        {t("clientPanel.dashboard.accountStatusPage.rejectedOn")}:{" "}
                        {formatDate(accountStatus.rejectedAt)}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}
            {!accountStatus.isPending &&
              !accountStatus.isApproved &&
              !accountStatus.isRejected &&
              accountStatus.isFinalClient && (
                <p className="text-sm leading-relaxed">
                  {t("clientPanel.dashboard.accountStatusPage.finalClientMessage")}
                </p>
              )}
            {!accountStatus.isPending &&
              !accountStatus.isApproved &&
              !accountStatus.isRejected &&
              !accountStatus.isFinalClient && (
                <p className="text-sm leading-relaxed">
                  {t("clientPanel.dashboard.accountStatusPage.customerMessage")}
                </p>
              )}
          </div>
        </div>
      </section>

      {/* Above timeline so iPhone Safari toolbar does not cover the CTA */}
      {uploadButtons}

      <section className="border border-black/10 bg-white p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2">
          <Shield className="h-4 w-4 text-brand-black/50" />
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-brand-black/70">
            {t("clientPanel.dashboard.accountStatusPage.timeline")}
          </h2>
        </div>
        <ol className="space-y-4">
          <TimelineItem
            done
            label={t("clientPanel.dashboard.accountStatusPage.stepAccountCreated")}
            date={formatDate(accountStatus.createdAt)}
          />
          {(accountStatus.isPending ||
            accountStatus.isApproved ||
            accountStatus.certificateUploaded) && (
            <TimelineItem
              done
              label={t("clientPanel.dashboard.accountStatusPage.stepSubmitted")}
              date={formatDate(accountStatus.updatedAt)}
            />
          )}
          {accountStatus.isPending && (
            <TimelineItem
              pending
              label={t("clientPanel.dashboard.accountStatusPage.stepUnderReview")}
              date={formatDate(accountStatus.updatedAt)}
            />
          )}
          {accountStatus.isApproved && (
            <TimelineItem
              done
              label={t("clientPanel.dashboard.accountStatusPage.stepApproved")}
              date={formatDate(accountStatus.updatedAt)}
            />
          )}
          {accountStatus.isRejected && (
            <TimelineItem
              rejected
              label={t("clientPanel.dashboard.accountStatusPage.stepRejected")}
              date={formatDate(accountStatus.rejectedAt)}
            />
          )}
        </ol>
      </section>

      <WarningModal
        isOpen={isWarningOpen}
        onClose={() => setIsWarningOpen(false)}
        onConfirm={() => {
          setIsWarningOpen(false);
          openChangeModal();
        }}
        title={t("clientPanel.dashboard.warningModal.changeCertificationTitle")}
        message={t("clientPanel.dashboard.warningModal.changeCertificationMessage")}
      />

      <ChangeCertificationModal
        isOpen={isChangeOpen}
        onClose={closeChangeModal}
        onSuccess={onUploadSuccess}
        currentCertificationId={certificationId}
      />
    </div>
  );
}

function TimelineItem({
  label,
  date,
  done,
  pending,
  rejected,
}: {
  label: string;
  date: string;
  done?: boolean;
  pending?: boolean;
  rejected?: boolean;
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
          done && "border-emerald-300 bg-emerald-50 text-emerald-700",
          pending && "border-amber-300 bg-amber-50 text-amber-700",
          rejected && "border-red-300 bg-red-50 text-red-700",
          !done && !pending && !rejected && "border-black/15 text-brand-black/40"
        )}
      >
        {done ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : pending ? (
          <Clock className="h-3.5 w-3.5" />
        ) : rejected ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : (
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
        )}
      </span>
      <div>
        <p className="text-sm font-medium text-brand-black">{label}</p>
        <p className="text-xs text-brand-black/50">{date}</p>
      </div>
    </li>
  );
}
