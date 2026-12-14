// End-to-end tests of the Worker through its entry point, with Turnstile and KV stubbed.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

const ORIGIN = 'https://elpidazois.com';
let store, limited, turnstileReply;

const env = () => ({
  ALLOWED_ORIGIN: ORIGIN,
  TURNSTILE_SECRET: 'test-secret',
  RATE_LIMITER: { limit: async () => ({ success: !limited }) },
  SUBSCRIBERS: { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } },
});

beforeEach(() => {
  store = new Map();
  limited = false;
  turnstileReply = { success: true, action: 'newsletter', hostname: 'elpidazois.com' };
  globalThis.fetch = async () => Response.json(turnstileReply);
});

const body = (over = {}) => new URLSearchParams({
  email: 'Maria@Example.gr', consent: 'on', ts: String(Date.now() - 10_000),
  'cf-turnstile-response': 'tok', nl_ref: '', nl_extra: '', nl_note: '', ...over,
}).toString();

const post = (payload = body(), headers = {}, path = '/api/newsletter') => worker.fetch(new Request(`${ORIGIN}${path}`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: ORIGIN, ...headers },
  body: payload,
}), env());

test('stores a real subscriber once, lowercased, under a hashed key', async () => {
  assert.equal((await post()).status, 200);
  assert.equal((await post()).status, 200);
  assert.equal(store.size, 1);
  const [[key, value]] = store;
  assert.match(key, /^sub:[0-9a-f]{64}$/);
  assert.equal(JSON.parse(value).email, 'maria@example.gr');
});

test('request guards', async () => {
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/newsletter`), env())).status, 405);
  assert.equal((await post(body(), {}, '/api/nope')).status, 404);
  assert.equal((await post(body(), { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post(body(), { 'Sec-Fetch-Site': 'cross-site' })).status, 403);
  assert.equal((await post('{}', { 'Content-Type': 'application/json' })).status, 415);
  assert.equal((await post('x='.padEnd(9000, 'a'))).status, 413);
  assert.equal((await post(body({ admin: '1' }))).status, 400);
  limited = true;
  assert.equal((await post()).status, 429);
});

test('bots get 200 and nothing is stored', async () => {
  assert.equal((await post(body({ nl_note: 'x' }))).status, 200);
  turnstileReply = { success: true, action: 'other-form', hostname: 'elpidazois.com' };
  assert.equal((await post()).status, 200);
  turnstileReply = { success: false };
  assert.equal((await post()).status, 200);
  assert.equal(store.size, 0);
});

test('responses carry security headers', async () => {
  const res = await post();
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
  assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
});
