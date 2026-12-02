import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCrmAdmin } from "@/lib/crm";

function csvEscape(value: unknown) {
  const s = value == null ? "" : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(headers: string[], rows: unknown[][]) {
  return [headers.map(csvEscape).join(",")]
    .concat(rows.map((r) => r.map(csvEscape).join(",")))
    .join("\n");
}

export async function GET(req: Request) {
  const { error } = await requireCrmAdmin();
  if (error) return error;

  const { searchParams } = new URL(req.url);
  const entity = searchParams.get("entity") || "companies";

  if (entity === "companies") {
    const companies = await db.crmCompany.findMany({ orderBy: { name: "asc" } });
    const csv = toCsv(
      [
        "id",
        "name",
        "legalName",
        "type",
        "email",
        "phone",
        "city",
        "vatNumber",
        "isBioDiamond",
        "createdAt",
      ],
      companies.map((c) => [
        c.id,
        c.name,
        c.legalName,
        c.type,
        c.email,
        c.phone,
        c.city,
        c.vatNumber,
        c.isBioDiamond,
        c.createdAt.toISOString(),
      ])
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="crm-companies.csv"',
      },
    });
  }

  if (entity === "contacts") {
    const contacts = await db.crmContact.findMany({
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      include: { company: { select: { name: true } } },
    });
    const csv = toCsv(
      [
        "id",
        "firstName",
        "lastName",
        "email",
        "phone",
        "jobTitle",
        "company",
        "isPrimary",
        "createdAt",
      ],
      contacts.map((c) => [
        c.id,
        c.firstName,
        c.lastName,
        c.email,
        c.phone,
        c.jobTitle,
        c.company?.name,
        c.isPrimary,
        c.createdAt.toISOString(),
      ])
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="crm-contacts.csv"',
      },
    });
  }

  if (entity === "leads") {
    const leads = await db.crmLead.findMany({ orderBy: { updatedAt: "desc" } });
    const csv = toCsv(
      ["id", "title", "status", "source", "score", "estimatedValue", "createdAt"],
      leads.map((l) => [
        l.id,
        l.title,
        l.status,
        l.source,
        l.score,
        l.estimatedValue,
        l.createdAt.toISOString(),
      ])
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="crm-leads.csv"',
      },
    });
  }

  if (entity === "deals") {
    const deals = await db.crmDeal.findMany({ orderBy: { updatedAt: "desc" } });
    const csv = toCsv(
      ["id", "title", "stage", "value", "currency", "expectedCloseAt", "createdAt"],
      deals.map((d) => [
        d.id,
        d.title,
        d.stage,
        d.value,
        d.currency,
        d.expectedCloseAt?.toISOString() || "",
        d.createdAt.toISOString(),
      ])
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="crm-deals.csv"',
      },
    });
  }

  return NextResponse.json({ error: "Unknown entity" }, { status: 400 });
}
