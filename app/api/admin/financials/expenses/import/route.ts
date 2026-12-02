import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategoryValue,
} from "@/lib/financials";

export const dynamic = "force-dynamic";

const CATEGORY_ALIASES: Record<string, ExpenseCategoryValue> = {
  product_purchase: "PRODUCT_PURCHASE",
  product: "PRODUCT_PURCHASE",
  purchase: "PRODUCT_PURCHASE",
  advertising: "ADVERTISING",
  ads: "ADVERTISING",
  delivery: "DELIVERY_PACKAGING",
  packaging: "DELIVERY_PACKAGING",
  delivery_packaging: "DELIVERY_PACKAGING",
  software: "SOFTWARE",
  subscription: "SOFTWARE",
  salaries: "SALARIES",
  salary: "SALARIES",
  rent: "RENT",
  other: "OTHER",
};

function normalizeCategory(raw: string): ExpenseCategoryValue | null {
  const key = raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
  if ((EXPENSE_CATEGORIES as readonly string[]).includes(key)) {
    return key as ExpenseCategoryValue;
  }
  const alias = CATEGORY_ALIASES[raw.trim().toLowerCase().replace(/[\s-]+/g, "_")];
  return alias || null;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === "," && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

/**
 * CSV columns (header required):
 * date,category,amount,description,vendor,notes
 */
export async function POST(req: NextRequest) {
  const { session, error } = await requireAdmin();
  if (error || !session) return error!;

  try {
    const contentType = req.headers.get("content-type") || "";
    let text = "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!file || typeof file === "string") {
        return NextResponse.json({ error: "Missing file" }, { status: 400 });
      }
      text = await (file as File).text();
    } else {
      const body = await req.json().catch(() => ({}));
      text = String(body.csv || body.text || "");
    }

    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      return NextResponse.json(
        { error: "CSV needs a header and at least one row" },
        { status: 400 }
      );
    }

    const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const idx = {
      date: header.findIndex((h) => h === "date" || h === "incurredat"),
      category: header.findIndex((h) => h === "category"),
      amount: header.findIndex((h) => h === "amount"),
      description: header.findIndex((h) => h === "description" || h === "desc"),
      vendor: header.findIndex((h) => h === "vendor"),
      notes: header.findIndex((h) => h === "notes"),
    };

    if (idx.date < 0 || idx.category < 0 || idx.amount < 0) {
      return NextResponse.json(
        { error: "CSV must include date, category, amount columns" },
        { status: 400 }
      );
    }

    const created: string[] = [];
    const errors: Array<{ row: number; error: string }> = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = parseCsvLine(lines[i]);
      const category = normalizeCategory(cells[idx.category] || "");
      const amount = Number(String(cells[idx.amount] || "").replace(",", "."));
      const incurredAt = new Date(cells[idx.date] || "");
      if (!category) {
        errors.push({ row: i + 1, error: "Invalid category" });
        continue;
      }
      if (!Number.isFinite(amount) || amount < 0) {
        errors.push({ row: i + 1, error: "Invalid amount" });
        continue;
      }
      if (Number.isNaN(incurredAt.getTime())) {
        errors.push({ row: i + 1, error: "Invalid date" });
        continue;
      }

      const expense = await db.expense.create({
        data: {
          category,
          amount,
          incurredAt,
          description:
            idx.description >= 0 && cells[idx.description]
              ? cells[idx.description]
              : null,
          vendor: idx.vendor >= 0 && cells[idx.vendor] ? cells[idx.vendor] : null,
          notes: idx.notes >= 0 && cells[idx.notes] ? cells[idx.notes] : null,
          createdById: session.user.id,
        },
      });
      created.push(expense.id);
    }

    return NextResponse.json({
      imported: created.length,
      errors,
    });
  } catch (err) {
    console.error("Import expenses failed:", err);
    return NextResponse.json({ error: "Failed to import expenses" }, { status: 500 });
  }
}
