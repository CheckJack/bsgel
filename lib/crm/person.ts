import { db } from "@/lib/db";
import { parseStoredShippingAddress } from "@/lib/checkout/checkout-address";
import {
  districtFromPostalCode,
  type CrmClientTypeValue,
  type CrmCommercialStatusValue,
  type CrmLeadStageValue,
} from "@/lib/crm/person-constants";

const DAY_MS = 24 * 60 * 60 * 1000;

export const crmPersonInclude = {
  owner: { select: { id: true, name: true, email: true } },
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      certificationStatus: true,
      marketingConsent: true,
      createdAt: true,
    },
  },
  tags: { include: { tag: true } },
  _count: {
    select: {
      followUps: true,
      notes: true,
      events: true,
    },
  },
} as const;

export type PersonCommerceStats = {
  orderCount: number;
  totalSpent: number;
  avgOrderValue: number;
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  topProducts: Array<{ productId: string; name: string; quantity: number }>;
  topCategories: Array<{ categoryId: string; name: string; quantity: number }>;
  recentOrders: Array<{
    id: string;
    total: number;
    status: string;
    createdAt: string;
  }>;
};

export async function getPersonCommerceStats(
  userId: string | null | undefined
): Promise<PersonCommerceStats> {
  const empty: PersonCommerceStats = {
    orderCount: 0,
    totalSpent: 0,
    avgOrderValue: 0,
    firstOrderAt: null,
    lastOrderAt: null,
    topProducts: [],
    topCategories: [],
    recentOrders: [],
  };
  if (!userId) return empty;

  const orders = await db.order.findMany({
    where: { userId, status: { not: "CANCELLED" } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      total: true,
      status: true,
      createdAt: true,
      items: {
        select: {
          quantity: true,
          productId: true,
          product: {
            select: {
              id: true,
              name: true,
              categoryId: true,
              category: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  });

  if (orders.length === 0) return empty;

  const totalSpent = orders.reduce((s, o) => s + Number(o.total), 0);
  const first = orders[orders.length - 1];
  const last = orders[0];

  const productMap = new Map<
    string,
    { productId: string; name: string; quantity: number }
  >();
  const categoryMap = new Map<
    string,
    { categoryId: string; name: string; quantity: number }
  >();

  for (const order of orders) {
    for (const item of order.items) {
      const prev = productMap.get(item.productId);
      productMap.set(item.productId, {
        productId: item.productId,
        name: item.product.name,
        quantity: (prev?.quantity || 0) + item.quantity,
      });
      if (item.product.category) {
        const c = item.product.category;
        const prevC = categoryMap.get(c.id);
        categoryMap.set(c.id, {
          categoryId: c.id,
          name: c.name,
          quantity: (prevC?.quantity || 0) + item.quantity,
        });
      }
    }
  }

  const topProducts = Array.from(productMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 8);
  const topCategories = Array.from(categoryMap.values())
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 8);

  return {
    orderCount: orders.length,
    totalSpent,
    avgOrderValue: totalSpent / orders.length,
    firstOrderAt: first.createdAt.toISOString(),
    lastOrderAt: last.createdAt.toISOString(),
    topProducts,
    topCategories,
    recentOrders: orders.slice(0, 30).map((o) => ({
      id: o.id,
      total: Number(o.total),
      status: o.status,
      createdAt: o.createdAt.toISOString(),
    })),
  };
}

function deriveStatusFromOrders(
  orderCount: number,
  lastOrderAt: Date | null
): CrmCommercialStatusValue {
  if (orderCount === 0) return "POTENTIAL";
  if (lastOrderAt) {
    const days = (Date.now() - lastOrderAt.getTime()) / DAY_MS;
    if (days > 180) return "INACTIVE";
  }
  return "ACTIVE";
}

function deriveClientType(
  certificationStatus: string | null | undefined
): CrmClientTypeValue {
  return certificationStatus === "APPROVED" ? "PROFESSIONAL" : "FINAL";
}

async function findExistingPerson(opts: {
  userId?: string | null;
  email?: string | null;
  phone?: string | null;
}) {
  if (opts.userId) {
    const byUser = await db.crmPerson.findUnique({ where: { userId: opts.userId } });
    if (byUser) return byUser;
  }
  const email = opts.email?.trim().toLowerCase();
  if (email) {
    const byEmail = await db.crmPerson.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (byEmail) return byEmail;
  }
  const phone = opts.phone?.trim();
  if (phone) {
    const byPhone = await db.crmPerson.findFirst({
      where: {
        OR: [{ phone }, { mobile: phone }],
      },
    });
    if (byPhone) return byPhone;
  }
  return null;
}

/**
 * Ensure a CrmPerson exists for a shop user. Non-throwing for callers that
 * fire-and-forget after checkout — wrap with try/catch at call site.
 */
export async function ensureCrmPersonForUser(
  userId: string,
  opts?: { orderId?: string; markFirstOrder?: boolean }
) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      billingNif: true,
      shippingAddress: true,
      certificationStatus: true,
      createdAt: true,
      salon: { select: { name: true, city: true, postalCode: true } },
      orders: {
        where: { status: { not: "CANCELLED" } },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, createdAt: true },
      },
    },
  });
  if (!user) return null;

  const orderMeta = await db.order.aggregate({
    where: { userId, status: { not: "CANCELLED" } },
    _count: true,
    _min: { createdAt: true },
    _max: { createdAt: true },
  });

  const shipping = parseStoredShippingAddress(user.shippingAddress);
  const postalCode =
    shipping?.postalCode || user.salon?.postalCode || null;
  const city = shipping?.city || user.salon?.city || null;
  const district =
    shipping?.district ||
    districtFromPostalCode(postalCode) ||
    null;
  const address = shipping
    ? [shipping.addressLine1, shipping.addressLine2].filter(Boolean).join(", ")
    : null;

  const clientType = deriveClientType(user.certificationStatus);
  const commercialStatus = deriveStatusFromOrders(
    orderMeta._count,
    orderMeta._max.createdAt
  );

  let person = await findExistingPerson({
    userId: user.id,
    email: user.email,
    phone: user.phone || shipping?.phone,
  });

  const baseData = {
    fullName: user.name?.trim() || user.email.split("@")[0] || "Cliente",
    email: user.email.toLowerCase(),
    phone: user.phone || shipping?.phone || null,
    mobile: shipping?.phone || user.phone || null,
    vatNumber: user.billingNif || null,
    companyName: user.salon?.name || null,
    address,
    postalCode,
    city,
    district,
    country: shipping?.country || "PT",
    clientType,
    origin: "ONLINE_SHOP" as const,
    registeredAt: user.createdAt,
  };

  if (!person) {
    person = await db.crmPerson.create({
      data: {
        ...baseData,
        userId: user.id,
        commercialStatus,
        leadStage:
          commercialStatus === "POTENTIAL" || commercialStatus === "NURTURING"
            ? "NEW_LEAD"
            : commercialStatus === "ACTIVE"
              ? "FIRST_ORDER"
              : null,
      },
    });
    await db.crmPersonEvent.create({
      data: {
        personId: person.id,
        type: "SYSTEM",
        title: "Ficha criada",
        body: "Ficha CRM criada a partir da conta da loja.",
      },
    });
  } else {
    const current = person.commercialStatus as CrmCommercialStatusValue;
    let nextStatus: CrmCommercialStatusValue = current;

    if (current === "VIP" || current === "LOST") {
      nextStatus = current;
    } else if (commercialStatus === "ACTIVE") {
      // First / renewed purchase promotes potential, nurturing, inactive → active
      nextStatus = "ACTIVE";
    } else if (current === "POTENTIAL" || current === "NURTURING") {
      // Keep manual lead nurturing; don't force POTENTIAL overwrite
      nextStatus = current;
    } else {
      nextStatus = commercialStatus;
    }

    let nextLeadStage: CrmLeadStageValue | null = person.leadStage;
    if (commercialStatus === "ACTIVE" || opts?.markFirstOrder) {
      nextLeadStage = "FIRST_ORDER";
    }

    person = await db.crmPerson.update({
      where: { id: person.id },
      data: {
        userId: person.userId || user.id,
        fullName: person.fullName || baseData.fullName,
        email: person.email || baseData.email,
        phone: person.phone || baseData.phone,
        mobile: person.mobile || baseData.mobile,
        vatNumber: person.vatNumber || baseData.vatNumber,
        companyName: person.companyName || baseData.companyName,
        address: person.address || baseData.address,
        postalCode: person.postalCode || baseData.postalCode,
        city: person.city || baseData.city,
        district: person.district || baseData.district,
        clientType:
          person.clientType === "PROFESSIONAL" ? "PROFESSIONAL" : clientType,
        commercialStatus: nextStatus,
        leadStage: nextLeadStage,
        origin: person.origin || "ONLINE_SHOP",
      },
    });
  }

  if (opts?.orderId) {
    await db.crmPersonEvent.create({
      data: {
        personId: person.id,
        type: "ORDER",
        title: "Encomenda",
        body: `Encomenda ${opts.orderId.slice(-8).toUpperCase()} registada.`,
        meta: { orderId: opts.orderId },
      },
    });
    try {
      const { runCrmAutomationsForPerson } = await import(
        "@/lib/crm/automations"
      );
      await runCrmAutomationsForPerson(person.id, { orderId: opts.orderId });
    } catch (err) {
      console.error("[crm] automations failed:", err);
    }
  }

  return person;
}

/** Soft wrapper for checkout — never throws to the caller. */
export function syncCrmPersonAfterOrder(userId: string, orderId: string) {
  void ensureCrmPersonForUser(userId, { orderId, markFirstOrder: true }).catch(
    (err) => {
      console.error("[crm] ensureCrmPersonForUser failed:", err);
    }
  );
}

export async function backfillCrmPeopleFromUsers() {
  const users = await db.user.findMany({
    where: { role: "USER" },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });
  let created = 0;
  let updated = 0;
  for (const u of users) {
    const before = await db.crmPerson.findUnique({ where: { userId: u.id } });
    await ensureCrmPersonForUser(u.id);
    if (before) updated += 1;
    else created += 1;
  }
  return { total: users.length, created, updated };
}
