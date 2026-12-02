import { sendEmail } from "@/lib/email/send";
import { APP_URL } from "@/lib/email/config";
import { emailGreeting, emailLayout, escapeHtml } from "@/lib/email/layout";

function messagesUrl() {
  const base = (APP_URL || "").replace(/\/$/, "");
  return `${base}/dashboard/messages`;
}

function contactUrl() {
  const base = (APP_URL || "").replace(/\/$/, "");
  return `${base}/contact`;
}

export async function sendChatReplyEmail(opts: {
  to: string;
  name?: string | null;
  subjectLabel: string;
  preview: string;
  /** Contact-channel / guest replies: no customer Messages inbox. */
  viaContact?: boolean;
}): Promise<boolean> {
  const greeting = emailGreeting(opts.name);
  const safeSubject = escapeHtml(opts.subjectLabel);
  const safePreview = escapeHtml(opts.preview);
  const viaContact = Boolean(opts.viaContact);
  const url = viaContact ? contactUrl() : messagesUrl();

  const ctaHtml = viaContact
    ? `<p style="margin:0 0 12px;">Pode responder a este e-mail se precisar de acrescentar informação. A nossa equipa continua a acompanhar o seu pedido.</p>`
    : `<p style="margin:0 0 16px;">
          <a href="${url}" style="display:inline-block;background:#6B1839;color:#fff;text-decoration:none;padding:10px 16px;border-radius:4px;font-weight:600;">
            Ver conversa
          </a>
        </p>
        <p style="margin:0;color:#666;font-size:13px;">Pode fechar a janela do chat a qualquer momento — o pedido continua aberto até a nossa equipa o encerrar.</p>`;

  const textExtra = viaContact
    ? `Pode responder a este e-mail se precisar de acrescentar informação.`
    : `Ver conversa: ${url}`;

  return sendEmail({
    to: opts.to,
    subject: `Nova resposta — ${opts.subjectLabel} | Bio Sculpture`,
    html: emailLayout({
      title: "Nova resposta do suporte",
      preheader: `Recebeu uma resposta sobre ${opts.subjectLabel}`,
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">Tem uma nova resposta no seu pedido <strong>${safeSubject}</strong>.</p>
        <blockquote style="margin:0 0 16px;padding:12px 14px;border-left:3px solid #6B1839;background:#f7f5f2;color:#211f1c;">
          ${safePreview}
        </blockquote>
        ${ctaHtml}
      `,
    }),
    text: `Tem uma nova resposta no seu pedido "${opts.subjectLabel}".\n\n${opts.preview}\n\n${textExtra}`,
    disableClickTracking: true,
  });
}

export async function sendChatTicketClosedEmail(opts: {
  to: string;
  name?: string | null;
  subjectLabel: string;
  viaContact?: boolean;
}): Promise<boolean> {
  const greeting = emailGreeting(opts.name);
  const safeSubject = escapeHtml(opts.subjectLabel);
  const viaContact = Boolean(opts.viaContact);
  const url = viaContact ? contactUrl() : messagesUrl();

  const bodyExtra = viaContact
    ? `<p style="margin:0 0 12px;">Se ainda precisar de ajuda, envie-nos uma nova mensagem através da página de contacto.</p>
        <p style="margin:0 0 16px;">
          <a href="${url}" style="display:inline-block;background:#6B1839;color:#fff;text-decoration:none;padding:10px 16px;border-radius:4px;font-weight:600;">
            Contactar
          </a>
        </p>`
    : `<p style="margin:0 0 12px;">Pode continuar a ler o histórico na sua conta. Se ainda precisar de ajuda, abra um novo pedido e escolha um assunto.</p>
        <p style="margin:0 0 16px;">
          <a href="${url}" style="display:inline-block;background:#6B1839;color:#fff;text-decoration:none;padding:10px 16px;border-radius:4px;font-weight:600;">
            Abrir mensagens
          </a>
        </p>`;

  const textExtra = viaContact
    ? `Se ainda precisar de ajuda, contacte-nos em: ${url}`
    : `Pode ler o histórico ou abrir um novo pedido em: ${url}`;

  return sendEmail({
    to: opts.to,
    subject: `Pedido encerrado — ${opts.subjectLabel} | Bio Sculpture`,
    html: emailLayout({
      title: "Conversa encerrada",
      preheader: `O seu pedido ${opts.subjectLabel} foi encerrado`,
      bodyHtml: `
        <p style="margin:0 0 12px;">${greeting}</p>
        <p style="margin:0 0 12px;">O seu pedido <strong>${safeSubject}</strong> foi encerrado pela nossa equipa.</p>
        ${bodyExtra}
      `,
    }),
    text: `O seu pedido "${opts.subjectLabel}" foi encerrado.\n\n${textExtra}`,
    disableClickTracking: true,
  });
}
