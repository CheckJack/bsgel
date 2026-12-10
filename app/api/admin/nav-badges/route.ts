import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-stock-auth";

export const dynamic = "force-dynamic";

/** Action counts for admin sidebar badges. */
export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const [tickets, customers, stock, orders, todos] = await Promise.all([
      db.chatMessage.count({ where: { status: "OPEN" } }),
      // Explicit PENDING status (file may remain after approve — do not use certificateUrl).
      db.user.count({
        where: {
          role: "USER",
          certificationStatus: "PENDING",
        },
      }),
      // Low (1–2) + out of stock (≤0).
      db.product.count({ where: { stockQuantity: { lte: 2 } } }),
      // Actionable shop orders (matches Orders page pending + processing chips).
      db.order.count({
        where: { status: { in: ["PENDING", "PROCESSING"] } },
      }),
      db.adminTodo.count({ where: { status: "OPEN" } }),
    ]);

    return NextResponse.json({
      tickets,
      customers,
      stock,
      orders,
      todos,
    });
  } catch (err) {
    console.error("Nav badges failed:", err);
    return NextResponse.json({ error: "Failed to load badges" }, { status: 500 });
  }
}
