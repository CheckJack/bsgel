import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { hash, compare } from "bcryptjs";
import { z } from "zod";
import { parseStoredShippingAddress, stringifyCheckoutShipping } from "@/lib/checkout/checkout-address";
import {
  isCertificationApproved,
  isCertificationPending,
  isCertificationRejected,
  isDownloadableCertificate,
} from "@/lib/certification-status";

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        image: true,
        shippingAddress: true,
        billingNif: true,
        billingAddress: true,
        billingPostalCode: true,
        certificationId: true,
        certificateUrl: true,
        certificationStatus: true,
        certificationRejectionReason: true,
        certificationRejectedAt: true,
        certificationRejectedName: true,
        createdAt: true,
        updatedAt: true,
        certification: {
          select: {
            id: true,
            name: true,
            isSystem: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Pending submissions keep certificationId; resolve name even if relation edge cases apply
    let pendingCertificationName: string | null = null;
    if (isCertificationPending(user) && user.certificationId) {
      if (user.certification?.id === user.certificationId) {
        pendingCertificationName = user.certification.name;
      } else {
        const pendingCert = await db.certification.findUnique({
          where: { id: user.certificationId },
          select: { name: true },
        });
        pendingCertificationName = pendingCert?.name || null;
      }
    }

    const isPending = isCertificationPending(user);
    const isApproved = isCertificationApproved(user) && !user.certification?.isSystem;
    const isRejected = isCertificationRejected(user);
    const isFinalClient = !!user.certification?.isSystem && !isPending && !isApproved;

    let accountType: "professional" | "final_client" | "customer" = "customer";
    if (isPending || isApproved || isRejected) {
      accountType = "professional";
    } else if (isFinalClient) {
      accountType = "final_client";
    }

    let status: "pending" | "approved" | "rejected" | "active" = "active";
    if (isPending) status = "pending";
    else if (isApproved) status = "approved";
    else if (isRejected) status = "rejected";

    let shippingAddress = user.shippingAddress;
    let billingNif = user.billingNif;
    let billingAddress = user.billingAddress;
    let billingPostalCode = user.billingPostalCode;
    const parsedSaved = parseStoredShippingAddress(shippingAddress);

    if (!parsedSaved) {
      const lastOrder = await db.order.findFirst({
        where: { userId: session.user.id, shippingAddress: { not: null } },
        orderBy: { createdAt: "desc" },
        select: {
          shippingAddress: true,
          billingNif: true,
          billingAddress: true,
          billingPostalCode: true,
        },
      });
      const fromOrder = parseStoredShippingAddress(lastOrder?.shippingAddress);
      if (fromOrder) {
        if (!fromOrder.email) fromOrder.email = user.email || "";
        if (!fromOrder.phone && user.phone) fromOrder.phone = user.phone;
        if (!fromOrder.firstName && !fromOrder.lastName && user.name) {
          const parts = user.name.trim().split(/\s+/);
          fromOrder.firstName = parts[0] || "";
          fromOrder.lastName = parts.slice(1).join(" ");
        }
        shippingAddress = stringifyCheckoutShipping(fromOrder);
      }
      if (!billingNif && lastOrder?.billingNif) billingNif = lastOrder.billingNif;
      if (!billingAddress && lastOrder?.billingAddress) {
        billingAddress = lastOrder.billingAddress;
      }
      if (!billingPostalCode && lastOrder?.billingPostalCode) {
        billingPostalCode = lastOrder.billingPostalCode;
      }
    } else {
      if (!parsedSaved.email) parsedSaved.email = user.email || "";
      if (!parsedSaved.phone && user.phone) parsedSaved.phone = user.phone;
      if (!parsedSaved.firstName && !parsedSaved.lastName && user.name) {
        const parts = user.name.trim().split(/\s+/).filter(Boolean);
        parsedSaved.firstName = parts[0] || "";
        parsedSaved.lastName = parts.slice(1).join(" ");
      }
      shippingAddress = stringifyCheckoutShipping(parsedSaved);
    }

    return NextResponse.json({
      user: {
        ...user,
        shippingAddress,
        billingNif,
        billingAddress,
        billingPostalCode,
        accountStatus: {
          type: accountType,
          status,
          isPending,
          isApproved,
          isRejected,
          isFinalClient,
          certification: user.certification
            ? {
                id: user.certification.id,
                name: user.certification.name,
                isSystem: user.certification.isSystem,
              }
            : pendingCertificationName && user.certificationId
              ? {
                  id: user.certificationId,
                  name: pendingCertificationName,
                  isSystem: false,
                }
              : null,
          pendingCertificationName,
          certificateUploaded: isDownloadableCertificate(user.certificateUrl),
          rejectionReason: user.certificationRejectionReason,
          rejectedAt: user.certificationRejectedAt,
          rejectedCertificationName: user.certificationRejectedName,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      },
    });
  } catch (error) {
    console.error("Failed to fetch profile:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile" },
      { status: 500 }
    );
  }
}

