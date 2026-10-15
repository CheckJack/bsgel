import { sendEmail } from "@/lib/email/send";
import { emailGreeting, emailLayout, escapeHtml } from "@/lib/email/layout";
import { SITE_URL } from "@/lib/email/config";

export async function sendCertificationApprovedEmail(opts: {
  to: string;
  customerName: string | null;
  certificationName: string;
}) {
  const dashboardUrl = `${SITE_URL}/dashboard/account-status`;
  const greeting = emailGreeting(opts.customerName);
  const cert = escapeHtml(opts.certificationName);

  await sendEmail({
    to: opts.to,
    subject: `Certificação aprovada — ${opts.certificationName}`,
    html: emailLayout({
      title: "Certificação aprovada",
      preheader: `A sua certificação ${opts.certificationName} foi aprovada`,
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">A sua certificação <strong>${cert}</strong> foi aprovada.</p>
        <p style="margin:0 0 12px;">Já tem acesso completo às funcionalidades e produtos profissionais.</p>
      `,
    }),
    text: `${greeting.replace(/<[^>]+>/g, "")}\n\nA sua certificação ${opts.certificationName} foi aprovada.\n\n${dashboardUrl}`,
  });
}

export async function sendCertificationRejectedEmail(opts: {
  to: string;
  customerName: string | null;
  certificationName?: string | null;
  reason: string;
}) {
  const dashboardUrl = `${SITE_URL}/dashboard/account-status`;
  const greeting = emailGreeting(opts.customerName);
  const reason = escapeHtml(opts.reason);
  const certName = opts.certificationName?.trim() || null;
  const cert = certName ? escapeHtml(certName) : null;
  const subject = certName
    ? `Certificação recusada — ${certName}`
    : "Certificação recusada";
  const preheader = certName
    ? `A sua certificação ${certName} não foi aprovada`
    : "A sua certificação não foi aprovada";

  const certSentence = cert
    ? `A sua certificação <strong>${cert}</strong> não foi aprovada.`
    : "A sua certificação não foi aprovada.";
  const certSentenceText = certName
    ? `A sua certificação ${certName} não foi aprovada.`
    : "A sua certificação não foi aprovada.";

  await sendEmail({
    to: opts.to,
    subject,
    html: emailLayout({
      title: "Certificação recusada",
      preheader,
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">${certSentence}</p>
        <p style="margin:0 0 12px;"><strong>Motivo:</strong></p>
        <p style="margin:0 0 12px; padding:12px; background:#f9fafb; border-radius:8px; white-space:pre-wrap;">${reason}</p>
        <p style="margin:0 0 12px;">Pode atualizar a sua certificação na área de cliente e voltar a submeter.</p>
      `,
    }),
    text: `${greeting.replace(/<[^>]+>/g, "")}\n\n${certSentenceText}\n\nMotivo: ${opts.reason}\n\n${dashboardUrl}`,
  });
}

/** Admin manually changed or removed an approved certification. */
export async function sendCertificationChangedEmail(opts: {
  to: string;
  customerName: string | null;
  previousName?: string | null;
  newName?: string | null;
}) {
  const dashboardUrl = `${SITE_URL}/dashboard/account-status`;
  const greeting = emailGreeting(opts.customerName);
  const previousName = opts.previousName?.trim() || null;
  const newName = opts.newName?.trim() || null;
  const prev = previousName ? escapeHtml(previousName) : null;
  const next = newName ? escapeHtml(newName) : null;

  let subject: string;
  let title: string;
  let preheader: string;
  let bodyHtml: string;
  let textBody: string;

  if (!newName) {
    subject = "Certificação atualizada — Bio Sculpture";
    title = "Certificação removida";
    preheader = "A sua certificação profissional foi atualizada";
    bodyHtml = `
      <p style="margin:0 0 12px;">${greeting}</p>
      <p style="margin:0 0 12px;">A sua certificação profissional${prev ? ` (<strong>${prev}</strong>)` : ""} foi removida pela nossa equipa.</p>
      <p style="margin:0 0 12px;">Se tiver dúvidas, contacte-nos ou consulte o estado da conta.</p>
    `;
    textBody = `${greeting.replace(/<[^>]+>/g, "")}\n\nA sua certificação profissional${previousName ? ` (${previousName})` : ""} foi removida.\n\n${dashboardUrl}`;
  } else if (previousName && previousName !== newName) {
    subject = `Certificação atualizada — ${newName}`;
    title = "Certificação atualizada";
    preheader = `A sua certificação foi alterada para ${newName}`;
    bodyHtml = `
      <p style="margin:0 0 12px;">${greeting}</p>
      <p style="margin:0 0 12px;">A nossa equipa atualizou a sua certificação de <strong>${prev}</strong> para <strong>${next}</strong>.</p>
      <p style="margin:0 0 12px;">O acesso a produtos e funcionalidades profissionais reflete agora esta alteração.</p>
    `;
    textBody = `${greeting.replace(/<[^>]+>/g, "")}\n\nA sua certificação foi alterada de ${previousName} para ${newName}.\n\n${dashboardUrl}`;
  } else {
    subject = `Certificação atribuída — ${newName}`;
    title = "Certificação atribuída";
    preheader = `Foi-lhe atribuída a certificação ${newName}`;
    bodyHtml = `
      <p style="margin:0 0 12px;">${greeting}</p>
      <p style="margin:0 0 12px;">A nossa equipa atribuiu-lhe a certificação <strong>${next}</strong>.</p>
      <p style="margin:0 0 12px;">Já tem acesso às funcionalidades e produtos associados a esta certificação.</p>
    `;
    textBody = `${greeting.replace(/<[^>]+>/g, "")}\n\nFoi-lhe atribuída a certificação ${newName}.\n\n${dashboardUrl}`;
  }

  await sendEmail({
    to: opts.to,
    subject,
    html: emailLayout({
      title,
      preheader,
      bodyHtml,
    }),
    text: textBody,
  });
}

/** After client uploads or re-uploads a certificate for review. */
export async function sendCertificationSubmittedEmail(opts: {
  to: string;
  customerName: string | null;
  certificationName?: string | null;
}) {
  const dashboardUrl = `${SITE_URL}/dashboard/account-status`;
  const greeting = emailGreeting(opts.customerName);
  const certName = opts.certificationName?.trim() || null;
  const cert = certName ? escapeHtml(certName) : null;
  const certSentence = cert
    ? `Recebemos o seu certificado para <strong>${cert}</strong>.`
    : "Recebemos o seu certificado.";
  const certSentenceText = certName
    ? `Recebemos o seu certificado para ${certName}.`
    : "Recebemos o seu certificado.";

  await sendEmail({
    to: opts.to,
    subject: certName
      ? `Certificação em análise — ${certName}`
      : "Certificação em análise — Bio Sculpture",
    html: emailLayout({
      title: "Certificação em análise",
      preheader: "O seu certificado está a ser revisto pela nossa equipa",
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">${certSentence}</p>
        <p style="margin:0 0 12px;">A nossa equipa irá analisar a submissão e notificá-lo(a) assim que houver uma decisão.</p>
      `,
    }),
    text: `${greeting.replace(/<[^>]+>/g, "")}\n\n${certSentenceText}\n\n${dashboardUrl}`,
  });
}
