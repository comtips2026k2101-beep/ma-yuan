import 'server-only';
import { Resend } from 'resend';

export async function sendOrderEmail(subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const to = process.env.OWNER_EMAIL;
  if (!key || !from || !to) return { ok: false, reason: 'not_configured' };

  try {
    const resend = new Resend(key);
    const { error } = await resend.emails.send({ from, to, subject, html });
    if (error) return { ok: false, reason: 'api_error', detail: error.message };
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'network_error', detail: String(err) };
  }
}
