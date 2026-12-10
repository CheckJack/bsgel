import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { canUserPurchaseProduct } from "@/lib/certifications"
import { isCertificationPending } from "@/lib/certification-status"
import { findProductIdByParam } from "@/lib/products/resolve"

export const dynamic = "force-dynamic"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    return NextResponse.json({ signedIn: false }, { headers: { "Cache-Control": "no-store" } })
  }

  const { id: rawParam } = await params
  const productId = (await findProductIdByParam(rawParam)) || rawParam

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
