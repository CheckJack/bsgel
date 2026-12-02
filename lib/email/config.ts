/** Shared email / cron configuration from env. */

/** True when Brevo API or SMTP credentials are present. */
export function isEmailConfigured(): boolean {
  if (process.env.BREVO_API_KEY?.trim()) return true;
  const user = process.env.BREVO_SMTP_LOGIN || process.env.SMTP_USER;
  const pass = process.env.BREVO_SMTP_KEY || process.env.SMTP_PASS;
  return Boolean(user && pass);
}

/** Server/auth origin (NextAuth callbacks). */
export const APP_URL = (
  process.env.NEXTAUTH_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

/** Public shop origin for email footers and CTAs (must match the live site). */
function resolvePublicSiteUrl(): string {
  return (
    process.env.EMAIL_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXTAUTH_URL?.trim() ||
    "https://biosculpture.pt"
  ).replace(/\/$/, "");
}

/** Brand URL shown in email footers. */
export const EMAIL_BRAND_URL = resolvePublicSiteUrl();

/** Absolute origin for links in transactional emails. */
export const SITE_URL = resolvePublicSiteUrl();

/** Build absolute URL for email buttons and deep links. */
export function emailPath(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}

export const CRON_SECRET = process.env.CRON_SECRET || "";

/** Days after delivery / training completion before sending review request. */
export const REVIEW_DELAY_DAYS = Number(process.env.REVIEW_DELAY_DAYS || 4);

/** Days of cart inactivity before abandonment email. */
export const ABANDONMENT_DAYS = Number(process.env.ABANDONMENT_DAYS || 5);

/** Email verification code lifetime. */
export const CODE_TTL_MINUTES = Number(process.env.CODE_TTL_MINUTES || 30);

/** Password reset token lifetime. */
export const RESET_TTL_HOURS = Number(process.env.RESET_TTL_HOURS || 1);

/** Days before unpaid MB Way / bank transfer orders expire and stock is restored. */
export const OFFLINE_PAYMENT_EXPIRY_DAYS = Number(
  process.env.OFFLINE_PAYMENT_EXPIRY_DAYS || 5
);

/**
 * Only auto-expire offline unpaid orders created at/after this ISO timestamp.
 * Orders placed before are grandfathered (admin handles manually). Empty = no cutoff.
 */
export const OFFLINE_PAYMENT_EXPIRY_SINCE = (
  process.env.OFFLINE_PAYMENT_EXPIRY_SINCE || ""
).trim();

/** Re-send cart abandonment at most once per this many days. */
export const ABANDONMENT_RESEND_DAYS = Number(process.env.ABANDONMENT_RESEND_DAYS || 30);

/** Single inbox for new-order admin alerts (not every ADMIN user). */
export const ADMIN_ORDER_EMAIL = (
  process.env.ADMIN_ORDER_EMAIL ||
  "info.biosculptureportugal@gmail.com"
).trim();

/** Inbox for contact-form submissions (defaults to same ops Gmail). */
export const CONTACT_INBOX_EMAIL = (
  process.env.CONTACT_INBOX_EMAIL ||
  process.env.ADMIN_ORDER_EMAIL ||
  "info.biosculptureportugal@gmail.com"
).trim();

/** Public-facing support address shown on the site (mailto / footer). */
export const PUBLIC_CONTACT_EMAIL = (
  process.env.PUBLIC_CONTACT_EMAIL ||
  "info@biosculpture.pt"
).trim();
