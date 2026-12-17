// Skickar ett mejl via Resends REST-API (https://resend.com/docs/api-reference/emails/send-email).
// Nyckeln RESEND_API_KEY och svarsadressen MAIL_REPLY_TO är Secrets. MAIL_FROM står i wrangler.jsonc.
// Idempotency-Key gör att Resend inte skickar samma mejl två gånger om vi provar igen inom 24 timmar.

const TIMEOUT_MS = 10_000;

// svarTill: en annan svarsadress än MAIL_REPLY_TO, till exempel besökaren som skrev i en kundsidas formulär.
export async function skickaResend(env, { till, amne, text, nyckel, bilagor = [], svarTill }, fetchImpl = fetch) {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return { ok: false, error: 'not_configured' };
  const body = { from: env.MAIL_FROM, to: [till], subject: amne, text };
  if (svarTill) body.reply_to = svarTill;
  else if (env.MAIL_REPLY_TO) body.reply_to = env.MAIL_REPLY_TO;
  // Bilagor (fakturor och avtal som PDF) skickas base64-kodade: https://resend.com/docs/api-reference/emails/send-email
  if (bilagor.length) body.attachments = bilagor.map((b) => ({ filename: b.filnamn, content: b.innehall }));
  try {
    const res = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': nyckel },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: `Resend ${res.status}: ${String(data?.message || '').slice(0, 150)}` };
    return { ok: true, id: data?.id || null };
  } catch (error) {
    return { ok: false, error: `Nätfel: ${String(error?.message || error).slice(0, 150)}` };
  }
}
