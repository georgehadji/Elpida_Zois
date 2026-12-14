# Architecture

Vanilla JavaScript, native ES modules, no build step and no runtime dependencies.
Three layers, and each depends only on the one below it:

```
src/scripts/   browser: progressive enhancement of static HTML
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
| `src/scripts/main.js` | Registry + lazy loading (dynamic `import()` with IntersectionObserver) | Only the code a page uses is downloaded, and only when its element nears the viewport. The registry is explicit, so markup cannot load arbitrary paths. |
| `src/scripts/modules/secure-form.js` | Controller + finite state machine | Each UI state maps to one message and one button state. No impossible combinations. |
| `src/scripts/lib/turnstile.js` | Adapter + lazy singleton | The third-party script loads once, and only when a form needs it. |
| `src/scripts/lib/http.js` | Thin service function | Same fetch options (timeout, same-origin, no redirects) for every form. |

## CSS

`src/styles/main.css` declares the layer order and imports one file per layer or component:

```
@layer reset, tokens, base, layout, components, utilities;
reset.css · tokens.css · base.css · layout.css · components/*.css · utilities.css · print.css (print only)
```

| Concern | Technique |
|---|---|
| Precedence | Cascade layers + `@import … layer()`; zero-specificity `:where()` in reset and base, so order and specificity wars disappear |
| Tokens | Three tiers in `tokens.css`: literal (`--red-600`) → semantic (`--color-accent`) → UI (`--ui-rule`, `--ui-focus`). Components use tiers 2–3 only |
| Theming | `light-dark()` in semantic tokens + `color-scheme`. Dark mode follows the OS; dark bands (newsletter, footer) set `color-scheme: dark` and every colour inside flips, focus ring included |
| Responsive | Mobile-first. Page layout uses viewport range queries (`width >= 900px`); components use container queries (`.wrap`, `main` and `.prose` are containers) so they adapt to the space they are given |
| Layout | Grid with `auto-fill` + `minmax()`; subgrid aligns number, title and summary rows across the guide cards |
| Selectors | Native nesting; `:has()` for state (scroll lock while the menu is open, checked consent, invalid email) instead of JS classes; `:not(:disabled)` instead of overrides; `@scope (.prose) to (…)` keeps article typography out of embedded blocks |
| Writing modes | Logical properties throughout (`margin-inline`, `border-block-start`, `inset-inline-start`, `text-align: start`) |
| Interaction | Popover API menu animated in and out with `@starting-style` + `transition-behavior: allow-discrete`; `<details>` opens smoothly via `::details-content` + `interpolate-size` |
| Typography | Fluid `clamp()` scale, `text-wrap: balance/pretty`, `initial-letter` drop caps (float fallback), `text-box` trimming, Greek `hyphens` |
| Media | `aspect-ratio` reserves image space before load |
| Motion | Scroll-driven reveal (`animation-timeline: view()` inside `@supports`), cross-document view transitions; everything off under `prefers-reduced-motion` |
| Accessibility | Decorative generated content has empty alt text (`content: "→" / ""`); `forced-colors` fallbacks where hairlines are drawn with gaps; 44 px targets; ≥ 16 px inputs |

To add a component: create `css/components/<name>.css` and add one `@import` line to `main.css`.

## Recipes

**Add a protected form**
1. Write `shared/forms/<name>.js` (fields, honeypots, action).
2. Write `worker/routes/<name>.js` by copying the newsletter pipeline and changing the final step.
3. Add the route to `worker/index.js`.
4. In the HTML: `data-module="secure-form"`, `.hp` honeypots, a `ts` hidden input, a `[data-turnstile]` container with the same action.

**Add a browser module**
1. Write `src/scripts/modules/<name>.js` that exports `mount(element)`.
2. Add one line to the registry in `src/scripts/main.js`.
3. Put `data-module="<name>"` on the element.

## Tests

`npm test` (Node 22+) runs `shared/**/*.test.js` and `worker/**/*.test.js`.
The Worker tests go through `worker/index.js` with Turnstile and KV stubbed.

## Build (Astro)
`npm run dev` · `npm run build` (static output in `dist/`) · `npx wrangler deploy` (assets + `/api/*` Worker).
Content lives in `src/content/{blood,pages}/*.md` (typed in `src/content.config.ts`); `scripts/export-wp.mjs` is the one-off WordPress importer.
Headers, redirects and robots are in `public/`. CSP ships Report-Only first; enforce after a week of clean reports.
Open items: contact form + endpoint, real Turnstile key, KV id in `wrangler.toml`, proofread converted Greek text.

## Deploy on Apache + PHP hosting (current host)

- `npm run package:apache` builds and assembles `deploy/public_html` = `dist/` + `server/apache/` (without the Cloudflare-only `_headers` / `_redirects`). Upload its contents into `public_html` (or `httpdocs` on Plesk).
- `server/apache/.htaccess` mirrors `public/_headers` and `public/_redirects`: keep all three in step.
- `server/apache/api/newsletter.php` ports `worker/routes/newsletter.js` (same checks, same answers). Needs PHP 8.1+ with curl.
- Data and the Turnstile secret live outside the web root in `../elpida-data/` (`config.php` returns `['turnstile_secret' => '...']`; created by hand, never committed). Subscribers are `subscribers/<sha256>.json`.
- The Cloudflare Worker setup (`wrangler.toml`, `worker/`) stays as an alternative host.
