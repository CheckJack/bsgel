import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { sendBioExperienceEnrollmentEmail } from "@/lib/email/bio-experience-emails";
import {
  clientIpFromRequest,
  rateLimit,
  tooManyRequestsResponse,
} from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(6).max(40),
  email: z.string().trim().email().max(200),
  profession: z.string().trim().min(1).max(120),
  language: z.enum(["pt", "en"]).optional(),
});

export async function POST(req: Request) {
  try {
    const ip = clientIpFromRequest(req);
    const limited = rateLimit({
      key: `bio-experience:ip:${ip}`,
      limit: 8,
      windowMs: 60 * 60_000,
    });
    if (!limited.ok) {
      return tooManyRequestsResponse(limited);
    }

    const body = await req.json();
    const data = schema.parse(body);
    const email = data.email.toLowerCase();

    const enrollment = await db.bioExperienceEnrollment.create({
      data: {
        name: data.name,
        phone: data.phone,
        email,
        profession: data.profession,
        status: "NEW",
      },
    });

    try {
      await db.notification.create({
        data: {
          type: "SYSTEM",
          title: "Nova inscrição — Portal de Formação",
          message: `${data.name} · ${data.profession} · ${email}`,
          linkUrl: "/admin/portal-formacao",
          metadata: {
            enrollmentId: enrollment.id,
            email,
            name: data.name,
            profession: data.profession,
          },
        },
      });
    } catch (notificationError) {
      console.error("bio-experience notification failed:", notificationError);
    }

    try {
      await sendBioExperienceEnrollmentEmail({
        to: email,
        name: data.name,
        language: data.language === "en" ? "en" : "pt",
      });
    } catch (err) {
      console.error("bio-experience enrollment email failed:", err);
    }

    return NextResponse.json({ success: true, id: enrollment.id });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", code: "INVALID_INPUT" },
        { status: 400 }
      );
    }
    console.error("bio-experience enrollment error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
