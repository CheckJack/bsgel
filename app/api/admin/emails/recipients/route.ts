import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") || "30", 10) || 30, 1), 100);

  const where: Record<string, unknown> = {
    isActive: true,
    email: { not: "" },
  };

  if (q) {
    where.OR = [
      { email: { contains: q, mode: "insensitive" } },
      { name: { contains: q, mode: "insensitive" } },
    ];
  }

  const [users, totalActive] = await Promise.all([
    db.user.findMany({
      where,
      select: { id: true, email: true, name: true },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      take: limit,
    }),
    db.user.count({ where: { isActive: true } }),
  ]);

  return NextResponse.json({
    users,
    totalActive,
  });
}
