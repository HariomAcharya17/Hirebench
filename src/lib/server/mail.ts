import "server-only";
import { db, schema } from "@/db";
import { escapeHtml } from "@/lib/text";

export function appUrl(path = "") {
  return `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}${path}`;
}

interface Mail {
  to: string;
  subject: string;
  /** Plain paragraphs. They are escaped, so user-provided text can't inject HTML. */
  paragraphs: string[];
  details?: [string, string][];
  action?: { label: string; path: string };
}

function render(m: Mail) {
  const p = m.paragraphs.map((t) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#27272a">${escapeHtml(t)}</p>`).join("");
  const details = m.details?.length
    ? `<table style="width:100%;border-collapse:collapse;margin:4px 0 18px;font-size:14px">${m.details
        .map(
          ([k, v]) =>
            `<tr><td style="padding:8px 0;color:#71717a;width:38%;border-top:1px solid #f4f4f5">${escapeHtml(k)}</td><td style="padding:8px 0;color:#18181b;border-top:1px solid #f4f4f5">${escapeHtml(v)}</td></tr>`,
        )
        .join("")}</table>`
    : "";
  const action = m.action
    ? `<p style="margin:22px 0"><a href="${escapeHtml(appUrl(m.action.path))}" style="background:#4338ca;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px;display:inline-block">${escapeHtml(m.action.label)}</a></p>`
    : "";
  const html = `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<div style="font-weight:700;font-size:16px;color:#18181b;margin-bottom:16px">Hirebench</div>
<div style="background:#fff;border-radius:16px;padding:28px;border:1px solid #e4e4e7">${p}${details}${action}</div>
<p style="font-size:12px;color:#a1a1aa;margin-top:16px">You get this email because you applied through Hirebench. Sign in to see the full status of your application.</p>
</div></body></html>`;
  const text = [...m.paragraphs, ...(m.details ?? []).map(([k, v]) => `${k}: ${v}`), m.action ? `${m.action.label}: ${appUrl(m.action.path)}` : ""].filter(Boolean).join("\n\n");
  return { html, text };
}

type Transport = { sendMail: (o: Record<string, unknown>) => Promise<unknown> };
let transport: Transport | null | undefined;
async function getTransport(): Promise<Transport | null> {
  if (transport !== undefined) return transport;
  if (!process.env.SMTP_HOST) return (transport = null);
  const nodemailer = await import("nodemailer");
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transport;
}

/** Sends the email, or saves it to the Outbox when SMTP isn't set up. Never throws. */
export async function sendMail(m: Mail) {
  const { html, text } = render(m);
  let status: "sent" | "saved" | "failed" = "saved";
  let error: string | null = null;
  try {
    const t = await getTransport();
    if (t) {
      await t.sendMail({ from: process.env.MAIL_FROM || "Hirebench <no-reply@example.com>", to: m.to, subject: m.subject, html, text });
      status = "sent";
    }
  } catch (e) {
    status = "failed";
    error = e instanceof Error ? e.message.slice(0, 300) : String(e);
    console.error("Email failed:", error);
  }
  await db.insert(schema.outbox).values({ to: m.to, subject: m.subject, html, text, status, error });
  return status;
}
