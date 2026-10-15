import { NextResponse } from "next/server";
import { z } from "zod";
import { sendEmail } from "@/lib/email/send";
import { CONTACT_INBOX_EMAIL } from "@/lib/email/config";
import { sendContactAcknowledgementEmail } from "@/lib/email/contact-emails";
import { emailLayout, escapeHtml } from "@/lib/email/layout";
import {
  clientIpFromRequest,
  rateLimit,
  tooManyRequestsResponse,
} from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  subject: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
});

export async function POST(req: Request) {
  try {
    const ip = clientIpFromRequest(req);
    const limited = rateLimit({
      key: `contact:ip:${ip}`,
      limit: 5,
      windowMs: 60 * 60_000,
    });
    if (!limited.ok) {
      return tooManyRequestsResponse(limited);
    }

    const body = await req.json();
    const data = schema.parse(body);

    const safeName = escapeHtml(data.name);
    const safeEmail = escapeHtml(data.email);
    const safeSubject = escapeHtml(data.subject);
    const safeMessage = escapeHtml(data.message).replace(/\n/g, "<br/>");

    const ok = await sendEmail({
      to: CONTACT_INBOX_EMAIL,
      replyTo: data.email,
      subject: `Contacto — ${data.subject}`,
      html: emailLayout({
        title: "Nova mensagem de contacto",
        preheader: `${data.name}: ${data.subject}`,
        bodyHtml: `
          <p style="margin:0 0 12px;">Recebeu uma nova mensagem através do formulário de contacto do site.</p>
          <p style="margin:0 0 8px;"><strong>Nome:</strong> ${safeName}</p>
          <p style="margin:0 0 8px;"><strong>Email:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
          <p style="margin:0 0 8px;"><strong>Assunto:</strong> ${safeSubject}</p>
          <p style="margin:16px 0 8px;"><strong>Mensagem:</strong></p>
          <p style="margin:0;padding:12px;background:#f9fafb;border-radius:8px;white-space:pre-wrap;">${safeMessage}</p>
        `,
      }),
      text: `Nova mensagem de contacto\n\nNome: ${data.name}\nEmail: ${data.email}\nAssunto: ${data.subject}\n\n${data.message}`,
    });

    if (!ok) {
      return NextResponse.json(
        { error: "Failed to send message", code: "SEND_FAILED" },
        { status: 502 }
      );
    }

    try {
      await sendContactAcknowledgementEmail({
        to: data.email,
        name: data.name,
        subject: data.subject,
      });
    } catch (err) {
      console.error("contact acknowledgement email failed:", err);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", code: "INVALID_INPUT" },
        { status: 400 }
      );
    }
    console.error("contact form error:", error);
    return NextResponse.json(
      { error: "Internal server error", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
