import DOMPurify from "isomorphic-dompurify";
import { emailLayout, escapeHtml } from "@/lib/email/layout";
import { sendEmail } from "@/lib/email/send";

const EMAIL_BODY_SANITIZE = {
  ALLOWED_TAGS: [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "h1",
    "h2",
    "h3",
    "h4",
    "ul",
    "ol",
    "li",
    "blockquote",
    "a",
    "span",
    "div",
  ],
  ALLOWED_ATTR: ["href", "target", "rel", "style"],
};

/** Tokens replaced per recipient. Case-insensitive. */
const NAME_TOKEN = /@(?:nome|name)\b/gi;

export function sanitizeAdminEmailHtml(html: string): string {
  return DOMPurify.sanitize(html || "", EMAIL_BODY_SANITIZE).trim();
}

function tidyGreetingAfterName(value: string): string {
  return value
    .replace(/\b(Olá|Ola|Hello|Hi)\s+,/gi, "$1,")
    .replace(/\s{2,}/g, " ");
}

export function personalizeAdminEmailHtml(
  html: string,
  name?: string | null
): string {
  const safeName = escapeHtml((name || "").trim());
  return tidyGreetingAfterName(html.replace(NAME_TOKEN, safeName || ""));
}

export function personalizeAdminEmailText(
  text: string,
  name?: string | null
): string {
  const plainName = (name || "").trim();
  return tidyGreetingAfterName(text.replace(NAME_TOKEN, plainName));
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function buildAdminComposedEmail(opts: {
  subject: string;
  bodyHtml: string;
  recipientName?: string | null;
}): { subject: string; html: string; text: string } {
  const sanitized = sanitizeAdminEmailHtml(opts.bodyHtml);
  const personalized = personalizeAdminEmailHtml(sanitized, opts.recipientName);
  const text = personalizeAdminEmailText(
    htmlToPlainText(sanitized),
    opts.recipientName
  );

  return {
    subject: opts.subject.trim(),
    html: emailLayout({
      title: opts.subject.trim(),
      preheader: text.slice(0, 120),
      bodyHtml: personalized,
    }),
    text,
  };
}

export async function sendAdminComposedEmail(opts: {
  to: string;
  subject: string;
  bodyHtml: string;
  recipientName?: string | null;
}): Promise<boolean> {
  const built = buildAdminComposedEmail(opts);
  if (!built.subject || !sanitizeAdminEmailHtml(opts.bodyHtml)) {
    return false;
  }
  return sendEmail({
    to: opts.to,
    subject: built.subject,
    html: built.html,
    text: built.text,
    disableClickTracking: true,
  });
}
