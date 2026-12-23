import { sendEmail } from "@/lib/email/send";
import { emailGreeting, emailLayout, escapeHtml } from "@/lib/email/layout";

/** Confirmation after The Bio Experience / Portal de Formação enrollment. */
export async function sendBioExperienceEnrollmentEmail(opts: {
  to: string;
  name?: string | null;
  language?: "pt" | "en";
}): Promise<boolean> {
  const lang = opts.language === "en" ? "en" : "pt";
  const greeting = emailGreeting(opts.name);
  const safeName = escapeHtml((opts.name || "").trim());

  if (lang === "en") {
    return sendEmail({
      to: opts.to,
      subject: "Enrollment received — The Bio Experience | Bio Sculpture",
      html: emailLayout({
        title: "Enrollment received",
        preheader:
          "Your registration for The Bio Experience was successful. Our team will send your access soon.",
        bodyHtml: `
          <p style="margin:0 0 12px;">${greeting}</p>
          <p style="margin:0 0 12px;">Thank you for registering for <strong>The Bio Experience</strong>.</p>
          <p style="margin:0 0 12px;">Your enrollment was successful. Our team will send you the credentials and the link to access the training platform shortly.</p>
          <p style="margin:0;color:#666;font-size:13px;">If you did not submit this form, you can ignore this email.</p>
        `,
      }),
      text: `${(opts.name || "").trim() ? `Hello ${opts.name},\n\n` : ""}Thank you for registering for The Bio Experience.\n\nYour enrollment was successful. Our team will send you the credentials and the link to access the training platform shortly.\n\nIf you did not submit this form, you can ignore this email.`,
    });
  }

  return sendEmail({
    to: opts.to,
    subject: "Inscrição recebida — The Bio Experience | Bio Sculpture",
    html: emailLayout({
      title: "Inscrição recebida",
      preheader:
        "A sua inscrição na The Bio Experience foi concluída. Em breve enviamos o acesso.",
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">Obrigado por se inscrever na <strong>The Bio Experience</strong>${
          safeName ? `, ${safeName}` : ""
        }.</p>
        <p style="margin:0 0 12px;">A sua inscrição foi concluída com sucesso. A nossa equipa irá enviar-lhe as credenciais e o link para aceder à plataforma de formação em breve.</p>
        <p style="margin:0;color:#666;font-size:13px;">Se não enviou este formulário, pode ignorar este e-mail.</p>
      `,
    }),
    text: `${(opts.name || "").trim() ? `Olá ${opts.name},\n\n` : ""}Obrigado por se inscrever na The Bio Experience.\n\nA sua inscrição foi concluída com sucesso. A nossa equipa irá enviar-lhe as credenciais e o link para aceder à plataforma de formação em breve.\n\nSe não enviou este formulário, pode ignorar este e-mail.`,
  });
}
