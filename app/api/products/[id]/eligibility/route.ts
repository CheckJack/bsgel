import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { canUserPurchaseProduct } from "@/lib/certifications"
import { canGuestPurchaseProduct } from "@/lib/guest-purchase"
import { isCertificationPending } from "@/lib/certification-status"
import { findProductIdByParam } from "@/lib/products/resolve"

export const dynamic = "force-dynamic"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const { id: rawParam } = await params
  const productId = (await findProductIdByParam(rawParam)) || rawParam

  if (!session?.user?.id) {
    const guestAccess = await canGuestPurchaseProduct(productId)
    return NextResponse.json(
      {
        signedIn: false,
        canPurchase: guestAccess.canPurchase,
        guestAllowed: guestAccess.canPurchase,
        code: guestAccess.code ?? null,
        certificationName: guestAccess.certificationName ?? null,
        certificationPending: false,
      },
      { headers: { "Cache-Control": "no-store" } }
    )
  }

  const [access, user] = await Promise.all([
    canUserPurchaseProduct(session.user.id, productId),
    db.user.findUnique({
      where: { id: session.user.id },
      select: { certificateUrl: true, certificationStatus: true },
    }),
  ])

  const certificationPending = user ? isCertificationPending(user) : false

  return NextResponse.json(
    {
      signedIn: true,
      canPurchase: access.canPurchase,
      code: access.code ?? null,
      certificationName: access.certificationName ?? null,
      certificationPending,
    },
    { headers: { "Cache-Control": "no-store" } }
  )
}
