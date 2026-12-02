import { NextResponse } from "next/server";

/** Google Search Console HTML file verification. */
export function GET() {
  return new NextResponse(
    "google-site-verification: google4758dac0aaf3b8b6.html\n",
    {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    }
  );
}
