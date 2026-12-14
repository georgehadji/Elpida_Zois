// Chain of responsibility. A step receives the shared context and either
// returns a Response (stop here) or nothing (pass to the next step).
// Steps may add to the context, e.g. a body parser sets ctx.fields.
import { json } from './http.js';

export const pipeline = (...steps) => async (ctx) => {
  for (const step of steps) {
    const response = await step(ctx);
    if (response) return response;
  }
  return json(500, { ok: false }); // a route must end with a step that answers
};
