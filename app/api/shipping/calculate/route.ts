import { NextResponse } from "next/server"
import { validatePortugalShippingForCheckout } from "@/lib/checkout/portugal-shipping"

export async function POST(req: Request) {
  try {
    const { subtotal, postalCode, country, forcePaidShipping } = await req.json()

    if (typeof subtotal !== "number" || subtotal < 0) {
      return NextResponse.json(
        { error: "Invalid subtotal. Must be a non-negative number." },
        { status: 400 }
      )
    }

    if (!postalCode || typeof postalCode !== "string") {
      return NextResponse.json(
        { error: "Postal code is required.", code: "POSTAL_REQUIRED" },
        { status: 400 }
      )
    }

    const validated = await validatePortugalShippingForCheckout({
      postalCode,
      country: typeof country === "string" ? country : "Portugal",
      subtotalAfterDiscount: subtotal,
      ignoreFreeShippingThreshold: Boolean(forcePaidShipping),
    })

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.error, code: validated.code },
        { status: 400 }
      )
    }

    return NextResponse.json(validated.shipping)
  } catch (error) {
    console.error("Failed to calculate shipping:", error)
    return NextResponse.json({ error: "Failed to calculate shipping" }, { status: 500 })
  }
}
