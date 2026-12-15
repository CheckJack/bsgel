export const CRM_CLIENT_TYPES = ["FINAL", "PROFESSIONAL"] as const;

export const CRM_COMMERCIAL_STATUSES = [
  "POTENTIAL",
  "NURTURING",
  "ACTIVE",
  "INACTIVE",
  "VIP",
  "LOST",
] as const;

export const CRM_LEAD_STAGES = [
  "NEW_LEAD",
  "NOT_CONTACTED",
  "FIRST_CONTACT",
  "INTEREST_SHOWN",
  "CATALOGUE_SENT",
  "PRICE_LIST_SENT",
  "NEGOTIATING",
  "AWAITING_DECISION",
  "FIRST_ORDER",
  "LOST",
] as const;

export const CRM_PERSON_ORIGINS = [
  "ONLINE_SHOP",
  "INSTAGRAM",
  "FACEBOOK",
  "TIKTOK",
  "GOOGLE",
  "FAIR_EVENT",
  "TRAINING",
  "REFERRAL",
  "DIRECT",
  "OTHER",
] as const;

export const CRM_COMMERCIAL_POTENTIALS = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "VERY_HIGH",
] as const;

export const CRM_TAG_GROUPS = [
  "GEO",
  "PROFESSION",
  "INTEREST",
  "COMMERCIAL",
  "RELATIONSHIP",
] as const;

export const CRM_FOLLOW_UP_TYPES = [
  "CALL",
  "EMAIL",
  "WHATSAPP",
  "SEND_CATALOGUE",
  "SEND_PRICE_LIST",
  "SEND_SAMPLES",
  "PRESENT_NEW_PRODUCTS",
  "PRESENT_NEWS",
  "PRESENT_TRAINING",
  "FOLLOW_ORDER",
  "FOLLOW_COMPLAINT",
  "RECOVER_CLIENT",
  "OTHER",
] as const;

export const CRM_FOLLOW_UP_STATUSES = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "POSTPONED",
  "CANCELLED",
  "AWAITING_REPLY",
] as const;

export const CRM_FOLLOW_UP_PRIORITIES = ["LOW", "NORMAL", "HIGH"] as const;

export const CRM_PERSON_EVENT_TYPES = [
  "NOTE",
  "FOLLOW_UP_CREATED",
  "FOLLOW_UP_DONE",
  "STAGE_CHANGED",
  "STATUS_CHANGED",
  "ORDER",
  "TAG",
  "SYSTEM",
] as const;

export const CRM_OPEN_FOLLOW_UP_STATUSES = [
  "TODO",
  "IN_PROGRESS",
  "POSTPONED",
  "AWAITING_REPLY",
] as const;

export const CRM_LEAD_COMMERCIAL_STATUSES = ["POTENTIAL", "NURTURING"] as const;

export type CrmClientTypeValue = (typeof CRM_CLIENT_TYPES)[number];
export type CrmCommercialStatusValue = (typeof CRM_COMMERCIAL_STATUSES)[number];
export type CrmLeadStageValue = (typeof CRM_LEAD_STAGES)[number];
export type CrmPersonOriginValue = (typeof CRM_PERSON_ORIGINS)[number];
export type CrmCommercialPotentialValue =
  (typeof CRM_COMMERCIAL_POTENTIALS)[number];
export type CrmTagGroupValue = (typeof CRM_TAG_GROUPS)[number];
export type CrmFollowUpTypeValue = (typeof CRM_FOLLOW_UP_TYPES)[number];
export type CrmFollowUpStatusValue = (typeof CRM_FOLLOW_UP_STATUSES)[number];
export type CrmFollowUpPriorityValue = (typeof CRM_FOLLOW_UP_PRIORITIES)[number];
export type CrmPersonEventTypeValue = (typeof CRM_PERSON_EVENT_TYPES)[number];

export function isCrmClientType(v: unknown): v is CrmClientTypeValue {
  return typeof v === "string" && (CRM_CLIENT_TYPES as readonly string[]).includes(v);
}

export function isCrmCommercialStatus(
  v: unknown
): v is CrmCommercialStatusValue {
  return (
    typeof v === "string" &&
    (CRM_COMMERCIAL_STATUSES as readonly string[]).includes(v)
  );
}

