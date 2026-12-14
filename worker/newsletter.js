// Cloudflare Worker: POST /api/newsletter
// Bindings (wrangler.toml): TURNSTILE_SECRET (secret), ALLOWED_ORIGIN (var, e.g. "https://elpidazois.com"),
// RATE_LIMITER (rate-limit binding, e.g. 5 requests / 60 s per key), SUBSCRIBERS (KV namespace).
//
// Layers, cheapest first: method → origin → size/type → rate limit → field allowlist →
// honeypots → time trap → validation → Turnstile (server-side) → store.
// Bot-detected requests get the same 200 as real ones, so bots learn nothing.

export const HONEYPOTS = ['nl_ref', 'nl_extra', 'nl_note'];
const ALLOWED_FIELDS = new Set(['email', 'consent', 'ts', 'cf-turnstile-response', ...HONEYPOTS]);
const MAX_BODY = 8 * 1024;          // bytes; a real submission is under 3 KB
const MIN_FILL_MS = 3_000;          // faster than this is a script
const MAX_FILL_MS = 2 * 3600_000;   // stale page or replayed form
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};
const reply = (status, body = { ok: status < 300 }) => new Response(JSON.stringify(body), { status, headers: HEADERS });

/** Pure checks on the submitted fields. Returns 'ok' | 'bot' | 'invalid'. */
export function checkFields(fields, now = Date.now()) {
  for (const key of fields.keys()) if (!ALLOWED_FIELDS.has(key)) return 'invalid';
  for (const key of fields.keys()) if (fields.getAll(key).length !== 1) return 'invalid'; // no duplicated params

  if (HONEYPOTS.some((name) => (fields.get(name) ?? '') !== '')) return 'bot';
  if (HONEYPOTS.some((name) => !fields.has(name))) return 'bot'; // posted without loading the real form

  const ts = Number(fields.get('ts'));
  if (!Number.isSafeInteger(ts) || now - ts < MIN_FILL_MS || now - ts > MAX_FILL_MS) return 'bot';

  const email = String(fields.get('email') ?? '').trim();
  if (email.length > 254 || /[\r\n\0]/.test(email) || !EMAIL_RE.test(email)) return 'invalid';
  if (fields.get('consent') !== 'on') return 'invalid';
  if (!fields.get('cf-turnstile-response')) return 'invalid';
  return 'ok';
}

async function turnstileOk(token, ip, env) {
  const body = new FormData();
  body.append('secret', env.TURNSTILE_SECRET);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  body.append('idempotency_key', crypto.randomUUID());
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  if (!res.ok) return false;
  const out = await res.json();
  return out.success === true && out.action === 'newsletter' && out.hostname === new URL(env.ALLOWED_ORIGIN).hostname;
}

async function sha256(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...HEADERS, Allow: 'POST' } });

    // CSRF: only our own pages may post here.
    if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return reply(403);
    const site = request.headers.get('Sec-Fetch-Site');
    if (site && site !== 'same-origin') return reply(403);

    const type = request.headers.get('Content-Type') ?? '';
    if (!type.startsWith('multipart/form-data') && !type.startsWith('application/x-www-form-urlencoded')) return reply(415);
    if (Number(request.headers.get('Content-Length')) > MAX_BODY) return reply(413);

    const ip = request.headers.get('CF-Connecting-IP') ?? '';
    const { success } = await env.RATE_LIMITER.limit({ key: ip || 'unknown' });
    if (!success) return reply(429);

    // Re-check the real size: Content-Length can be missing or false.
    const raw = await request.arrayBuffer();
    if (raw.byteLength > MAX_BODY) return reply(413);
    let fields;
    try {
      fields = await new Request(request.url, { method: 'POST', headers: { 'Content-Type': type }, body: raw }).formData();
    } catch {
      return reply(400);
    }

    const verdict = checkFields(fields);
    if (verdict === 'bot') return reply(200);       // silent drop
    if (verdict === 'invalid') return reply(400, { ok: false });
    if (!(await turnstileOk(String(fields.get('cf-turnstile-response')), ip, env))) return reply(200); // silent drop

    // Store as pending; the key is a hash so KV listings don't expose addresses.
    // shortcut: no confirmation email yet; add double opt-in (signed link, 48 h) before launch.
    const email = String(fields.get('email')).trim().toLowerCase();
    const key = `sub:${await sha256(email)}`;
    if (!(await env.SUBSCRIBERS.get(key))) {
      await env.SUBSCRIBERS.put(key, JSON.stringify({ email, consentAt: new Date().toISOString(), status: 'pending' }));
    }
    return reply(200); // same answer for new and known addresses: no address enumeration
  },
};
