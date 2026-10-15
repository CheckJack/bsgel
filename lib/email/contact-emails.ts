import { sendEmail } from "@/lib/email/send";
import { emailGreeting, emailLayout, escapeHtml } from "@/lib/email/layout";

/** Auto-reply to the customer after they submit the contact form. */
export async function sendContactAcknowledgementEmail(opts: {
  to: string;
  name?: string | null;
  subject: string;
}): Promise<boolean> {
  const greeting = emailGreeting(opts.name);
  const safeSubject = escapeHtml(opts.subject);

  return sendEmail({
    to: opts.to,
    subject: "Recebemos a sua mensagem — Bio Sculpture",
    html: emailLayout({
      title: "Mensagem recebida",
      preheader: "Recebemos a sua mensagem e a nossa equipa irá contactá-lo(a) em breve",
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">Recebemos a sua mensagem${
          opts.subject.trim()
            ? ` sobre <strong>${safeSubject}</strong>`
            : ""
        }.</p>
        <p style="margin:0 0 12px;">A nossa equipa irá contactá-lo(a) assim que possível.</p>
        <p style="margin:0;color:#666;font-size:13px;">Se não enviou esta mensagem, pode ignorar este e-mail.</p>
      `,
    }),
    text: `${greeting.replace(/<[^>]+>/g, "")}\n\nRecebemos a sua mensagem${
      opts.subject.trim() ? ` sobre "${opts.subject}"` : ""
    }.\n\nA nossa equipa irá contactá-lo(a) assim que possível.\n\nSe não enviou esta mensagem, pode ignorar este e-mail.`,
  });
}
