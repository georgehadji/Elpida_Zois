// Reusable pipeline steps. Each export is a factory (configure once, reuse in any route).
// Order in a route: cheapest checks first, network calls last.
import { json } from './http.js';
import { checkSubmission } from '../../shared/forms/core.js';
import { verifyTurnstile } from './turnstile.js';

const FORM_TYPES = ['multipart/form-data', 'application/x-www-form-urlencoded'];

export const allowMethods = (...methods) => ({ request }) =>
  methods.includes(request.method) ? undefined : json(405, { ok: false }, { Allow: methods.join(', ') });

/** CSRF: only pages on ALLOWED_ORIGIN may post. */
export const sameOrigin = () => ({ request, env }) => {
  if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return json(403, { ok: false });
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return json(403, { ok: false });
};

/** Uses a Workers rate-limit binding, keyed by client IP. */
export const rateLimit = (binding) => async (ctx) => {
  ctx.ip = ctx.request.headers.get('CF-Connecting-IP') ?? '';
  const { success } = await ctx.env[binding].limit({ key: ctx.ip || 'unknown' });
  if (!success) return json(429, { ok: false });
};

/** Size-capped form parser. Sets ctx.fields. */
export const formBody = (maxBytes) => async (ctx) => {
  const type = ctx.request.headers.get('Content-Type') ?? '';
  if (!FORM_TYPES.some((t) => type.startsWith(t))) return json(415, { ok: false });
  if (Number(ctx.request.headers.get('Content-Length')) > maxBytes) return json(413, { ok: false });

  // Re-check the real size: Content-Length can be missing or false.
  const raw = await ctx.request.arrayBuffer();
  if (raw.byteLength > maxBytes) return json(413, { ok: false });
  try {
    ctx.fields = await new Response(raw, { headers: { 'Content-Type': type } }).formData();
  } catch {
    return json(400, { ok: false });
  }
};

/** Applies a shared form schema. Bots get the same 200 as people: they learn nothing. */
export const validate = (schema) => ({ fields }) => {
  const verdict = checkSubmission(fields, schema);
  if (verdict === 'bot') return json(200);
  if (verdict === 'invalid') return json(400, { ok: false });
};

/** Server-side Turnstile check; a failed token is dropped silently. */
export const turnstile = (action) => async ({ fields, ip, env }) => {
  const ok = await verifyTurnstile({
    token: String(fields.get('cf-turnstile-response')),
    ip,
    secret: env.TURNSTILE_SECRET,
    action,
    hostname: new URL(env.ALLOWED_ORIGIN).hostname,
  });
  if (!ok) return json(200);
};
