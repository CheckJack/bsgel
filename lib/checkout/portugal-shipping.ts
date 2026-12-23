import "server-only";

import {
  calculateShipping,
  type ShippingCalculationResult,
} from "@/lib/shipping";
import {
  formatPortugalPostalCode,
  isPortugalCountry,
  portugalShippingErrorMessage,
  type PortugalShippingErrorCode,
} from "@/lib/checkout/portugal-shipping-shared";

export * from "@/lib/checkout/portugal-shipping-shared";

export async function validatePortugalShippingForCheckout(opts: {
  postalCode?: string | null;
  country?: string | null;
  subtotalAfterDiscount: number;
  /** Coupon forcePaidShipping — charge zone rate even above free-shipping threshold. */
  ignoreFreeShippingThreshold?: boolean;
}): Promise<
  | {
      ok: true;
      postalCode: string;
      shipping: ShippingCalculationResult & { zoneFound: boolean };
    }
  | { ok: false; code: PortugalShippingErrorCode; error: string }
> {
  if (!isPortugalCountry(opts.country)) {
    return {
      ok: false,
      code: "COUNTRY_NOT_PORTUGAL",
      error: portugalShippingErrorMessage("COUNTRY_NOT_PORTUGAL"),
    };
  }

  if (!opts.postalCode || !String(opts.postalCode).trim()) {
    return {
      ok: false,
      code: "POSTAL_REQUIRED",
      error: portugalShippingErrorMessage("POSTAL_REQUIRED"),
    };
  }

  const formatted = formatPortugalPostalCode(opts.postalCode);
  if (!formatted) {
    return {
      ok: false,
      code: "INVALID_POSTAL_CODE",
      error: portugalShippingErrorMessage("INVALID_POSTAL_CODE"),
    };
  }

  const shipping = await calculateShipping(
    opts.subtotalAfterDiscount,
    formatted,
    {
      ignoreFreeShippingThreshold: Boolean(opts.ignoreFreeShippingThreshold),
    }
  );

  if (!shipping.zoneFound) {
    return {
      ok: false,
      code: "NO_SHIPPING_ZONE",
      error: portugalShippingErrorMessage("NO_SHIPPING_ZONE"),
    };
  }

  return { ok: true, postalCode: formatted, shipping };
}
