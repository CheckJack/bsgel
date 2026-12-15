import type { Prisma } from "@prisma/client";
import {
  isCrmClientType,
  isCrmCommercialStatus,
  isCrmLeadStage,
  isCrmPersonOrigin,
} from "@/lib/crm/person-constants";

export type SegmentRule = {
  field: string;
  op?: string;
  value?: string | number | boolean | null;
};

export function parseSegmentRules(raw: unknown): SegmentRule[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && typeof r === "object" && typeof (r as any).field === "string")
    .map((r) => r as SegmentRule);
}

/**
 * Build a Prisma where for CrmPerson from saved/preview segment rules.
 * Rules are AND-combined.
 */
export function buildPersonWhereFromRules(
  rules: SegmentRule[]
): Prisma.CrmPersonWhereInput {
  const and: Prisma.CrmPersonWhereInput[] = [];

  for (const rule of rules) {
    const field = rule.field;
    const op = (rule.op || "eq").toLowerCase();
    const value = rule.value;

    if (field === "city" && typeof value === "string" && value.trim()) {
      and.push({
        city: { contains: value.trim(), mode: "insensitive" },
      });
      continue;
    }
    if (field === "district" && typeof value === "string" && value.trim()) {
      and.push({
        district: { contains: value.trim(), mode: "insensitive" },
      });
      continue;
    }
    if (field === "clientType" && isCrmClientType(value)) {
      and.push({ clientType: value });
      continue;
    }
    if (field === "commercialStatus" && isCrmCommercialStatus(value)) {
      and.push({ commercialStatus: value });
      continue;
    }
    if (field === "leadStage" && isCrmLeadStage(value)) {
      and.push({ leadStage: value });
      continue;
    }
    if (field === "origin" && isCrmPersonOrigin(value)) {
      and.push({ origin: value });
      continue;
    }
    if (field === "tagId" && typeof value === "string" && value) {
      and.push({ tags: { some: { tagId: value } } });
      continue;
    }
    if (field === "hasUser") {
      and.push(
        value === true || value === "true" || value === 1
          ? { userId: { not: null } }
          : { userId: null }
      );
      continue;
    }
    if (field === "isLead") {
      const on = value === true || value === "true" || value === 1;
      and.push(
        on
          ? { commercialStatus: { in: ["POTENTIAL", "NURTURING"] } }
          : { commercialStatus: { notIn: ["POTENTIAL", "NURTURING"] } }
      );
      continue;
    }
    if (field === "marketingConsent") {
      const on = value === true || value === "true" || value === 1;
      if (on) {
        and.push({ user: { is: { marketingConsent: true } } });
      } else {
        and.push({
          OR: [
            { userId: null },
            { user: { is: { marketingConsent: false } } },
          ],
        });
      }
      continue;
    }
    if (field === "daysWithoutPurchase") {
      const days = Number(value);
      if (!Number.isFinite(days) || days < 0) continue;
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      // People linked to a user whose latest non-cancelled order is before cutoff,
      // or who have a user but no non-cancelled orders.
      and.push({
        userId: { not: null },
        OR: [
          {
            user: {
              is: {
                orders: { none: { status: { not: "CANCELLED" } } },
              },
            },
          },
          {
            user: {
              is: {
                AND: [
                  { orders: { some: { status: { not: "CANCELLED" } } } },
                  {
                    orders: {
                      none: {
                        status: { not: "CANCELLED" },
                        createdAt: { gte: cutoff },
                      },
                    },
                  },
                ],
              },
            },
          },
        ],
      });
      continue;
    }
    if (field === "minOrders") {
      const min = Number(value);
      if (!Number.isFinite(min) || min < 1) continue;
      // Exact count >= N is post-filtered via extractMinOrders(); this narrows to people with orders.
      and.push({
        user: {
          is: {
            orders: { some: { status: { not: "CANCELLED" } } },
          },
        },
      });
      continue;
    }
    if (field === "boughtCategorySlug" && typeof value === "string" && value.trim()) {
      const slug = value.trim();
      and.push({
        user: {
          is: {
            orders: {
              some: {
                status: { not: "CANCELLED" },
                items: {
                  some: {
                    product: {
                      category: { slug: { equals: slug, mode: "insensitive" } },
                    },
                  },
                },
              },
            },
          },
        },
      });
      continue;
    }
    if (
      field === "neverBoughtCategorySlug" &&
      typeof value === "string" &&
      value.trim()
    ) {
      const slug = value.trim();
      and.push({
        userId: { not: null },
        user: {
          is: {
            orders: {
              none: {
                status: { not: "CANCELLED" },
                items: {
                  some: {
                    product: {
                      category: { slug: { equals: slug, mode: "insensitive" } },
                    },
                  },
                },
              },
            },
          },
        },
      });
      continue;
    }
    // ignore unknown
    void op;
  }

  if (and.length === 0) return {};
  return { AND: and };
}

export function extractMinOrders(rules: SegmentRule[]): number | null {
  for (const r of rules) {
    if (r.field === "minOrders") {
      const n = Number(r.value);
      if (Number.isFinite(n) && n > 1) return n;
    }
  }
  return null;
}
