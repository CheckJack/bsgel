import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { calculateShipping } from "@/lib/shipping"
import { parseStoredShippingAddress } from "@/lib/checkout/checkout-address"
import { formatPortugalPostalCode } from "@/lib/checkout/portugal-shipping"

export const dynamic = "force-dynamic"

type ZoneHint = { name: string; freeShippingThreshold: number | null }

/**
 * Read-only hint for the cart free-shipping bar. Uses the shopper's saved
 * shipping address zone when known; otherwise the lowest active threshold
 * (Continental), plus the other zones so the UI can caveat islands.
 */
export async function GET() {
  const session = await getServerSession(authOptions)

  try {
    const zones = await db.shippingZone.findMany({
      where: { isActive: true },
      select: { name: true, freeShippingThreshold: true },
      orderBy: { postalCodeStart: "asc" },
    })
    const zoneHints: ZoneHint[] = zones.map((z) => ({
      name: z.name,
      freeShippingThreshold:
        z.freeShippingThreshold == null ? null : Number(z.freeShippingThreshold),
    }))

    // Guests: default zone hint only (no saved address). Logged-in cert flow unchanged.
    if (!session?.user?.id) {
      const zone =
        zoneHints
          .filter((z) => z.freeShippingThreshold != null)
          .sort((a, b) => (a.freeShippingThreshold ?? 0) - (b.freeShippingThreshold ?? 0))[0] ??
        null
      const otherThreshold = zoneHints
        .filter((z) => z.name !== zone?.name && z.freeShippingThreshold != null)
        .map((z) => z.freeShippingThreshold as number)
        .sort((a, b) => b - a)[0]
      return NextResponse.json(
        {
          zone,
          fromSavedAddress: false,
          otherZonesThreshold: otherThreshold ?? null,
        },
        { headers: { "Cache-Control": "no-store" } }
      )
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { shippingAddress: true },
    })
    const saved = parseStoredShippingAddress(user?.shippingAddress)
    const savedPostal = formatPortugalPostalCode(saved?.postalCode)

    let zone: ZoneHint | null = null
    let fromSavedAddress = false
    if (savedPostal) {
      const result = await calculateShipping(0, savedPostal)
      if (result.zoneFound) {
        zone = { name: result.shippingZone, freeShippingThreshold: result.freeShippingThreshold }
        fromSavedAddress = true
      }
    }

    if (!zone) {
      zone =
        zoneHints
          .filter((z) => z.freeShippingThreshold != null)
          .sort((a, b) => (a.freeShippingThreshold ?? 0) - (b.freeShippingThreshold ?? 0))[0] ??
        null
    }

    const otherThreshold = zoneHints
      .filter((z) => z.name !== zone?.name && z.freeShippingThreshold != null)
      .map((z) => z.freeShippingThreshold as number)
      .sort((a, b) => b - a)[0]

    return NextResponse.json(
      {
        zone,
        fromSavedAddress,
        otherZonesThreshold: fromSavedAddress ? null : (otherThreshold ?? null),
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (error) {
    console.error("Failed to build shipping hint:", error)
    return NextResponse.json({ zone: null, fromSavedAddress: false, otherZonesThreshold: null })
  }
}
