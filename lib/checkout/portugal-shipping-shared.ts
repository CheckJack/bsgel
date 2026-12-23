/** Client-safe Portugal shipping helpers — no Prisma / db imports. */

export const PORTUGAL_COUNTRY_NAME = "Portugal";

export type PortugalShippingErrorCode =
  | "COUNTRY_NOT_PORTUGAL"
  | "INVALID_POSTAL_CODE"
  | "NO_SHIPPING_ZONE"
  | "POSTAL_REQUIRED";

const ERROR_MESSAGES: Record<PortugalShippingErrorCode, string> = {
  COUNTRY_NOT_PORTUGAL: "We only deliver within Portugal.",
  INVALID_POSTAL_CODE: "Enter a valid Portuguese postal code (XXXX-XXX).",
  NO_SHIPPING_ZONE:
    "We do not deliver to this postal code. Please check it or contact support.",
  POSTAL_REQUIRED: "Postal code is required for shipping.",
};

/** Accept Portugal / PT / PRT (case-insensitive). Empty is treated as Portugal. */
export function isPortugalCountry(country?: string | null): boolean {
  const c = (country || "").trim().toLowerCase();
  if (!c) return true;
  return c === "portugal" || c === "pt" || c === "prt";
}

/** Normalize to XXXX-XXX, or null if not exactly 7 digits. */
export function formatPortugalPostalCode(postalCode?: string | null): string | null {
  if (!postalCode || typeof postalCode !== "string") return null;
  const digits = postalCode.replace(/\D/g, "");
  if (digits.length !== 7) return null;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

/** Mask input while typing as XXXX-XXX (max 7 digits). */
export function maskPortugalPostalCodeInput(input: string): string {
  const digits = String(input || "").replace(/\D/g, "").slice(0, 7);
  if (digits.length === 0) return "";
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function isValidPortugalPostalFormat(postalCode?: string | null): boolean {
  return formatPortugalPostalCode(postalCode) !== null;
}

export function portugalShippingErrorMessage(
  code: PortugalShippingErrorCode
): string {
  return ERROR_MESSAGES[code];
}
