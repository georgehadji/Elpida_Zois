// Run: node --test worker/newsletter.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { checkFields } from './newsletter.js';

const NOW = 1_800_000_000_000;
const good = (over = {}) => {
  const f = new FormData();
  const base = { email: 'maria@example.gr', consent: 'on', ts: String(NOW - 10_000), 'cf-turnstile-response': 'tok', nl_ref: '', nl_extra: '', nl_note: '' };
  for (const [k, v] of Object.entries({ ...base, ...over })) if (v !== undefined) f.append(k, v);
  return f;
};

test('real submission passes', () => assert.equal(checkFields(good(), NOW), 'ok'));

test('each honeypot catches bots', () => {
  for (const hp of ['nl_ref', 'nl_extra', 'nl_note']) {
    assert.equal(checkFields(good({ [hp]: 'x' }), NOW), 'bot', hp);
    assert.equal(checkFields(good({ [hp]: undefined }), NOW), 'bot', `${hp} missing`);
  }
});

test('time trap', () => {
  assert.equal(checkFields(good({ ts: String(NOW - 500) }), NOW), 'bot');
  assert.equal(checkFields(good({ ts: String(NOW - 3 * 3600_000) }), NOW), 'bot');
  assert.equal(checkFields(good({ ts: 'abc' }), NOW), 'bot');
});

test('bad input is rejected', () => {
  for (const email of ['', 'no-at', 'a@b', 'x@example.gr\r\nBcc: y@z.com', `${'a'.repeat(250)}@ex.gr`, '<s>@ex.gr'])
    assert.equal(checkFields(good({ email }), NOW), 'invalid', email);
  assert.equal(checkFields(good({ consent: undefined }), NOW), 'invalid');
  assert.equal(checkFields(good({ 'cf-turnstile-response': '' }), NOW), 'invalid');
  assert.equal(checkFields(good({ admin: '1' }), NOW), 'invalid');
  const dup = good(); dup.append('email', 'b@example.gr');
  assert.equal(checkFields(dup, NOW), 'invalid');
});

test('request guards', async () => {
  const env = { ALLOWED_ORIGIN: 'https://elpidazois.com', RATE_LIMITER: { limit: async () => ({ success: true }) } };
  const form = { 'Content-Type': 'application/x-www-form-urlencoded', Origin: env.ALLOWED_ORIGIN };
  const post = (headers, body = 'a=1', e = env) =>
    worker.fetch(new Request('https://elpidazois.com/api/newsletter', { method: 'POST', headers, body }), e);

  assert.equal((await worker.fetch(new Request('https://elpidazois.com/api/newsletter'), env)).status, 405);
  assert.equal((await post({ ...form, Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post({ ...form, 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await post({ ...form, 'Content-Type': 'application/json' })).status, 415);
  assert.equal((await post(form, 'x='.padEnd(9000, 'a'))).status, 413);
  assert.equal((await post(form, 'a=1', { ...env, RATE_LIMITER: { limit: async () => ({ success: false }) } })).status, 429);
  assert.equal((await post(form, 'admin=1')).status, 400);
});
