import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import { parsePerformancePeriod } from "@/lib/performance";
import { fetchGa4BlogViews } from "@/lib/performance/integrations/ga4";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const sp = req.nextUrl.searchParams;
    const period = parsePerformancePeriod({
      period: sp.get("period"),
      from: sp.get("from"),
      to: sp.get("to"),
    });

    const [blogs, blogViews] = await Promise.all([
      db.blog.findMany({
        where: { status: "PUBLISHED" },
        select: {
          id: true,
          title: true,
          slug: true,
          publishedAt: true,
          updatedAt: true,
          excerpt: true,
        },
        orderBy: { publishedAt: "desc" },
        take: 50,
      }),
      fetchGa4BlogViews(period.start, period.end),
    ]);

    const posts = blogs.map((b) => {
      const path = `/blog/${b.slug}`;
      const views =
        blogViews.byPath[path] ??
        blogViews.byPath[`${path}/`] ??
        null;
      return {
        ...b,
        views: blogViews.connected ? views : null,
        url: path,
      };
    });

    if (blogViews.connected) {
      posts.sort((a, b) => (b.views || 0) - (a.views || 0));
    }

    return NextResponse.json({
      connected: blogViews.connected,
      source: "ga4",
      totalBlogViews: blogViews.connected ? blogViews.totalBlogViews : null,
      message: blogViews.connected
        ? null
        : "Blog view counts will appear when GA4 is connected.",
      error: blogViews.error || null,
      period: {
        start: period.start.toISOString(),
        end: period.end.toISOString(),
        label: period.label,
      },
      posts,
    });
  } catch (err) {
    console.error("[performance/content]", err);
    return NextResponse.json(
      { error: "Failed to load content performance" },
      { status: 500 }
    );
  }
}
