// Adapter for Cloudflare's Turnstile siteverify API.
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export async function verifyTurnstile({ token, ip, secret, action, hostname }) {
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  body.append('idempotency_key', crypto.randomUUID());

  const res = await fetch(VERIFY_URL, { method: 'POST', body });
  if (!res.ok) return false;
  const out = await res.json();
  // The token must be fresh, issued for this form and for our own site.
  return out.success === true && out.action === action && out.hostname === hostname;
}
