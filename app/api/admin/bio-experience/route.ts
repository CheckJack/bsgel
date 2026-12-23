import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";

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
  const q = (searchParams.get("q") || "").trim();
  const status = (searchParams.get("status") || "").trim();
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));

  const where: Record<string, unknown> = {};
  if (status && status !== "all") where.status = status;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
      { profession: { contains: q, mode: "insensitive" } },
    ];
  }

  const [total, enrollments] = await Promise.all([
    db.bioExperienceEnrollment.count({ where }),
    db.bioExperienceEnrollment.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    enrollments,
    total,
    page,
    limit,
    pages: Math.ceil(total / limit) || 1,
  });
}

const patchSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["NEW", "CONTACTED", "CREDENTIALS_SENT", "ARCHIVED"]).optional(),
  notes: z.string().max(5000).nullable().optional(),
});

export async function PATCH(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = patchSchema.parse(await req.json());
    const data: { status?: string; notes?: string | null } = {};
    if (body.status) data.status = body.status;
    if (body.notes !== undefined) data.notes = body.notes;

    const enrollment = await db.bioExperienceEnrollment.update({
      where: { id: body.id },
      data,
    });
    return NextResponse.json(enrollment);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    console.error("bio-experience patch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
