// Schema-driven submission checks shared by every form.
// Pure functions only (no I/O, no globals), so they run unchanged in the Worker, in tests and in a browser.
// To add a form: write a schema next to newsletter.js. Nothing here changes.

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

/** Field rules, by name. Schemas refer to these; add a rule here when a new field type appears. */
export const rules = Object.freeze({
  email: (v) => v.length <= 254 && !/[\r\n\0]/.test(v) && EMAIL_RE.test(v),
  checked: (v) => v === 'on',
  line: (v) => v.length > 0 && v.length <= 100 && !/[\r\n\0]/.test(v), // safe in a mail header
  text: (v) => v.length > 0 && v.length <= 2000 && !/\0/.test(v),
});

/** Fields every protected form carries, besides its own. */
export const SYSTEM_FIELDS = Object.freeze(['ts', 'cf-turnstile-response']);

const MIN_FILL_MS = 3_000;        // faster than this is a script
const MAX_FILL_MS = 2 * 3600_000; // stale page or replayed form

/**
 * @param {FormData} fields
 * @param {{fields: Record<string, keyof typeof rules>, honeypots: string[]}} schema
 * @returns {'ok' | 'bot' | 'invalid'}
 */
export function checkSubmission(fields, schema, now = Date.now()) {
  const allowed = new Set([...Object.keys(schema.fields), ...schema.honeypots, ...SYSTEM_FIELDS]);
  for (const key of new Set(fields.keys())) {
    if (!allowed.has(key) || fields.getAll(key).length !== 1) return 'invalid'; // unknown or duplicated param
  }

  // A missing honeypot means the post did not come from the real form.
  if (schema.honeypots.some((name) => fields.get(name) !== '')) return 'bot';

  const ts = Number(fields.get('ts'));
  if (!Number.isSafeInteger(ts) || now - ts < MIN_FILL_MS || now - ts > MAX_FILL_MS) return 'bot';

  for (const [name, rule] of Object.entries(schema.fields)) {
    const value = fields.get(name);
    if (typeof value !== 'string' || !rules[rule](value.trim())) return 'invalid';
  }
  if (!fields.get('cf-turnstile-response')) return 'invalid';
  return 'ok';
}