export function isCrmLeadStage(v: unknown): v is CrmLeadStageValue {
  return typeof v === "string" && (CRM_LEAD_STAGES as readonly string[]).includes(v);
}

export function isCrmPersonOrigin(v: unknown): v is CrmPersonOriginValue {
  return (
    typeof v === "string" && (CRM_PERSON_ORIGINS as readonly string[]).includes(v)
  );
}

export function isCrmCommercialPotential(
  v: unknown
): v is CrmCommercialPotentialValue {
  return (
    typeof v === "string" &&
    (CRM_COMMERCIAL_POTENTIALS as readonly string[]).includes(v)
  );
}

export function isCrmTagGroup(v: unknown): v is CrmTagGroupValue {
  return typeof v === "string" && (CRM_TAG_GROUPS as readonly string[]).includes(v);
}

export function isCrmFollowUpType(v: unknown): v is CrmFollowUpTypeValue {
  return (
    typeof v === "string" && (CRM_FOLLOW_UP_TYPES as readonly string[]).includes(v)
  );
}

export function isCrmFollowUpStatus(v: unknown): v is CrmFollowUpStatusValue {
  return (
    typeof v === "string" &&
    (CRM_FOLLOW_UP_STATUSES as readonly string[]).includes(v)
  );
}

export function isCrmFollowUpPriority(
  v: unknown
): v is CrmFollowUpPriorityValue {
  return (
    typeof v === "string" &&
    (CRM_FOLLOW_UP_PRIORITIES as readonly string[]).includes(v)
  );
}

/** Mainland PT + islands: first 2 digits of postal code → district name. */
export const PT_POSTAL_PREFIX_TO_DISTRICT: Record<string, string> = {
  "10": "Lisboa",
  "11": "Lisboa",
  "12": "Lisboa",
  "13": "Lisboa",
  "14": "Lisboa",
  "15": "Lisboa",
  "16": "Lisboa",
  "17": "Lisboa",
  "18": "Lisboa",
  "19": "Lisboa",
  "20": "Santarém",
  "21": "Setúbal",
  "22": "Santarém",
  "23": "Leiria",
  "24": "Leiria",
  "25": "Leiria",
  "26": "Lisboa",
  "27": "Lisboa",
  "28": "Setúbal",
  "29": "Setúbal",
  "30": "Coimbra",
  "31": "Coimbra",
  "32": "Coimbra",
  "33": "Coimbra",
  "34": "Viseu",
  "35": "Viseu",
  "36": "Viseu",
  "37": "Aveiro",
  "38": "Aveiro",
  "39": "Aveiro",
  "40": "Porto",
  "41": "Porto",
  "42": "Porto",
  "43": "Porto",
  "44": "Porto",
  "45": "Porto",
  "46": "Porto",
  "47": "Braga",
  "48": "Braga",
  "49": "Viana do Castelo",
  "50": "Vila Real",
  "51": "Vila Real",
  "52": "Bragança",
  "53": "Bragança",
  "54": "Vila Real",
  "60": "Castelo Branco",
  "61": "Castelo Branco",
  "62": "Guarda",
  "63": "Guarda",
  "64": "Guarda",
  "70": "Évora",
  "71": "Évora",
  "72": "Évora",
  "73": "Portalegre",
  "74": "Évora",
  "75": "Beja",
  "76": "Beja",
  "77": "Beja",
  "78": "Beja",
  "79": "Beja",
  "80": "Faro",
  "81": "Faro",
  "82": "Faro",
  "83": "Faro",
  "84": "Faro",
  "85": "Faro",
  "86": "Faro",
  "87": "Faro",
  "88": "Faro",
  "89": "Faro",
  "90": "Madeira",
  "91": "Madeira",
  "92": "Madeira",
  "93": "Madeira",
  "94": "Madeira",
  "95": "Açores",
  "96": "Açores",
  "97": "Açores",
  "98": "Açores",
  "99": "Açores",
};

export function districtFromPostalCode(
  postalCode: string | null | undefined
): string | null {
  if (!postalCode) return null;
  const digits = postalCode.replace(/\D/g, "");
  if (digits.length < 2) return null;
  return PT_POSTAL_PREFIX_TO_DISTRICT[digits.slice(0, 2)] || null;
}
