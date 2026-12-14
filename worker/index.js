// Worker entry (wrangler.toml "main"). A route table maps paths to handlers.
// To add an endpoint: write worker/routes/<name>.js and add one line here.
import { json } from './lib/http.js';
import { newsletter } from './routes/newsletter.js';

const routes = new Map([
  ['/api/newsletter', newsletter],
]);

export default {
  async fetch(request, env) {
    const handler = routes.get(new URL(request.url).pathname);
    if (!handler) return json(404, { ok: false });
    try {
      return await handler({ request, env });
    } catch (err) {
      console.error(err instanceof Error ? err.message : 'unknown error'); // message only: no form data in logs
      return json(500, { ok: false });
    }
  },
};