const updateProfileSchema = z.object({
  name: z.string().nullable().optional(),
  email: z.string().email().optional(),
  currentPassword: z.string().optional(),
  newPassword: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().min(6, "Password must be at least 6 characters").optional()
  ),
  image: z.preprocess(
    (val) => val === "" ? null : val,
    z.union([
      z.string(), // Accept any string (URLs or base64 data URLs)
      z.null()
    ]).optional()
  ),
  shippingAddress: z.string().nullable().optional(),
  billingNif: z.string().max(32).nullable().optional(),
  billingAddress: z.string().max(8000).nullable().optional(),
  billingPostalCode: z.string().max(16).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
}).refine(
  (data) => {
    // If newPassword is provided and not empty, currentPassword must also be provided
    if (data.newPassword && data.newPassword.trim() !== "" && !data.currentPassword) {
      return false;
    }
    return true;
  },
  {
    message: "Current password is required to change password",
    path: ["currentPassword"],
  }
);

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    
    // Filter out undefined values to avoid schema issues
    const filteredBody = Object.fromEntries(
      Object.entries(body).filter(([_, value]) => value !== undefined)
    );
    
    const validatedData = updateProfileSchema.parse(filteredBody);

    // Get current user
    const user = await db.user.findUnique({
      where: { id: session.user.id },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Prepare update data
    const updateData: {
      name?: string | null;
      email?: string;
      password?: string;
      image?: string | null;
      shippingAddress?: string | null;
      billingNif?: string | null;
      billingAddress?: string | null;
      billingPostalCode?: string | null;
      phone?: string | null;
    } = {};

    // Update name if provided
    if (validatedData.name !== undefined) {
      updateData.name = validatedData.name === "" || validatedData.name === null ? undefined : validatedData.name;
    }

    // Update email if provided
    if (validatedData.email !== undefined) {
      // Check if email is already taken by another user
      const existingUser = await db.user.findUnique({
        where: { email: validatedData.email },
      });

      if (existingUser && existingUser.id !== session.user.id) {
        return NextResponse.json(
          { error: "Email is already taken" },
          { status: 400 }
        );
      }

      updateData.email = validatedData.email;
    }

    // Update password if provided
    if (validatedData.newPassword && validatedData.newPassword.trim() !== "") {
      if (!validatedData.currentPassword || validatedData.currentPassword.trim() === "") {
        return NextResponse.json(
          { error: "Current password is required to change password" },
          { status: 400 }
        );
      }

      // Verify current password
      const isPasswordValid = await compare(
        validatedData.currentPassword,
        user.password
      );

      if (!isPasswordValid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }

      // Hash new password
      updateData.password = await hash(validatedData.newPassword, 10);
    }

    // Update image if provided
    if (validatedData.image !== undefined) {
      const imageValue = validatedData.image === "" || validatedData.image === null ? null : validatedData.image;
      console.log("Updating image:", imageValue ? `Base64 length: ${imageValue.length}` : "null");
      updateData.image = imageValue;
    }

    // Update shipping address if provided
    if (validatedData.shippingAddress !== undefined) {
      updateData.shippingAddress = validatedData.shippingAddress === "" || validatedData.shippingAddress === null ? null : validatedData.shippingAddress;
    }

    if (validatedData.billingNif !== undefined) {
      const v = validatedData.billingNif?.trim() ?? "";
      updateData.billingNif = v === "" ? null : v;
    }

    if (validatedData.billingAddress !== undefined) {
      const v = validatedData.billingAddress?.trim() ?? "";
      updateData.billingAddress = v === "" ? null : validatedData.billingAddress;
    }

    if (validatedData.billingPostalCode !== undefined) {
      const v = validatedData.billingPostalCode?.trim() ?? "";
      updateData.billingPostalCode = v === "" ? null : v;
    }

    if (validatedData.phone !== undefined) {
      const v = validatedData.phone?.trim() ?? "";
      updateData.phone = v === "" ? null : v;
    }

    // Update user
    try {
      const updatedUser = await db.user.update({
        where: { id: session.user.id },
        data: updateData as any,
        select: {
          id: true,
          email: true,
          name: true,
          image: true,
          role: true,
          shippingAddress: true,
          billingNif: true,
          billingAddress: true,
          billingPostalCode: true,
          phone: true,
        },
      });

      console.log("User updated successfully:", {
        id: updatedUser.id,
        email: updatedUser.email,
        image: updatedUser.image ? `Base64 length: ${updatedUser.image.length}` : "null",
      });

      return NextResponse.json({
        message: "Profile updated successfully",
        user: updatedUser,
      });
    } catch (dbError: any) {
      console.error("Database update error:", dbError);
      // Check if it's a value too long error
      if (dbError.code === "P2000" || dbError.message?.toLowerCase().includes("value too long") || dbError.message?.toLowerCase().includes("character varying")) {
        return NextResponse.json(
          { 
            error: "Image is too large. The database field needs to be updated to support larger images. Please contact support.",
            details: dbError.message,
            code: dbError.code,
          },
          { status: 500 }
        );
      }
      throw dbError;
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("Validation error:", error.errors);
      return NextResponse.json(
        { 
          error: "Invalid input", 
          details: error.errors.map(err => ({
            field: err.path.join("."),
            message: err.message
          }))
        },
        { status: 400 }
      );
    }

    // Handle Prisma errors
    if (error && typeof error === "object" && "code" in error) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Email is already taken" },
          { status: 400 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json(
          { error: "User not found" },
          { status: 404 }
        );
      }
    }

    console.error("Failed to update profile:", error);
    return NextResponse.json(
      { 
        error: "Failed to update profile",
        message: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    );
  }
}

