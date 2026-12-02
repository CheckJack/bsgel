import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  EXPENSE_CATEGORIES,
  parsePeriod,
  type ExpenseCategoryValue,
} from "@/lib/financials";

export const dynamic = "force-dynamic";

function isCategory(v: unknown): v is ExpenseCategoryValue {
  return typeof v === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(v);
}

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period");
  const category = searchParams.get("category");
  const where: any = {};

  if (period) {
    const { start, end } = parsePeriod(period);
    where.incurredAt = { gte: start, lte: end };
  }
  if (category && isCategory(category)) {
    where.category = category;
  }

  const expenses = await db.expense.findMany({
    where,
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { incurredAt: "desc" },
    take: 500,
  });

  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const body = await req.json().catch(() => ({}));
    if (!isCategory(body.category)) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }
    const incurredAt = body.incurredAt ? new Date(body.incurredAt) : new Date();
    if (Number.isNaN(incurredAt.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const expense = await db.expense.create({
      data: {
        category: body.category,
        amount,
        description: body.description ? String(body.description).trim() : null,
        vendor: body.vendor ? String(body.vendor).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        incurredAt,
        createdById: session.user.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    console.error("Create expense failed:", err);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
  }
}
