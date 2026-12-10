import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAdminAction, extractRequestInfo, createChangeDetails } from "@/lib/admin-logger"
import { sendCertificationApprovedEmail, sendCertificationChangedEmail } from "@/lib/email/certification-alerts"
import { withNotificationI18n } from "@/lib/notifications/i18n"
import { isCertificationPending } from "@/lib/certification-status"
import { hash } from "bcryptjs"
import { z } from "zod"

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  role: z.enum(["USER", "ADMIN"]).optional(),
  permissions: z.record(z.enum(["allow", "deny"])).optional(),
  isActive: z.boolean().optional(),
  certificationId: z.string().nullable().optional(),
  adminNotes: z.string().max(10000).nullable().optional(),
})

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Users can view their own data, admins can view any user
    if (session.user.role !== "ADMIN" && session.user.id !== id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const isAdmin = session.user.role === "ADMIN"

    if (!isAdmin) {
      const user = await db.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          marketingConsent: true,
          role: true,
          permissions: true,
          isActive: true,
          lastLoginAt: true,
          certificationId: true,
          certificateUrl: true,
          certificationStatus: true,
          createdAt: true,
          updatedAt: true,
          certification: { select: { id: true, name: true } },
          orders: { select: { total: true } },
        },
      })

      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 })
      }

      const totalSpent = user.orders.reduce(
        (sum, order) => sum + parseFloat(order.total.toString()),
        0
      )

      let certification = null
      if (user.certification) {
        certification = {
          ...user.certification,
          pending: isCertificationPending(user),
        }
      }

      return NextResponse.json({
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        marketingConsent: user.marketingConsent,
        role: user.role,
        permissions: user.permissions,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        certificationId: user.certificationId,
        certification,
        certificateUrl: user.certificateUrl,
        certificationStatus: user.certificationStatus,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        totalSpent,
        orderCount: user.orders.length,
      })
    }

    const [user, orderCount, spentAgg, chatThreads] = await Promise.all([
      db.user.findUnique({
        where: { id },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          marketingConsent: true,
          role: true,
          permissions: true,
          isActive: true,
          lastLoginAt: true,
          certificationId: true,
          certificateUrl: true,
          certificationStatus: true,
          createdAt: true,
          updatedAt: true,
          shippingAddress: true,
          billingNif: true,
          billingAddress: true,
          billingPostalCode: true,
          adminNotes: true,
          certification: { select: { id: true, name: true } },
          orders: {
            select: {
              id: true,
              total: true,
              status: true,
              createdAt: true,
              shippingAddress: true,
              billingNif: true,
              billingAddress: true,
              billingPostalCode: true,
              shopPaymentMethod: true,
              manualPaymentStatus: true,
            },
            orderBy: { createdAt: "desc" },
            take: 30,
          },
        },
      }),
      db.order.count({ where: { userId: id } }),
      db.order.aggregate({
        where: { userId: id, status: { not: "CANCELLED" } },
        _sum: { total: true },
      }),
      db.chatMessage.findMany({
        where: { userId: id },
        select: {
          id: true,
          message: true,
          adminResponse: true,
          readByAdmin: true,
          createdAt: true,
          updatedAt: true,
          replies: {
            select: { id: true, body: true, createdAt: true },
            orderBy: { createdAt: "desc" },
            take: 3,
          },
        },
        orderBy: { updatedAt: "desc" },
        take: 15,
      }),
    ])

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const totalSpent = Number(spentAgg._sum.total ?? 0)

    let certification = null
    if (user.certification) {
      certification = {
        ...user.certification,
        pending: isCertificationPending(user),
      }
    }

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      marketingConsent: user.marketingConsent,
      role: user.role,
      permissions: user.permissions,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      certificationId: user.certificationId,
      certification,
      certificateUrl: user.certificateUrl,
      certificationStatus: user.certificationStatus,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      totalSpent,
      orderCount,
      shippingAddress: user.shippingAddress,
      billingNif: user.billingNif,
      billingAddress: user.billingAddress,
      billingPostalCode: user.billingPostalCode,
      adminNotes: user.adminNotes,
      orders: user.orders.map((order) => ({
        id: order.id,
        total: order.total.toString(),
        status: order.status,
        createdAt: order.createdAt,
        shippingAddress: order.shippingAddress,
        billingNif: order.billingNif,
        billingAddress: order.billingAddress,
        billingPostalCode: order.billingPostalCode,
        shopPaymentMethod: order.shopPaymentMethod,
        manualPaymentStatus: order.manualPaymentStatus,
      })),
      chatThreads: chatThreads.map((thread) => ({
        id: thread.id,
        message: thread.message,
        adminResponse: thread.adminResponse,
        readByAdmin: thread.readByAdmin,
        createdAt: thread.createdAt,
        updatedAt: thread.updatedAt,
        latestReplies: [...thread.replies].reverse(),
      })),
    })
  } catch (error) {
    console.error("Failed to fetch user:", error)
    return NextResponse.json(
      { error: "Failed to fetch user" },
      { status: 500 }
    )
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admins can update users
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await req.json()
    const updateData = updateUserSchema.parse(body)

    // Check if user exists
    const existingUser = await db.user.findUnique({
      where: { id },
      include: {
        certification: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    if (!existingUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Store user before update for logging (without sensitive data)
    const userBefore = {
      name: existingUser.name,
      email: existingUser.email,
      role: existingUser.role,
      permissions: existingUser.permissions,
      isActive: existingUser.isActive,
      certificationId: existingUser.certificationId,
      certification: existingUser.certification,
    }

    // If email is being updated, check if new email already exists
    if (updateData.email && updateData.email !== existingUser.email) {
      const emailExists = await db.user.findUnique({
        where: { email: updateData.email },
      })

      if (emailExists) {
        return NextResponse.json(
          { error: "Email already exists" },
          { status: 400 }
        )
      }
    }

    // Prepare update data
    const dataToUpdate: any = {}
    if (updateData.name !== undefined) {
      dataToUpdate.name = updateData.name.trim()
    }
    if (updateData.email !== undefined) {
      dataToUpdate.email = updateData.email
    }
    if (updateData.role !== undefined) {
      dataToUpdate.role = updateData.role
    }
    if (updateData.permissions !== undefined) {
      dataToUpdate.permissions = updateData.permissions
    }
    if (updateData.isActive !== undefined) {
      dataToUpdate.isActive = updateData.isActive
    }
    let approvedCertification: { id: string; name: string } | null = null
    let certificationRemoved = false
    const previousCertificationName = existingUser.certification?.name ?? null
    const previousCertificationId = existingUser.certificationId ?? null
    const wasPending =
      isCertificationPending(existingUser) ||
      (!!existingUser.certificationId && !existingUser.certification)

    if (updateData.certificationId !== undefined) {
      if (updateData.certificationId === null || updateData.certificationId === "") {
        dataToUpdate.certification = { disconnect: true }
        // Keep file for records; clear pending via explicit status.
        dataToUpdate.certificationStatus = "NONE"
        dataToUpdate.certificationReviewedAt = null
        dataToUpdate.certificationReviewedBy = { disconnect: true }
        if (previousCertificationId) {
          certificationRemoved = true
        }
      } else {
        // Validate certification exists and is active
        const cert = await db.certification.findUnique({
          where: { id: updateData.certificationId },
        })
        if (!cert) {
          return NextResponse.json(
            { error: "Certification not found" },
            { status: 404 }
          )
        }
        if (!cert.isActive) {
          return NextResponse.json(
            { error: "Cannot assign inactive certification" },
            { status: 400 }
          )
        }
        if (cert.isSystem) {
          return NextResponse.json(
            { error: "Cannot assign a system certification to users" },
            { status: 400 }
          )
        }
        dataToUpdate.certification = { connect: { id: updateData.certificationId } }
        // Approve/assign: keep uploaded file; mark APPROVED explicitly.
        dataToUpdate.certificationStatus = "APPROVED"
        dataToUpdate.certificationReviewedAt = new Date()
        dataToUpdate.certificationReviewedBy = { connect: { id: session.user.id } }
        dataToUpdate.certificationRejectionReason = null
        dataToUpdate.certificationRejectedAt = null
        dataToUpdate.certificationRejectedName = null
        if (cert.id !== previousCertificationId) {
          approvedCertification = { id: cert.id, name: cert.name }
        }
      }
    }
    if (updateData.password !== undefined) {
      // Hash the new password
      dataToUpdate.password = await hash(updateData.password, 10)
    }
    if (updateData.adminNotes !== undefined) {
      const notes = updateData.adminNotes?.trim() ?? ""
      dataToUpdate.adminNotes = notes === "" ? null : notes
    }

    const isFirstApproval =
      !!approvedCertification && (wasPending || !existingUser.certification)
    const isCertChange =
      !!approvedCertification &&
      !!previousCertificationId &&
      previousCertificationId !== approvedCertification.id &&
      !wasPending

    // Update user
    const user = await db.user.update({
      where: { id: id },
      include: {
        orders: {
          select: {
            total: true,
          },
        },
        certification: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      data: dataToUpdate,
    })

    if (isFirstApproval && approvedCertification) {
      const certName = approvedCertification.name
      try {
        await db.notification.create({
          data: {
            userId: id,
            type: "CERTIFICATION_APPROVED",
            title: "Certification Approved",
            message: `Your certification "${certName}" has been approved. You now have full access to professional features and products.`,
            linkUrl: "/dashboard/account-status",
            read: false,
            metadata: {
              certificationId: approvedCertification.id,
              certificationName: certName,
            },
          },
        })
      } catch (notificationError) {
        console.error("Failed to create certification approval notification:", notificationError)
      }

      try {
        await sendCertificationApprovedEmail({
          to: user.email,
          customerName: user.name,
          certificationName: certName,
        })
      } catch (emailError) {
        console.error("Failed to send certification approval email:", emailError)
      }
    } else if (isCertChange && approvedCertification) {
      const certName = approvedCertification.name
      try {
        await db.notification.create({
          data: {
            userId: id,
            type: "SYSTEM",
            title: "Certification updated",
            message: previousCertificationName
              ? `Your certification was changed from "${previousCertificationName}" to "${certName}".`
              : `Your certification was updated to "${certName}".`,
            linkUrl: "/dashboard/account-status",
            read: false,
            metadata: withNotificationI18n(
              {
                kind: "CERTIFICATION_CHANGED",
                certificationId: approvedCertification.id,
                certificationName: certName,
                certName,
                previousCertificationName,
              },
              {
                titleKey: "inApp.certificationChangedTitle",
                messageKey: "inApp.certificationChangedMessage",
                params: {
                  certName,
                  previousName: previousCertificationName || "",
                },
              }
            ),
          },
        })
      } catch (notificationError) {
        console.error("Failed to create certification change notification:", notificationError)
      }

      try {
        await sendCertificationChangedEmail({
          to: user.email,
          customerName: user.name,
          previousName: previousCertificationName,
          newName: certName,
        })
      } catch (emailError) {
        console.error("Failed to send certification change email:", emailError)
      }
    } else if (certificationRemoved) {
      try {
        await db.notification.create({
          data: {
            userId: id,
            type: "SYSTEM",
            title: "Certification removed",
            message: previousCertificationName
              ? `Your certification "${previousCertificationName}" was removed.`
              : "Your professional certification was removed.",
            linkUrl: "/dashboard/account-status",
            read: false,
            metadata: withNotificationI18n(
              {
                kind: "CERTIFICATION_REMOVED",
                previousCertificationName,
                certName: previousCertificationName,
              },
              {
                titleKey: "inApp.certificationRemovedTitle",
                messageKey: "inApp.certificationRemovedMessage",
                params: {
                  certName: previousCertificationName || "",
                },
              }
            ),
          },
        })
      } catch (notificationError) {
        console.error("Failed to create certification removal notification:", notificationError)
      }

      try {
        await sendCertificationChangedEmail({
          to: user.email,
          customerName: user.name,
          previousName: previousCertificationName,
          newName: null,
        })
      } catch (emailError) {
        console.error("Failed to send certification removal email:", emailError)
      }
    }

    // Calculate total spent and order count
    const totalSpent = user.orders.reduce(
      (sum, order) => sum + parseFloat(order.total.toString()),
      0
    )
    const orderCount = user.orders.length

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      marketingConsent: user.marketingConsent,
      role: user.role,
      permissions: user.permissions,
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      certification: user.certification ? {
        id: user.certification.id,
        name: user.certification.name,
      } : null,
      certificateUrl: user.certificateUrl,
      createdAt: user.createdAt,
      totalSpent,
      orderCount,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", details: error.errors },
        { status: 400 }
      )
    }

    console.error("Failed to update user:", error)
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 }
    )
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only admins can delete users
    if (session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Prevent deleting yourself
    if (session.user.id === id) {
      return NextResponse.json(
        { error: "Cannot delete your own account" },
        { status: 400 }
      )
    }

    // Check if user exists
    const user = await db.user.findUnique({
      where: { id: id },
    })

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Store user info for logging (without sensitive data)
    const userInfo = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    }

    // Delete user (cascade will handle related records like cart, orders, etc.)
    await db.user.delete({
      where: { id: id },
    })

    // Log admin action
    const { ipAddress, userAgent } = extractRequestInfo(req);
    await logAdminAction({
      userId: session.user.id!,
      actionType: "DELETE" as any,
      resourceType: "User",
      resourceId: id,
      description: `Deleted user "${userInfo.email}"`,
      details: {
        before: userInfo,
      },
      ipAddress,
      userAgent,
      metadata: {
        url: req.url,
        method: "DELETE",
      },
    });

    return NextResponse.json({ message: "User deleted successfully" })
  } catch (error) {
    console.error("Failed to delete user:", error)
    return NextResponse.json(
      { error: "Failed to delete user" },
      { status: 500 }
    )
  }
}

