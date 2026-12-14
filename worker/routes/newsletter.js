// POST /api/newsletter: the route is a list of steps; each lives in lib/guards.js.
import { pipeline } from '../lib/pipeline.js';
import { allowMethods, sameOrigin, rateLimit, formBody, validate, turnstile } from '../lib/guards.js';
import { subscriberRepository } from '../lib/subscribers.js';
import { json } from '../lib/http.js';
import { newsletter as schema } from '../../shared/forms/newsletter.js';

export const newsletter = pipeline(
  allowMethods('POST'),
  sameOrigin(),
  rateLimit('RATE_LIMITER'),
  formBody(8 * 1024),
  validate(schema),
  turnstile(schema.action),
  async ({ fields, env }) => {
    // shortcut: no confirmation email yet; add double opt-in (signed link, 48 h) before launch.
    await subscriberRepository(env.SUBSCRIBERS).addPending(String(fields.get('email')));
    return json(200); // same answer for new and known addresses: no address enumeration
  },
);
