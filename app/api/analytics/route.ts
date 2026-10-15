import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { ManualPaymentReviewStatus, ShopPaymentMethod } from "@prisma/client"

function money(n: number) {
  return Math.round(n * 100) / 100
}

function isPaidOrder(order: {
  status: string
  shopPaymentMethod: ShopPaymentMethod | null
  manualPaymentStatus: ManualPaymentReviewStatus | null
}) {
  if (order.status === "CANCELLED") return false
  const offline =
    order.shopPaymentMethod === ShopPaymentMethod.MBWAY ||
    order.shopPaymentMethod === ShopPaymentMethod.BANK_TRANSFER
  if (offline) {
    return order.manualPaymentStatus === ManualPaymentReviewStatus.CONFIRMED
  }
  // Card / Klarna / legacy: treat non-cancelled as paid once created past pending
  return order.status !== "PENDING" || !!order.shopPaymentMethod
}

function isAwaitingManual(order: {
  status: string
  shopPaymentMethod: ShopPaymentMethod | null
  manualPaymentStatus: ManualPaymentReviewStatus | null
}) {
  if (order.status === "CANCELLED") return false
  const offline =
    order.shopPaymentMethod === ShopPaymentMethod.MBWAY ||
    order.shopPaymentMethod === ShopPaymentMethod.BANK_TRANSFER
  return offline && order.manualPaymentStatus === ManualPaymentReviewStatus.PENDING
}

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(req.url)
    const period = searchParams.get("period") || "30"
    const end = new Date()
    const start = new Date(end.getTime() - parseInt(period, 10) * 24 * 60 * 60 * 1000)
    const previousStart = new Date(start.getTime() - (end.getTime() - start.getTime()))

    const dateFilter = { createdAt: { gte: start, lte: end } }
    const previousDateFilter = { createdAt: { gte: previousStart, lt: start } }

    const [
      orders,
      previousOrders,
      newUsersCount,
      previousUsersCount,
      awaitingManualOrders,
      pendingCertUsers,
      lowStockProducts,
      waitlistAlerts,
      activeProducts,
      topSpendersRaw,
      approvedProsCount,
    ] = await Promise.all([
      db.order.findMany({
        where: dateFilter,
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  category: { select: { name: true } },
                },
              },
            },
          },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      db.order.findMany({
        where: previousDateFilter,
        select: {
          total: true,
          status: true,
          shopPaymentMethod: true,
          manualPaymentStatus: true,
        },
      }),
      db.user.count({
        where: { role: "USER", createdAt: dateFilter.createdAt },
      }),
      db.user.count({
        where: { role: "USER", createdAt: previousDateFilter.createdAt },
      }),
      db.order.findMany({
        where: {
          status: { not: "CANCELLED" },
          shopPaymentMethod: {
            in: [ShopPaymentMethod.MBWAY, ShopPaymentMethod.BANK_TRANSFER],
          },
          manualPaymentStatus: ManualPaymentReviewStatus.PENDING,
        },
        include: {
          user: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 25,
      }),
      db.user.findMany({
        where: {
          role: "USER",
          certificateUrl: { not: null },
        },
        select: {
          id: true,
          name: true,
          email: true,
          certificationId: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 25,
      }),
      db.product.findMany({
        where: {
          OR: [{ outOfStock: true }, { stockQuantity: { lte: 2 } }],
        },
        select: {
          id: true,
          name: true,
          stockQuantity: true,
          outOfStock: true,
          category: { select: { name: true } },
        },
        orderBy: { stockQuantity: "asc" },
        take: 25,
      }),
      db.stockBackInStockAlert.findMany({
        where: { notifiedAt: null },
        include: {
          product: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
      db.product.findMany({
        select: { id: true, name: true, category: { select: { name: true } } },
        orderBy: { name: "asc" },
        take: 500,
      }),
      db.order.groupBy({
        by: ["userId"],
        where: {
          ...dateFilter,
          status: { not: "CANCELLED" },
        },
        _sum: { total: true },
        _count: { id: true },
        orderBy: { _sum: { total: "desc" } },
        take: 10,
      }),
      db.user.count({
        where: {
          role: "USER",
          certificationId: { not: null },
          OR: [{ certificateUrl: null }, { certificateUrl: "" }],
          certification: { isSystem: false },
        },
      }),
    ])

    // Resolve pending cert names
    const pendingCertIds = Array.from(
      new Set(
        pendingCertUsers
          .map((u) => u.certificationId)
          .filter((id): id is string => !!id)
      )
    )
    const pendingCertMap = new Map<string, string>()
    if (pendingCertIds.length > 0) {
      const certs = await db.certification.findMany({
        where: { id: { in: pendingCertIds } },
        select: { id: true, name: true },
      })
      certs.forEach((c) => pendingCertMap.set(c.id, c.name))
    }

    const spenderIds = topSpendersRaw.map((r) => r.userId)
    const spenderUsers =
      spenderIds.length > 0
        ? await db.user.findMany({
            where: { id: { in: spenderIds } },
            select: { id: true, name: true, email: true },
          })
        : []
    const spenderMap = new Map(spenderUsers.map((u) => [u.id, u]))

    const paidOrders = orders.filter(isPaidOrder)
    const awaitingOrders = orders.filter(isAwaitingManual)
    const cancelledOrders = orders.filter((o) => o.status === "CANCELLED")

    const paidRevenue = money(
      paidOrders.reduce((sum, o) => sum + Number(o.total), 0)
    )
    const awaitingRevenue = money(
      awaitingOrders.reduce((sum, o) => sum + Number(o.total), 0)
    )
    const previousPaidRevenue = money(
      previousOrders.filter(isPaidOrder).reduce((sum, o) => sum + Number(o.total), 0)
    )
    const previousPaidCount = previousOrders.filter(isPaidOrder).length

    const revenueTrend =
      previousPaidRevenue > 0
        ? money(((paidRevenue - previousPaidRevenue) / previousPaidRevenue) * 100)
        : 0
    const ordersTrend =
      previousPaidCount > 0
        ? money(((paidOrders.length - previousPaidCount) / previousPaidCount) * 100)
        : 0
    const customersTrend =
      previousUsersCount > 0
        ? money(((newUsersCount - previousUsersCount) / previousUsersCount) * 100)
        : 0

    const aov = paidOrders.length > 0 ? money(paidRevenue / paidOrders.length) : 0

    // Status breakdown (all orders in period)
    const orderStatusBreakdown: Record<string, number> = {}
    const revenueByStatus: Record<string, number> = {}
    for (const order of orders) {
      orderStatusBreakdown[order.status] = (orderStatusBreakdown[order.status] || 0) + 1
      revenueByStatus[order.status] =
        (revenueByStatus[order.status] || 0) + Number(order.total)
    }

    // Payment method breakdown (paid only)
    const paymentMethodBreakdown: Record<string, { count: number; revenue: number }> = {}
    for (const order of paidOrders) {
      const key = order.shopPaymentMethod || "UNKNOWN"
      const row = paymentMethodBreakdown[key] || { count: 0, revenue: 0 }
      row.count += 1
      row.revenue = money(row.revenue + Number(order.total))
      paymentMethodBreakdown[key] = row
    }

    // Product sales from paid orders
    const productSales = new Map<
      string,
      { id: string; name: string; revenue: number; quantity: number; category: string | null }
    >()
    for (const order of paidOrders) {
      for (const item of order.items) {
        const existing = productSales.get(item.productId) || {
          id: item.productId,
          name: item.product.name,
          revenue: 0,
          quantity: 0,
          category: item.product.category?.name || null,
        }
        existing.revenue = money(existing.revenue + Number(item.price) * item.quantity)
        existing.quantity += item.quantity
        productSales.set(item.productId, existing)
      }
    }

    const topProducts = Array.from(productSales.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 15)

    const soldIds = new Set(productSales.keys())
    const zeroSalesProducts = activeProducts
      .filter((p) => !soldIds.has(p.id))
      .slice(0, 15)
      .map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category?.name || null,
      }))

    // Category revenue from paid
    const categoryRevenue = new Map<string, number>()
    Array.from(productSales.values()).forEach((p) => {
      const cat = p.category || "Uncategorized"
      categoryRevenue.set(cat, money((categoryRevenue.get(cat) || 0) + p.revenue))
    })
    const revenueByCategory = Array.from(categoryRevenue.entries())
      .map(([name, revenue]) => ({ name, revenue }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8)

    // Time series (paid revenue + all orders count)
    const revenueByDay = new Map<string, number>()
    const ordersByDay = new Map<string, number>()
    const cursor = new Date(start)
    while (cursor <= end) {
      const key = cursor.toISOString().split("T")[0]
      revenueByDay.set(key, 0)
      ordersByDay.set(key, 0)
      cursor.setDate(cursor.getDate() + 1)
    }
    for (const order of paidOrders) {
      const key = order.createdAt.toISOString().split("T")[0]
      revenueByDay.set(key, money((revenueByDay.get(key) || 0) + Number(order.total)))
    }
    for (const order of orders) {
      if (order.status === "CANCELLED") continue
      const key = order.createdAt.toISOString().split("T")[0]
      ordersByDay.set(key, (ordersByDay.get(key) || 0) + 1)
    }

    const revenueTimeSeries = Array.from(revenueByDay.entries())
      .map(([date, revenue]) => ({ date, revenue }))
      .sort((a, b) => a.date.localeCompare(b.date))
    const ordersTimeSeries = Array.from(ordersByDay.entries())
      .map(([date, count]) => ({ date, orders: count }))
      .sort((a, b) => a.date.localeCompare(b.date))

    // Waitlist aggregated by product (+ who is waiting)
    const waitlistByProduct = new Map<
      string,
      {
        productId: string
        productName: string
        waiting: number
        waiters: Array<{
          userId: string
          name: string | null
          email: string
          createdAt: string
        }>
      }
    >()
    for (const alert of waitlistAlerts) {
      const existing = waitlistByProduct.get(alert.productId) || {
        productId: alert.productId,
        productName: alert.product.name,
        waiting: 0,
        waiters: [],
      }
      existing.waiting += 1
      existing.waiters.push({
        userId: alert.user.id,
        name: alert.user.name,
        email: alert.user.email,
        createdAt: alert.createdAt.toISOString(),
      })
      waitlistByProduct.set(alert.productId, existing)
    }
    const backInStockWaitlist = Array.from(waitlistByProduct.values())
      .map((row) => ({
        ...row,
        waiters: [...row.waiters].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        ),
      }))
      .sort((a, b) => b.waiting - a.waiting)
      .slice(0, 25)

    // Repeat customers among people who ordered in period
    const orderUserCounts = new Map<string, number>()
    for (const order of paidOrders) {
      orderUserCounts.set(order.userId, (orderUserCounts.get(order.userId) || 0) + 1)
    }
    const uniqueBuyers = orderUserCounts.size
    const repeatBuyers = Array.from(orderUserCounts.values()).filter((c) => c > 1).length

    return NextResponse.json({
      dateRange: {
        start: start.toISOString(),
        end: end.toISOString(),
      },
      kpis: {
        paidRevenue,
        awaitingRevenue,
        paidOrders: paidOrders.length,
        awaitingOrders: awaitingOrders.length,
        cancelledOrders: cancelledOrders.length,
        totalOrders: orders.length,
        averageOrderValue: aov,
        newCustomers: newUsersCount,
        uniqueBuyers,
        repeatBuyers,
        repeatBuyerRate: uniqueBuyers > 0 ? money((repeatBuyers / uniqueBuyers) * 100) : 0,
        revenueTrend,
        ordersTrend,
        customersTrend,
        pendingCertifications: pendingCertUsers.length,
        approvedProfessionals: approvedProsCount,
        lowStockCount: lowStockProducts.length,
        waitlistPeople: waitlistAlerts.length,
      },
      queues: {
        awaitingPayments: awaitingManualOrders.map((o) => ({
          id: o.id,
          total: Number(o.total),
          method: o.shopPaymentMethod,
          createdAt: o.createdAt.toISOString(),
          customerName: o.user.name,
          customerEmail: o.user.email,
        })),
        pendingCertifications: pendingCertUsers.map((u) => ({
          id: u.id,
          name: u.name,
          email: u.email,
          certificationName: u.certificationId
            ? pendingCertMap.get(u.certificationId) || null
            : null,
          updatedAt: u.updatedAt.toISOString(),
        })),
        lowStock: lowStockProducts.map((p) => ({
          id: p.id,
          name: p.name,
          stockQuantity: p.stockQuantity,
          outOfStock: p.outOfStock,
          category: p.category?.name || null,
        })),
        backInStockWaitlist,
      },
      revenueTimeSeries,
      ordersTimeSeries,
      orderStatusBreakdown,
      revenueByStatus: Object.fromEntries(
        Object.entries(revenueByStatus).map(([k, v]) => [k, money(v)])
      ),
      paymentMethodBreakdown,
      revenueByCategory,
      topProducts,
      zeroSalesProducts,
      topCustomers: topSpendersRaw.map((row) => {
        const u = spenderMap.get(row.userId)
        return {
          id: row.userId,
          name: u?.name || null,
          email: u?.email || null,
          orders: row._count.id,
          spent: money(Number(row._sum.total || 0)),
        }
      }),
    })
  } catch (error) {
    console.error("Failed to fetch analytics:", error)
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    )
  }
}
