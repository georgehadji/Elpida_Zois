import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSubmission } from './core.js';
import { newsletter } from './newsletter.js';

const NOW = 1_800_000_000_000;
const form = (over = {}) => {
  const base = { email: 'maria@example.gr', consent: 'on', ts: String(NOW - 10_000), 'cf-turnstile-response': 'tok', nl_ref: '', nl_extra: '', nl_note: '' };
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...over })) if (v !== undefined) f.append(k, v);
  return f;
};
const check = (over) => checkSubmission(form(over), newsletter, NOW);

test('real submission passes', () => assert.equal(check(), 'ok'));

test('every honeypot catches bots, filled or missing', () => {
  for (const hp of newsletter.honeypots) {
    assert.equal(check({ [hp]: 'x' }), 'bot', hp);
    assert.equal(check({ [hp]: undefined }), 'bot', `${hp} missing`);
  }
});

test('time trap', () => {
  assert.equal(check({ ts: String(NOW - 500) }), 'bot');
  assert.equal(check({ ts: String(NOW - 3 * 3600_000) }), 'bot');
  assert.equal(check({ ts: 'abc' }), 'bot');
});

test('bad input is rejected', () => {
  for (const email of ['', 'no-at', 'a@b', 'x@example.gr\r\nBcc: y@z.com', `${'a'.repeat(250)}@ex.gr`, '<s>@ex.gr'])
    assert.equal(check({ email }), 'invalid', JSON.stringify(email));
  assert.equal(check({ consent: undefined }), 'invalid');
  assert.equal(check({ 'cf-turnstile-response': '' }), 'invalid');
  assert.equal(check({ admin: '1' }), 'invalid');
  const dup = form(); dup.append('email', 'b@example.gr');
  assert.equal(checkSubmission(dup, newsletter, NOW), 'invalid');
});
