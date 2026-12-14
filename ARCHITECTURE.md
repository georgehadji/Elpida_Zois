# Architecture

Vanilla JavaScript, native ES modules, no build step and no runtime dependencies.
Three layers, and each depends only on the one below it:

```
prototype/js/   browser: progressive enhancement of static HTML
worker/         Cloudflare Worker: /api/* endpoints
shared/         pure rules used by the Worker (and usable in the browser)
```

## Modules and the pattern each one uses

| Module | Pattern | Why this pattern |
|---|---|---|
| `shared/forms/core.js` | Pure functions, schema-driven validation | No I/O, so it runs unchanged in the Worker, in tests and in the browser. A new form is data (a schema), not code. |
| `shared/forms/newsletter.js` | Declarative schema (frozen object) | One source of truth for field names, honeypots and the Turnstile action. |
| `worker/index.js` | Front controller with a route table (`Map`) | One entry point, one error boundary. A new endpoint is one line. |
| `worker/lib/pipeline.js` | Chain of responsibility (middleware) | Each security check is a small step that can stop the request. Routes read top to bottom, cheapest check first. |
| `worker/lib/guards.js` | Factories (higher-order functions) | Steps are configured per route (`formBody(8 * 1024)`, `validate(schema)`) and reused across routes. |
| `worker/lib/turnstile.js` | Adapter | Hides the Cloudflare siteverify API behind one function. |
| `worker/lib/subscribers.js` | Repository | Routes never touch KV. Moving to D1 or a mailing-list API changes one file. |
| `worker/lib/http.js` | Shared response helper | Every response gets the same security headers. |
| `prototype/js/main.js` | Registry + lazy loading (dynamic `import()` with IntersectionObserver) | Only the code a page uses is downloaded, and only when its element nears the viewport. The registry is explicit, so markup cannot load arbitrary paths. |
| `prototype/js/modules/secure-form.js` | Controller + finite state machine | Each UI state maps to one message and one button state. No impossible combinations. |
| `prototype/js/lib/turnstile.js` | Adapter + lazy singleton | The third-party script loads once, and only when a form needs it. |
| `prototype/js/lib/http.js` | Thin service function | Same fetch options (timeout, same-origin, no redirects) for every form. |

CSS uses cascade layers (`reset, tokens, base, layout, components, utilities`) and is mobile-first (`min-width` queries at 640, 900 and 1200 px). Page-specific CSS goes in its own file (for example `article.css`) and adds to the `components` layer.

## Recipes

**Add a protected form**
1. Write `shared/forms/<name>.js` (fields, honeypots, action).
2. Write `worker/routes/<name>.js` by copying the newsletter pipeline and changing the final step.
3. Add the route to `worker/index.js`.
4. In the HTML: `data-module="secure-form"`, `.hp` honeypots, a `ts` hidden input, a `[data-turnstile]` container with the same action.

**Add a browser module**
1. Write `prototype/js/modules/<name>.js` that exports `mount(element)`.
2. Add one line to the registry in `prototype/js/main.js`.
3. Put `data-module="<name>"` on the element.

## Tests

`npm test` (Node 22+) runs `shared/**/*.test.js` and `worker/**/*.test.js`.
The Worker tests go through `worker/index.js` with Turnstile and KV stubbed.
