/**
 * One-off: send branded test email with current public/email-logo.png (CID).
 * Usage: node scripts/send-logo-test-email.mjs tiagolpc98@gmail.com
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import nodemailer from "nodemailer";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
dotenv.config({ path: path.join(root, ".env") });
dotenv.config({ path: path.join(root, ".env.local"), override: true });

const to = (process.argv[2] || "").trim();
if (!to || !to.includes("@")) {
  console.error("Usage: node scripts/send-logo-test-email.mjs <email>");
  process.exit(1);
}

const siteUrl = (
  process.env.EMAIL_SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXTAUTH_URL ||
  "https://biosculpture.pt"
).replace(/\/$/, "");

const logoPath = path.join(root, "public", "email-logo.png");
if (!fs.existsSync(logoPath)) {
  console.error("Missing", logoPath);
  process.exit(1);
}

const logoCid = "biosculpture-logo";
const logoWidth = 148;
const year = new Date().getFullYear();
const host = siteUrl.replace(/^https?:\/\//, "");

const html = `<!DOCTYPE html>
<html lang="pt-PT">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Teste de logo — Bio Sculpture</title></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e8e8e8;">
        <tr>
          <td style="padding:28px 32px 20px;border-bottom:1px solid #eee;">
            <a href="${siteUrl}" style="text-decoration:none;display:inline-block;">
              <img src="cid:${logoCid}" alt="Bio Sculpture" width="${logoWidth}" style="display:block;border:0;outline:none;height:auto;max-width:100%;width:${logoWidth}px;" />
            </a>
          </td>
        </tr>
        <tr>
          <td style="padding:28px 32px;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#333;">
            <p style="margin:0 0 16px;">Olá,</p>
            <p style="margin:0 0 16px;">Este é um email de teste do novo logo em todos os emails transaccionais Bio Sculpture.</p>
            <p style="margin:0;">Se o logo acima estiver correcto, está tudo ok.</p>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 32px 28px;border-top:1px solid #eee;font-family:Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#888;">
            <p style="margin:0 0 8px;">© ${year} Bio Sculpture. Todos os direitos reservados.</p>
            <p style="margin:0;"><a href="${siteUrl}" style="color:#888;">${host}</a></p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

const user = process.env.BREVO_SMTP_LOGIN || process.env.SMTP_USER;
const pass = process.env.BREVO_SMTP_KEY || process.env.SMTP_PASS;
const smtpHost = process.env.SMTP_HOST || (user && pass ? "smtp-relay.brevo.com" : undefined);
const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
const from =
  process.env.BREVO_FROM ||
  process.env.SMTP_FROM ||
  process.env.SMTP_USER ||
  "noreply@biosculpture.com";

if (!smtpHost || !user || !pass) {
  console.error("SMTP not configured");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: smtpHost,
  port,
  secure: port === 465,
  auth: { user, pass },
});

const info = await transporter.sendMail({
  from,
  to,
  subject: "Teste de logo — Bio Sculpture",
  html,
  text: "Teste do novo logo Bio Sculpture nos emails transaccionais.",
  headers: {
    "X-Mailin-Track": "false",
    "X-Mailin-Track-Clicks": "false",
    "X-Mailin-Track-Opens": "false",
  },
  attachments: [
    {
      filename: "bio-sculpture-logo.png",
      content: fs.readFileSync(logoPath),
      contentType: "image/png",
      cid: logoCid,
      contentDisposition: "inline",
    },
  ],
});

console.log("Sent OK to", to, info.messageId || "");
