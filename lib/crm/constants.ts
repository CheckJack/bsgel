export const CRM_COMPANY_TYPES = [
  "SALON",
  "DISTRIBUTOR",
  "SCHOOL",
  "PARTNER",
  "OTHER",
] as const;

export const CRM_LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "UNQUALIFIED",
  "CONVERTED",
  "LOST",
] as const;

export const CRM_DEAL_STAGES = [
  "NEW",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
] as const;

export const CRM_ACTIVITY_TYPES = [
  "NOTE",
  "CALL",
  "EMAIL",
  "MEETING",
  "TASK",
  "SYSTEM",
] as const;

export const CRM_SEGMENT_ENTITIES = [
  "COMPANY",
  "CONTACT",
  "LEAD",
  "DEAL",
] as const;

export type CrmCompanyTypeValue = (typeof CRM_COMPANY_TYPES)[number];
export type CrmLeadStatusValue = (typeof CRM_LEAD_STATUSES)[number];
export type CrmDealStageValue = (typeof CRM_DEAL_STAGES)[number];
export type CrmActivityTypeValue = (typeof CRM_ACTIVITY_TYPES)[number];
export type CrmSegmentEntityValue = (typeof CRM_SEGMENT_ENTITIES)[number];

export const CRM_APPS = [
  {
    id: "companies",
    href: "/admin/crm/companies",
    icon: "Building2",
  },
  {
    id: "contacts",
    href: "/admin/crm/contacts",
    icon: "Contact",
  },
  {
    id: "leads",
    href: "/admin/crm/leads",
    icon: "UserPlus",
  },
  {
    id: "pipeline",
    href: "/admin/crm/pipeline",
    icon: "Kanban",
  },
  {
    id: "activity",
    href: "/admin/crm/activity",
    icon: "History",
  },
  {
    id: "segments",
    href: "/admin/crm/segments",
    icon: "Filter",
  },
  {
    id: "importExport",
    href: "/admin/crm/import-export",
    icon: "ArrowLeftRight",
  },
  {
    id: "reports",
    href: "/admin/crm/reports",
    icon: "BarChart3",
  },
] as const;

export function isCrmCompanyType(v: unknown): v is CrmCompanyTypeValue {
  return typeof v === "string" && (CRM_COMPANY_TYPES as readonly string[]).includes(v);
}

export function isCrmLeadStatus(v: unknown): v is CrmLeadStatusValue {
  return typeof v === "string" && (CRM_LEAD_STATUSES as readonly string[]).includes(v);
}

export function isCrmDealStage(v: unknown): v is CrmDealStageValue {
  return typeof v === "string" && (CRM_DEAL_STAGES as readonly string[]).includes(v);
}

export function isCrmActivityType(v: unknown): v is CrmActivityTypeValue {
  return typeof v === "string" && (CRM_ACTIVITY_TYPES as readonly string[]).includes(v);
}

export function isCrmSegmentEntity(v: unknown): v is CrmSegmentEntityValue {
  return typeof v === "string" && (CRM_SEGMENT_ENTITIES as readonly string[]).includes(v);
}
