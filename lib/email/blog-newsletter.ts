import fs from "fs";
import path from "path";
import {
  BLOG_EMAIL_LOGO_CID,
  emailButton,
  emailGreeting,
  emailLayout,
  escapeHtml,
} from "@/lib/email/layout";
import { emailPath, SITE_URL } from "@/lib/email/config";
import {
  buildInlineBlogHeroImage,
  type InlineEmailImage,
} from "@/lib/email/inline-images";

export type BlogNewsletterInput = {
  title: string;
  slug: string;
  excerpt?: string | null;
  image?: string | null;
  heroImage?: string | null;
  recipientName?: string | null;
  introHtml?: string | null;
  ctaLabel?: string;
  eyebrow?: string;
  /**
   * true = admin iframe preview (absolute HTTPS URL).
   * false/omit = real send (prefer CID when attachment is ready).
   */
  forPreview?: boolean;
  /** Pre-resolved hero (skip sharp per recipient in batch sends). */
  prebuiltHero?: Awaited<ReturnType<typeof buildInlineBlogHeroImage>>;
};

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/p>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function blogNewsletterExcerpt(
  excerpt: string | null | undefined,
  content: string | null | undefined,
  maxLen = 220
): string {
  const raw = (excerpt || "").trim() || stripHtml(content || "");
  if (!raw) return "";
  if (raw.length <= maxLen) return raw;
  return `${raw.slice(0, maxLen).trim()}…`;
}

/** BIO News–only logo (public/email-logo-blog.png). Order emails keep the default logo. */
export function getBlogNewsletterLogoAttachment(): InlineEmailImage | null {
  const file = path.join(process.cwd(), "public", "email-logo-blog.png");
  try {
    if (!fs.existsSync(file)) return null;
    return {
      filename: "bio-sculpture-blog-logo.png",
      content: fs.readFileSync(file),
      contentType: "image/png",
      cid: BLOG_EMAIL_LOGO_CID,
      contentDisposition: "inline",
    };
  } catch {
    return null;
  }
}

export async function buildBlogNewsletterEmail(input: BlogNewsletterInput): Promise<{
  subject: string;
  html: string;
  text: string;
  attachments: InlineEmailImage[];
  absoluteImageSrc: string | null;
}> {
  const title = (input.title || "").trim();
  const slug = (input.slug || "").trim();
  const articleUrl = emailPath(`/blog/${encodeURIComponent(slug)}`);
  const excerpt = (input.excerpt || "").trim();
  const eyebrow = (input.eyebrow || "Novo no BIO News").trim();
  const ctaLabel = (input.ctaLabel || "Ler artigo").trim();

  const hero =
    input.prebuiltHero ||
    (await buildInlineBlogHeroImage(input.heroImage || input.image || null));
  const imageSrc = input.forPreview
    ? hero.absoluteSrc || hero.cidSrc
    : hero.cidSrc || hero.absoluteSrc;

  const imageHtml = imageSrc
    ? `<div style="margin:0 0 20px;">
  <a href="${escapeHtml(articleUrl)}" style="display:block;text-decoration:none;">
    <img src="${escapeHtml(imageSrc)}" alt="${escapeHtml(title)}" width="496" style="display:block;width:100%;max-width:496px;height:auto;border:0;outline:none;border-radius:4px;" />
  </a>
</div>`
    : "";

  const intro =
    (input.introHtml || "").trim() ||
    `<p style="margin:0 0 16px;">${emailGreeting(input.recipientName)}</p>
<p style="margin:0 0 20px;">Temos um novo artigo no BIO News que pode interessar-lhe.</p>`;

  const bodyHtml = `
${intro}
<p style="margin:0 0 8px;font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#857D71;">${escapeHtml(eyebrow)}</p>
${imageHtml}
<h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;font-weight:normal;color:#1a1a1a;">${escapeHtml(title)}</h1>
${
  excerpt
    ? `<p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:#444;">${escapeHtml(excerpt)}</p>`
    : ""
}
${emailButton(articleUrl, ctaLabel)}
<p style="margin:8px 0 0;font-size:12px;color:#888;word-break:break-all;">
  <a href="${escapeHtml(articleUrl)}" style="color:#888;">${escapeHtml(articleUrl)}</a>
</p>
`.trim();

  const subject = title ? `BIO News: ${title}` : "Novo artigo no BIO News";
  const textParts = [
    stripHtml(emailGreeting(input.recipientName)),
    "",
    eyebrow,
    title,
    excerpt,
    "",
    `${ctaLabel}: ${articleUrl}`,
  ].filter((part) => part !== undefined && part !== null);

  const blogLogo = getBlogNewsletterLogoAttachment();
  const attachments: InlineEmailImage[] = [
    ...(blogLogo ? [blogLogo] : []),
    ...(hero.attachment ? [hero.attachment] : []),
  ];

  return {
    subject,
    html: emailLayout({
      title: subject,
      preheader: excerpt || title,
      bodyHtml,
      logoCid: BLOG_EMAIL_LOGO_CID,
      // Wide wordmark (~10:1) — compact header, slightly above 120
      logoWidth: 148,
      ...(input.forPreview
        ? { logoSrc: `${SITE_URL}/email-logo-blog.png` }
        : {}),
    }),
    text: textParts.join("\n"),
    attachments,
    absoluteImageSrc: hero.absoluteSrc,
  };
}
