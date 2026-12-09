/*
 * Email for the booking backend, sent through Resend's HTTP API.
 *
 *   RESEND_API_KEY  enables sending
 *   ENQUIRY_FROM    sender on your verified domain, e.g.
 *                   "SHOTBYGAFAR <bookings@shotbygafar.com>" — required to
 *                   email clients (Resend's test sender can only email you)
 *   ENQUIRY_TO      where your notifications go (default contact@shotbygafar.com)
 *   SITE_URL        public origin for links (default https://www.shotbygafar.com)
 */
import "server-only";

export const SITE_URL = (
  process.env.SITE_URL || "https://www.shotbygafar.com"
).replace(/\/+$/, "");
export const OWNER_EMAIL = process.env.ENQUIRY_TO || "contact@shotbygafar.com";
export const INSTAGRAM_DM = "https://ig.me/m/shot.by.gafar";
export const INSTAGRAM = "https://www.instagram.com/shot.by.gafar/";

const FROM = process.env.ENQUIRY_FROM || "SHOTBYGAFAR <onboarding@resend.dev>";

export const mailConfigured = () => Boolean(process.env.RESEND_API_KEY);
export const clientMailConfigured = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.ENQUIRY_FROM);

type Mail = {
  to: string;
  subject: string;
  /** Paragraphs of plain text; a line starting "• " renders as a detail row. */
  body: string[];
  button?: { label: string; href: string };
  replyTo?: string;
};

function escape(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function render(mail: Mail): { html: string; text: string } {
  const paras = mail.body
    .map(p =>
      p.startsWith("• ")
        ? `<p style="margin:0 0 6px;font:13px/1.5 ui-monospace,Menlo,monospace;color:#444">${escape(p.slice(2))}</p>`
        : `<p style="margin:0 0 14px;font:15px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1a1a">${escape(p).replace(/\n/g, "<br>")}</p>`
    )
    .join("");
  const button = mail.button
    ? `<p style="margin:22px 0 8px"><a href="${escape(mail.button.href)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font:600 14px -apple-system,Segoe UI,Helvetica,Arial,sans-serif">${escape(mail.button.label)}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f3ec;padding:24px 12px">
<div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e5e0;border-radius:12px;padding:28px 26px">
<p style="margin:0 0 22px;font:600 12px ui-monospace,Menlo,monospace;letter-spacing:.2em;color:#111">SHOTBYGAFAR</p>
${paras}${button}
<p style="margin:26px 0 0;padding-top:16px;border-top:1px solid #eee;font:12px/1.6 ui-monospace,Menlo,monospace;color:#888">
SHOTBYGAFAR · Gaffy Studios Ltd<br>
<a href="${INSTAGRAM}" style="color:#888">Instagram</a> · <a href="${INSTAGRAM_DM}" style="color:#888">Message</a> · <a href="${SITE_URL}" style="color:#888">shotbygafar.com</a>
</p></div></body></html>`;
  const text = [
    ...mail.body.map(p => (p.startsWith("• ") ? p.slice(2) : p)),
    ...(mail.button ? ["", `${mail.button.label}: ${mail.button.href}`] : []),
    "",
    "— SHOTBYGAFAR",
  ].join("\n\n");
  return { html, text };
}

async function send(mail: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const { html, text } = render(mail);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [mail.to],
        subject: mail.subject,
        html,
        text,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Notify you. Works with just RESEND_API_KEY. */
export function mailOwner(mail: Omit<Mail, "to">) {
  return send({ ...mail, to: OWNER_EMAIL });
}

/** Email one of your own addresses (e.g. a studio sign-in link). */
export function mailOwnerTo(to: string, mail: Omit<Mail, "to">) {
  return send({ ...mail, to });
}

/** Email a client. Needs ENQUIRY_FROM on a verified domain. */
export function mailClient(mail: Mail) {
  if (!clientMailConfigured()) return Promise.resolve(false);
  return send({ replyTo: OWNER_EMAIL, ...mail });
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export function prettyDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const pounds = (pence: number) =>
  `£${(pence / 100).toLocaleString("en-GB", {
    minimumFractionDigits: pence % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

export const payUrl = (token: string) => `${SITE_URL}/pay/${token}`;
export const studioUrl = (path = "") => `${SITE_URL}/studio${path}`;
