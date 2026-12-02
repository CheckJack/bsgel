import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { logAdminAction, extractRequestInfo } from "@/lib/admin-logger";
import { sendEmail } from "@/lib/email/send";
import {
  blogNewsletterExcerpt,
  buildBlogNewsletterEmail,
} from "@/lib/email/blog-newsletter";
import { buildInlineBlogHeroImage } from "@/lib/email/inline-images";

const BATCH_DELAY_MS = 120;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function GET(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const blogId = (searchParams.get("blogId") || "").trim();
  if (!blogId) {
    return NextResponse.json({ error: "blogId is required" }, { status: 400 });
  }

  const blog = await db.blog.findUnique({
    where: { id: blogId },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      image: true,
      heroImage: true,
      status: true,
    },
  });

  if (!blog) {
    return NextResponse.json({ error: "Blog not found" }, { status: 404 });
  }

  const excerpt = blogNewsletterExcerpt(blog.excerpt, blog.content);
  const built = await buildBlogNewsletterEmail({
    title: blog.title,
    slug: blog.slug,
    excerpt,
    image: blog.image,
    heroImage: blog.heroImage,
    recipientName: session.user.name || "Maria Silva",
    forPreview: true,
  });

  const marketingCount = await db.user.count({
    where: {
      isActive: true,
      marketingConsent: true,
      email: { not: "" },
    },
  });

  return NextResponse.json({
    blog: {
      id: blog.id,
      title: blog.title,
      slug: blog.slug,
      excerpt,
      image: blog.image || blog.heroImage,
      status: blog.status,
    },
    preview: {
      subject: built.subject,
      html: built.html,
      text: built.text,
    },
    marketingCount,
    testEmail: session.user.email || null,
  });
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    action?: "preview" | "send";
    blogId?: string;
    mode?: "test" | "selected" | "marketing";
    userIds?: string[];
    subjectOverride?: string;
    previewName?: string | null;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const blogId = (body.blogId || "").trim();
  if (!blogId) {
    return NextResponse.json({ error: "blogId is required" }, { status: 400 });
  }

  const blog = await db.blog.findUnique({
    where: { id: blogId },
    select: {
      id: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      image: true,
      heroImage: true,
      status: true,
    },
  });

  if (!blog) {
    return NextResponse.json({ error: "Blog not found" }, { status: 404 });
  }

  const excerpt = blogNewsletterExcerpt(blog.excerpt, blog.content);
  const action = body.action === "send" ? "send" : "preview";

  if (action === "preview") {
    const built = await buildBlogNewsletterEmail({
      title: blog.title,
      slug: blog.slug,
      excerpt,
      image: blog.image,
      heroImage: blog.heroImage,
      recipientName: body.previewName || session.user.name || "Maria Silva",
      forPreview: true,
    });
    return NextResponse.json({
      subject: body.subjectOverride?.trim() || built.subject,
      html: built.html,
      text: built.text,
    });
  }

  const mode = body.mode === "selected" || body.mode === "marketing" ? body.mode : "test";

  let recipients: { id?: string; email: string; name: string | null }[] = [];

  if (mode === "test") {
    const email = (session.user.email || "").trim();
    if (!email) {
      return NextResponse.json(
        { error: "Admin account has no email for test send" },
        { status: 400 }
      );
    }
    recipients = [{ email, name: session.user.name || null }];
  } else if (mode === "marketing") {
    recipients = await db.user.findMany({
      where: {
        isActive: true,
        marketingConsent: true,
        email: { not: "" },
      },
      select: { id: true, email: true, name: true },
      orderBy: { createdAt: "asc" },
    });
  } else {
    const ids = Array.isArray(body.userIds)
      ? Array.from(new Set(body.userIds.map(String).filter(Boolean)))
      : [];
    if (ids.length === 0) {
      return NextResponse.json(
        { error: "Select at least one recipient" },
        { status: 400 }
      );
    }
    recipients = await db.user.findMany({
      where: { id: { in: ids }, isActive: true },
      select: { id: true, email: true, name: true },
    });
  }

  const seen = new Set<string>();
  const unique = recipients.filter((r) => {
    const key = r.email.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (unique.length === 0) {
    return NextResponse.json({ error: "No recipients found" }, { status: 400 });
  }

  // Resolve hero once (sharp resize) — reuse CID for every recipient.
  const prebuiltHero = await buildInlineBlogHeroImage(
    blog.heroImage || blog.image || null
  );

  let sent = 0;
  let failed = 0;
  const failures: string[] = [];

  for (let i = 0; i < unique.length; i++) {
    const r = unique[i];
    try {
      const built = await buildBlogNewsletterEmail({
        title: blog.title,
        slug: blog.slug,
        excerpt,
        image: blog.image,
        heroImage: blog.heroImage,
        recipientName: r.name,
        forPreview: false,
        prebuiltHero,
      });
      const subject = body.subjectOverride?.trim() || built.subject;
      const ok = await sendEmail({
        to: r.email.trim(),
        subject,
        html: built.html,
        text: built.text,
        attachments: built.attachments,
        disableClickTracking: true,
        // Newsletter only: SMTP so logo + hero CID embed (order emails unchanged).
        forceSmtp: true,
      });
      if (ok) sent++;
      else {
        failed++;
        failures.push(r.email);
      }
    } catch {
      failed++;
      failures.push(r.email);
    }
    if (i < unique.length - 1) await sleep(BATCH_DELAY_MS);
  }

  const { ipAddress, userAgent } = extractRequestInfo(req);
  await logAdminAction({
    userId: session.user.id,
    actionType: "BULK_OPERATION",
    resourceType: "Email",
    description: `Sent BIO News blog email "${blog.title}" to ${sent}/${unique.length} (${mode})`,
    details: {
      blogId: blog.id,
      slug: blog.slug,
      mode,
      total: unique.length,
      sent,
      failed,
      userIds: mode === "selected" ? unique.map((u) => u.id).filter(Boolean) : undefined,
    },
    ipAddress,
    userAgent,
  });

  return NextResponse.json({
    total: unique.length,
    sent,
    failed,
    failures: failures.slice(0, 25),
  });
}
