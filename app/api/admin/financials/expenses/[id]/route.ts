import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategoryValue,
} from "@/lib/financials";

export const dynamic = "force-dynamic";

function isCategory(v: unknown): v is ExpenseCategoryValue {
  return typeof v === "string" && (EXPENSE_CATEGORIES as readonly string[]).includes(v);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const existing = await db.expense.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const data: any = {};

    if (body.category !== undefined) {
      if (!isCategory(body.category)) {
        return NextResponse.json({ error: "Invalid category" }, { status: 400 });
      }
      data.category = body.category;
    }
    if (body.amount !== undefined) {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
      }
      data.amount = amount;
    }
    if (body.incurredAt !== undefined) {
      const d = new Date(body.incurredAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid date" }, { status: 400 });
      }
      data.incurredAt = d;
    }
    if (body.description !== undefined) {
      data.description = body.description
        ? String(body.description).trim()
        : null;
    }
    if (body.vendor !== undefined) {
      data.vendor = body.vendor ? String(body.vendor).trim() : null;
    }
    if (body.notes !== undefined) {
      data.notes = body.notes ? String(body.notes).trim() : null;
    }

    const expense = await db.expense.update({
      where: { id: params.id },
      data,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ expense });
  } catch (err) {
    console.error("Update expense failed:", err);
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    await db.expense.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete expense failed:", err);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
