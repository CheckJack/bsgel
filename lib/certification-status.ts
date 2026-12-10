/**
 * Explicit professional certification review state.
 * Prefer User.certificationStatus — never infer solely from certificateUrl.
 */

export type CertificationStatusValue =
  | "NONE"
  | "PENDING"
  | "APPROVED"
  | "REJECTED";

export type CertificationStatusFields = {
  certificationStatus?: CertificationStatusValue | null;
  certificateUrl?: string | null;
  certificationId?: string | null;
  certificationRejectionReason?: string | null;
  certification?: { isSystem?: boolean | null; [key: string]: unknown } | null;
};

export function isDownloadableCertificate(
  certificateUrl: string | null | undefined
): boolean {
  const url = certificateUrl?.trim() || "";
  return Boolean(url) && url !== "PENDING_REVIEW";
}

/** True when an uploaded file exists for admin download (including after approve/refuse). */
export function hasStoredCertificate(
  certificateUrl: string | null | undefined
): boolean {
  return isDownloadableCertificate(certificateUrl);
}

/**
 * Resolve status from the explicit column, with a legacy fallback for
 * partially migrated rows (should be rare after migrate deploy).
 */
export function resolveCertificationStatus(
  user: CertificationStatusFields
): CertificationStatusValue {
  const explicit = user.certificationStatus;
  if (
    explicit === "NONE" ||
    explicit === "PENDING" ||
    explicit === "APPROVED" ||
    explicit === "REJECTED"
  ) {
    return explicit;
  }

  // Legacy inference (pre-column only)
  if (
    typeof user.certificateUrl === "string" &&
    user.certificateUrl.trim() !== ""
  ) {
    return "PENDING";
  }
  if (
    user.certificationRejectionReason &&
    user.certificationRejectionReason.trim() !== ""
  ) {
    return "REJECTED";
  }
  if (user.certificationId && user.certification && !user.certification.isSystem) {
    return "APPROVED";
  }
  if (user.certificationId && user.certification === undefined) {
    // Relation not loaded — treat linked non-empty id cautiously as approved
    // only when no file/rejection (caller should load relation when possible).
    return "APPROVED";
  }
  return "NONE";
}

export function isCertificationPending(
  user: CertificationStatusFields
): boolean {
  return resolveCertificationStatus(user) === "PENDING";
}

export function isCertificationApproved(
  user: CertificationStatusFields
): boolean {
  return resolveCertificationStatus(user) === "APPROVED";
}

export function isCertificationRejected(
  user: CertificationStatusFields
): boolean {
  return resolveCertificationStatus(user) === "REJECTED";
}
