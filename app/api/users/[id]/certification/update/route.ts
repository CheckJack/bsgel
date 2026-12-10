import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { z } from "zod"
import { withNotificationI18n } from "@/lib/notifications/i18n"
import { sendCertificationSubmittedEmail } from "@/lib/email/certification-alerts"
import { isBlockedBinCertificateDataUrl } from "@/lib/certificate-file"
import { persistCertificateUpload } from "@/lib/certificate-storage"

const updateUserCertificationSchema = z.object({
  certificationId: z.string().min(1, "Certification ID is required"),
  certificate: z.string().max(15 * 1024 * 1024, "Certificate file is too large (max 10MB original file)").nullable().optional(),
})

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Users can only update their own certification
    if (session.user.id !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const { certificationId, certificate } = updateUserCertificationSchema.parse(body)

    if (certificate && isBlockedBinCertificateDataUrl(certificate)) {
      return NextResponse.json(
        { error: "Binary (.bin) certificate files are not allowed" },
        { status: 400 }
      )
    }

    // Verify certification exists and is active
    const certification = await db.certification.findUnique({
      where: { id: certificationId },
    })

    if (!certification) {
      return NextResponse.json(
        { error: "Certification not found" },
        { status: 404 }
      )
    }

    if (!certification.isActive) {
      return NextResponse.json(
        { error: "Cannot assign inactive certification" },
        { status: 400 }
      )
    }

    if (certification.isSystem) {
      return NextResponse.json(
        { error: "Cannot assign a system certification to users" },
        { status: 400 }
      )
    }

    // Persist upload to disk when possible; status PENDING is the review signal.
    let storedCertificate: string | null = null
    if (certificate) {
      try {
        storedCertificate = await persistCertificateUpload(id, certificate)
      } catch (persistError) {
        console.error("Failed to persist certificate upload:", persistError)
        return NextResponse.json(
          { error: "Failed to store certificate file" },
          { status: 400 }
        )
      }
    }

    const user = await db.user.update({
      where: { id },
      data: {
        certificationId,
        certificateUrl: storedCertificate,
        certificationStatus: "PENDING",
        certificationReviewedAt: null,
        certificationReviewedById: null,
        certificationRejectionReason: null,
        certificationRejectedAt: null,
        certificationRejectedName: null,
      },
      include: {
        certification: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    // Create notification about certification change for the user
    try {
      await db.notification.create({
        data: {
          userId: id,
          type: "SYSTEM",
          title: "Certification Update Submitted",
          message: "Your certification change has been submitted and is pending review. We'll notify you once it's been reviewed.",
          linkUrl: "/dashboard/account-status",
          read: false,
          metadata: withNotificationI18n(
            { certificationId },
            {
              titleKey: "inApp.certificationUpdateSubmittedTitle",
              messageKey: "inApp.certificationUpdateSubmittedMessage",
            }
          ),
        },
      })

      // Admin to-do for pending cert review (non-fatal; deduped per user)
      if (certificate) {
        void import("@/lib/admin-todos").then(({ maybeCreateAutoTodo }) =>
          maybeCreateAutoTodo({
            event: "CERT_REVIEW",
            sourceId: id,
            vars: {
              id: id.slice(-8),
              name: user.name || user.email || "User",
            },
          })
        )
      }

      // Also create notification for all ADMINS
      const adminUsers = await db.user.findMany({
        where: { role: "ADMIN" },
        select: { id: true },
      })

      if (adminUsers.length > 0) {
        await db.notification.createMany({
          data: adminUsers.map(admin => ({
            userId: admin.id,
            type: "NEW_PROFESSIONAL_CERTIFICATION",
            title: "Updated Professional Certification",
            message: `${user.name || user.email} has updated their professional certification for review`,
            linkUrl: `/admin/customers?filter=pending&userId=${user.id}`,
            read: false,
            metadata: withNotificationI18n(
              {
                userId: user.id,
                name: user.name || user.email,
                customerName: user.name || user.email,
                isUpdate: true,
              },
              {
                titleKey: "inApp.updatedCertificationTitle",
                messageKey: "inApp.updatedCertificationMessage",
                params: { name: user.name || user.email || "" },
              }
            ),
          }))
        })
      }
    } catch (notificationError) {
      // Don't fail the request if notification creation fails
      console.error("Failed to create notification:", notificationError)
    }

    try {
      const to = (session.user.email || (user as { email?: string }).email || "").trim()
      if (to) {
        await sendCertificationSubmittedEmail({
          to,
          customerName: user.name || session.user.name || null,
          certificationName: certification.name,
        })
      }
    } catch (emailError) {
      console.error("Failed to send certification submitted email:", emailError)
    }

    return NextResponse.json({
      success: true,
      message: "Certification updated successfully. Your submission is pending review.",
      user: {
        id: user.id,
        certificationId: user.certificationId,
        certificateUrl: user.certificateUrl,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", details: error.errors },
        { status: 400 }
      )
    }

    console.error("Failed to update certification:", error)
    return NextResponse.json(
      { error: "Failed to update certification" },
      { status: 500 }
    )
  }
}

