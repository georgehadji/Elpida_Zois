# elpidazois.com — Rebuild Research: WordPress → HTML/CSS/JS

Research date: 2026-12-14. Source: live crawl of https://elpidazois.com/ (homepage, WP REST API, response headers, forms).

---

## 1. What exists today (audit)

### Stack
| Layer | Current |
|---|---|
| CMS | WordPress 7.2 on Apache |
| Builder | Elementor 4.4.3 + Elementor Pro (forms, layouts) |
| SEO | All in One SEO 5.0.6.2 |
| Analytics | Site Kit by Google (Google Analytics) |
| Fonts | Google Fonts **self-hosted by Elementor** (`uploads/elementor/google-fonts/`): 6 families loaded per page — Alegreya, Alegreya Sans, Alegreya Sans SC, Fira Sans, Fira Sans Condensed, Inter |
| Images | WebP in `/wp-content/uploads/` |

### Content inventory (everything that must be migrated)
**Pages (6)**
| Current URL | Title |
|---|---|
| `/` | Αρχική (home: intro letter, "Το Αίμα" grid of 11 cards, mission text) |
| `/ποιοί-είμαστε/` | Ποιοί είμαστε |
| `/εγγραφή/` | Εγγραφή (links `Αίτηση_Εγγραφής.docx`) |
| `/αρχεία/` | Αρχεία (4 PDFs) |
| `/επικοινωνία/` | Επικοινωνία (contact form) |
| `/privacy-policy-2/` | Privacy Policy |

**Posts (11) — the "Το Αίμα" educational series**
`/για-τον-αιμοδότη/`, `/συμβατότητα-πλάσματος/`, `/συμβατότητα-ομάδων-αίματος/`, `/ομάδες-αίματος/`, `/τα-αιμοπετάλια/`, `/τα-λευκά-αιμοσφαίρια/`, `/η-αιμοσφαιρίνη/`, `/τα-ερυθρά-αιμοσφαίρια/`, `/το-πλάσμα/`, `/η-σύσταση-του-αίματος/`, `/όλα-για-το-αίμα/`

**Downloads (5)**
- `2023/12/Αίτηση_Εγγραφής.docx`
- `2024/01/Ασφάλεια-αίματος-τελικής-μορφής.pdf`
- `2024/04/Καταστατικό-Ίδρυσης-WEB.pdf`
- `2024/01/ΠΡΟΣ-ΤΗΝ-ΔΙΟΙΚΗΤΡΙΑ.pdf`
- `2024/01/05.-Εναλλακτικές-Μορφές-Μετάγγισης.pdf`

**Forms (2)**
1. Newsletter (every page): email + hidden honeypot field.
2. Contact: name, email, message, **file upload**, honeypot fields. No CAPTCHA.

**Brand tokens (extracted)**
- Primary red `#C41C1F`, tint `#F9E0E2`, text `#2F2F2F`, background `#FFFFFF`
- Buttons: outlined, 40px radius. Inputs: tinted fill, square corners.
- Logos: `2024/08/WebsiteLogoWhite.webp`, `2024/08/cropped-website-logo.webp`, favicon `2023/12/cropped-Logo-red-Small-*.png`
- Card art: `2024/07/{1..12}Artboard-7@0.5x.webp`

### Problems found on the live site
| # | Finding | Severity |
|---|---|---|
| 1 | **Zero security headers.** Response has only `Server: Apache`. No CSP, HSTS, X-Content-Type-Options, frame protection, Referrer-Policy, Permissions-Policy. | High |
| 2 | Contact form accepts **arbitrary file uploads** with no CAPTCHA — spam/malware vector, and uploads land on the web server. | High |
| 3 | Fonts are self-hosted (good, GDPR-safe), but each page loads **6 font families' CSS**; the font folder holds 654 woff2 files / 13 MB. Most are unused. | Medium (performance) |
| 4 | Google Analytics via Site Kit → needs a valid prior-consent banner under GDPR/ePrivacy. | Medium (legal) |
| 5 | `<html lang>` and `og:locale` are `en-US`/`en_US`, but content is Greek. Screen readers read Greek with English phonetics; search engines mis-target. | Medium (a11y/SEO) |
| 6 | Membership application is a `.docx` that members fill and send back — likely carrying health data (vaccination status) = **GDPR Art. 9 special-category data**. | High (legal) |
| 7 | `sitemap.xml` returns nothing usable. | Low |
| 8 | Large WP+Elementor+plugin attack surface for a 17-page brochure site. Every plugin is a CVE feed to track. | Structural |

Good: `xmlrpc.php` → 404, `/wp-json/wp/v2/users` → 401 (user enumeration blocked), PHP execution blocked in `/uploads/` via `.htaccess`.

### Local asset folder: `uploads/` (copy of `wp-content/uploads/`)
822 files, 37 MB. What to keep:

| Keep → `public/` or `src/assets/` | Files |
|---|---|
| Logos | `2024/08/WebsiteLogoWhite.webp`, `2023/12/Logo-red-Small.png` (favicon source), `2023/12/cropped-Logo-red-Small.png` |
| Card art (11 + 1 spare) | `2024/07/{1,3–12}Artboard-7@0.5x.webp`, `2024/07/Artboard-7@0.5x.webp`, `2024/07/5Artboard-7@0.5x.webp` (not linked on home — check use) |
| Hero / section images | `2024/07/blood-donation.webp` (also OG image), `2024/10/blood-donation.webp`, `2024/08/HandsHeart.webp`, `2024/08/Red-BG-Donation-Large.webp`, `2023/08/2-Donors-Large.webp`, `2024/07/White-Blood-Cells.webp` |
| Article images | `2024/07/Πινακας-Ερυθροκυττάρων.jpg`, `2024/07/Συμβατότητα-Πλάσματος.jpg`, `2023/08/Αιμοδοσία-1.jpg`, `2024/01/*.jpg/.jpeg` (5 files) |
| 404 page | `2024/07/404Page.jpg` |
| Downloads | 5 PDFs + `Αίτηση_Εγγραφής.docx`. Includes `2024/01/Καρτέλες-Εκπαιδευτικού.pdf`, which is **not linked** from the Αρχεία page — confirm whether to publish. |
| Fonts | From `elementor/google-fonts/fonts/`: only **Fira Sans** + **Alegreya Sans**, Greek + Latin subsets, 2–3 weights each (~10 files, < 300 KB). Copy the matching `@font-face` blocks from `elementor/google-fonts/css/*.css` — they already have `unicode-range`. |

| Drop | Why |
|---|---|
| `*-NNNxNNN.*` resized copies (~90 files) | Astro `<Image>` regenerates sizes from originals |
| `2023/12/placeholder-1.png`, `2024/10/placeholder-5.png` | Placeholders |
| `aioseo/` (spell-check dictionaries) | Plugin data |
| `elementor/css/`, `elementor/design-system-sync/`, `elementor/screenshots/` | Builder-generated |
| `elementor/forms/` | Contact-form upload target. Contains no submissions (only `index.php` + `.htaccess`) — good. |
| `wpforms/cache/` | Plugin cache |
| All other font families (Alegreya, Alegreya Sans SC, Archivo, Fira Sans Condensed/Extra Condensed, Inter, Montserrat, Poppins) | Unused in the new design |
| `.htaccess`, `index.php`, `index.html` | Apache/WP only; Cloudflare `_headers` replaces them |
| `2025/`, `2026/` | Empty |

Before publishing: strip EXIF/metadata from all kept JPG/PNG (`exiftool -all= -overwrite_original <file>`) and the PDFs/DOCX. Several JPGs (`AdobeStock_282823005…`, `Baldwin-1-10-Reasons-to-Donate-Blood.jpg`, `world-blood-donor-day-2023.jpg`, `blooddonation-660x330-1.jpg`) look like stock or third-party images — **confirm licences** before reuse.

---

## 2. Recommended architecture

### Decision
**Static site, generated at build time, served from a CDN, with one tiny serverless function for forms.**

17 pages of text that change rarely do not need a database, PHP, or a login page. Removing them deletes ~all of the attack surface: no SQL injection, no plugin CVEs, no admin brute-force, no server to patch.

### Two ways to write it

| | **A. Astro 6 (recommended)** | **B. Hand-written HTML/CSS/JS** |
|---|---|---|
| Output | Plain HTML/CSS/JS files, zero JS by default | Same |
| Shared header/footer | Components (`<Header />`) | Copy-paste or a 20-line Node build script |
| Blog posts | Markdown files in `src/content/` with typed frontmatter | Hand-edit HTML |
| CSP | **Built-in**: `security: { csp: true }` (stable since Astro 6.0, Mar 2026) auto-hashes every script/style | Compute SHA-256 hashes yourself |
| Images | `<Image />` → AVIF/WebP, sizes, `width`/`height`, lazy | Manual `<picture>` + Squoosh |
| Sitemap/RSS | `@astrojs/sitemap` | Hand-write |
| Who edits content later | Edit `.md` in GitHub web UI, or add Decap/Keystatic CMS | Needs a developer |

Astro is the pick: you still write HTML, CSS and vanilla JS, but get components, Markdown, image optimisation and CSP hashing for free. Option B is viable if the owners will never edit content without a developer.

### Hosting
**Cloudflare Workers + Static Assets** (Cloudflare now recommends this over Pages for new projects).
- Free tier covers this site.
- `_headers` file applies security headers to static responses.
- Same Worker handles `POST /api/contact` and `POST /api/newsletter`.
- **Turnstile** (Cloudflare's privacy-friendly CAPTCHA) for forms, free.
- **Web Analytics** — cookieless, no consent banner needed.
- Free TLS, HTTP/3, DDoS protection, WAF managed rules.

Alternatives with equal capability: Netlify (`_headers` + Functions), Vercel (`vercel.ts` headers + Functions). For strict EU data residency: Bunny.net or Scaleway + a small EU function.

### Project layout (Astro)
```
elpidazois/
├─ astro.config.mjs
├─ package.json
├─ public/
│  ├─ _headers                 # security + cache headers
│  ├─ _redirects               # old WP URLs → new
│  ├─ robots.txt
│  ├─ .well-known/security.txt
│  ├─ fonts/                   # self-hosted woff2 (Fira Sans, Alegreya Sans), Greek subset
│  ├─ files/                   # the 4 PDFs + application form
│  └─ favicon.svg / icons
├─ src/
│  ├─ content.config.ts        # schema for posts
│  ├─ content/blood/*.md       # 11 "Το Αίμα" articles
│  ├─ components/              # Header, Footer, Card, NewsletterForm, ContactForm, SkipLink
│  ├─ layouts/Base.astro       # <html lang="el">, meta, OG, JSON-LD
│  ├─ pages/
│  │  ├─ index.astro
│  │  ├─ ποιοί-είμαστε.astro
│  │  ├─ εγγραφή.astro
│  │  ├─ αρχεία.astro
│  │  ├─ επικοινωνία.astro
│  │  ├─ πολιτική-απορρήτου.astro
│  │  ├─ 404.astro
│  │  └─ [slug].astro          # renders each blood article
│  ├─ styles/
│  │  ├─ tokens.css  reset.css  base.css  layout.css  components.css  utilities.css
│  └─ scripts/
│     ├─ forms.js              # progressive enhancement for fetch() submit
│     └─ nav.js                # only if nav needs JS (popover may remove the need)
└─ worker/
   └─ index.ts                 # form handler: Turnstile verify, validate, rate-limit, email
```

Keep the **same Greek slugs** so existing links and Google rankings survive. Only `/privacy-policy-2/` changes → 301.

---

## 3. Modern CSS architecture

No framework needed. Native CSS in 2026 covers what Sass, Bootstrap and most UI JS used to.

### 3.1 Cascade layers — kills specificity wars
```css
/* src/styles/main.css */
@layer reset, tokens, base, layout, components, utilities;
@import "reset.css" layer(reset);
@import "tokens.css" layer(tokens);
/* ... */
```
Later layers always win, regardless of selector specificity. No `!important`.

### 3.2 Design tokens as custom properties
```css
@layer tokens {
  :root {
    color-scheme: light;
    --red-600: #C41C1F;
    --red-50:  #F9E0E2;
    --ink:     #2F2F2F;
    --paper:   #FFFFFF;

    --color-accent: var(--red-600);
    --color-accent-soft: var(--red-50);
    --color-text: var(--ink);
    --color-bg: var(--paper);

    --font-heading: "Fira Sans", system-ui, sans-serif;
    --font-body: "Alegreya Sans", system-ui, sans-serif;

    /* fluid type: scales between 360px and 1280px viewports, no media queries */
    --step-0: clamp(1.06rem, 1rem + 0.3vw, 1.25rem);
    --step-1: clamp(1.33rem, 1.2rem + 0.6vw, 1.75rem);
    --step-2: clamp(1.66rem, 1.4rem + 1.2vw, 2.5rem);
    --step-3: clamp(2.07rem, 1.6rem + 2.2vw, 3.75rem);

    --space-s: clamp(0.75rem, 0.7rem + 0.25vw, 1rem);
    --space-m: clamp(1.5rem, 1.3rem + 0.8vw, 2rem);
    --space-l: clamp(3rem, 2.5rem + 2vw, 4.5rem);

    --radius-pill: 40px;
    --measure: 68ch;
  }
}
```
Check contrast: `#C41C1F` on white ≈ 5.9:1 → passes WCAG AA for body text. `#C41C1F` on `#F9E0E2` ≈ 4.9:1 → AA for normal text; verify with a contrast checker.

### 3.3 Features to use (all Baseline by late 2026)
| Feature | Use on this site |
|---|---|
| `@layer` | Whole architecture |
| Native CSS nesting | Component styles without Sass |
| Container queries `@container` | The 11-card grid reflows by card width, not viewport |
| `:has()` | Style a form field wrapper when its input is `:user-invalid` |
| `:user-valid` / `:user-invalid` | Validation styling only after interaction |
| `clamp()` fluid type/space | All sizes |
| Logical properties (`margin-inline`, `padding-block`) | Future-proof spacing |
| `text-wrap: balance` / `pretty` | Headings / paragraphs (Greek long words) |
| `hyphens: auto` + `lang="el"` | Greek hyphenation |
| `@view-transition { navigation: auto; }` | Smooth page-to-page fades, **zero JS** (cross-document, Baseline 2026) |
| `animation-timeline: view()` | Fade-in cards on scroll, zero JS (Baseline Oct 2026) |
| Popover API `popover` + anchor positioning | Mobile menu without JS |
| `<dialog>` | Any modal |
| `@media (prefers-reduced-motion: reduce)` | Disable all motion above |
| `@media (prefers-color-scheme: dark)` | Optional dark theme via token swap |
| `@font-face` with `font-display: swap` + `unicode-range` | Load only Greek + Latin glyphs |

### 3.4 Card grid example
```css
@layer components {
  .blood-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
    gap: var(--space-m);
  }
  .card {
    container-type: inline-size;
    & img { aspect-ratio: 1; object-fit: contain; }
    & h3 { font: 600 var(--step-1)/1.2 var(--font-heading); text-wrap: balance; }
    &:has(a:focus-visible) { outline: 3px solid var(--color-accent); outline-offset: 4px; }
    @container (width > 22rem) { display: grid; grid-template-columns: 8rem 1fr; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .card { animation: rise linear both; animation-timeline: view(); animation-range: entry 0% cover 25%; }
  }
}
@keyframes rise { from { opacity: 0; translate: 0 1.5rem; } }
```

### 3.5 Mobile menu without JavaScript
```html
<button popovertarget="site-nav" class="menu-btn" aria-label="Μενού">☰</button>
<nav id="site-nav" popover aria-label="Κύρια πλοήγηση">
  <ul>…</ul>
</nav>
```
On desktop, a media query sets `#site-nav { display: block; position: static; }` and hides the button. Popover gives Esc-to-close, light-dismiss and focus return for free.

---

## 4. JavaScript architecture

### Principles
1. **Progressive enhancement.** Every page works with JS off. Forms post as normal HTML; JS only upgrades them to inline `fetch()` submit with live messages.
2. **Islands, not an SPA.** No React/Vue. Astro ships 0 KB JS unless a component opts in.
3. **Native ES modules**, `<script type="module">`. Astro bundles and fingerprints automatically.
4. **No inline scripts, no `eval`, no `innerHTML` with data** → strict CSP works.
5. **No third-party scripts.** No jQuery, no Google tags, no social embeds (link to Facebook instead of embedding — embeds set tracking cookies).

### Form enhancement (≈30 lines, the only JS the site needs)
```js
// src/scripts/forms.js
for (const form of document.querySelectorAll('form[data-enhance]')) {
  const status = form.querySelector('[role="status"]');
  form.addEventListener('submit', async (e) => {
    if (!form.checkValidity()) return;          // let the browser show native errors
    e.preventDefault();
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    status.textContent = 'Αποστολή…';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      status.textContent = res.ok
        ? 'Ευχαριστούμε! Το μήνυμά σας στάλθηκε.'
        : (data.error ?? 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.');
      if (res.ok) form.reset();
    } catch {
      status.textContent = 'Σφάλμα δικτύου. Δοκιμάστε ξανά.';
    } finally {
      btn.disabled = false;
      globalThis.turnstile?.reset();
    }
  });
}
```
Uses `textContent` only (never `innerHTML`) → no DOM XSS even if the server echoes input.

### Contact form markup
```html
<form action="/api/contact" method="post" data-enhance>
  <label for="name">Όνομα</label>
  <input id="name" name="name" required maxlength="100" autocomplete="name">

  <label for="email">Email</label>
  <input id="email" name="email" type="email" required maxlength="254" autocomplete="email">

  <label for="msg">Μήνυμα</label>
  <textarea id="msg" name="message" required minlength="10" maxlength="5000"></textarea>

  <!-- honeypot: hidden from humans and assistive tech -->
  <div hidden><label>Μην συμπληρώσετε <input name="website" tabindex="-1" autocomplete="off"></label></div>

  <label><input type="checkbox" name="consent" required>
    Συμφωνώ με την <a href="/πολιτική-απορρήτου/">Πολιτική Απορρήτου</a>.</label>

  <div class="cf-turnstile" data-sitekey="…" data-language="el"></div>
  <button type="submit">Αποστολή</button>
  <p role="status" aria-live="polite"></p>
</form>
```
**Drop the file upload.** It is the riskiest feature on the site and rarely needed for a contact form. If members must send documents, have them email them.

---

## 5. Security — complete checklist

### 5.1 HTTP security headers (`public/_headers`)
```
/*
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src https://challenges.cloudflare.com; form-action 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; upgrade-insecure-requests

/_astro/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/files/*
  Cache-Control: public, max-age=86400
```
Notes:
- If Astro's `security.csp` is enabled it emits a `<meta>` CSP with script/style hashes. Browsers enforce **both** a meta and a header CSP, so either keep the header to directives a meta tag cannot set (`frame-ancestors`, reporting) or make them consistent.
- Add `Reporting-Endpoints` + `report-to` pointing at the Worker to log violations. Ship as `Content-Security-Policy-Report-Only` for one week first.
- Submit to https://hstspreload.org only after confirming every subdomain is HTTPS.
- Verify with https://securityheaders.com and https://developer.mozilla.org/en-US/observatory (target: A+).

### 5.2 Form endpoint (Worker) — server-side rules
Never trust the browser. The Worker must:
1. Accept `POST` only; body ≤ 16 KB.
2. Check `Origin` equals `https://elpidazois.com` (CSRF defence; no session cookies exist, so no token needed).
3. If honeypot `website` is non-empty, respond 200 and drop (don't tip off bots).
4. Verify Turnstile server-side via `https://challenges.cloudflare.com/turnstile/v0/siteverify` with the secret from an env binding. Check `success` and `hostname`.
5. Rate-limit per IP (Workers Rate Limiting binding, e.g. 5 requests / 10 min).
6. Validate every field: type, length, email format; strip control characters; no CR/LF in anything that goes into a mail header (header-injection defence).
7. Send via a transactional email API (Resend, Postmark, Mailgun EU, or Cloudflare Email `send_email` binding). User input goes in the **body**; only the validated email goes in `Reply-To`.
8. Return generic error messages; log failures without the message body.
9. Secrets via `wrangler secret put`, never in the repo.

```ts
// worker/index.ts (sketch)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname !== '/api/contact') return env.ASSETS.fetch(req);
    if (req.method !== 'POST') return new Response(null, { status: 405 });
    if (req.headers.get('Origin') !== 'https://elpidazois.com') return json({ error: 'Forbidden' }, 403);
    if (Number(req.headers.get('Content-Length') ?? 0) > 16_384) return json({ error: 'Too large' }, 413);

    const ip = req.headers.get('CF-Connecting-IP') ?? '';
    const { success: allowed } = await env.RATE_LIMITER.limit({ key: ip });
    if (!allowed) return json({ error: 'Πολλές αιτήσεις. Δοκιμάστε αργότερα.' }, 429);

    const f = await req.formData();
    if (f.get('website')) return json({ ok: true });                     // honeypot

    const ts = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: String(f.get('cf-turnstile-response') ?? ''),
        remoteip: ip,
      }),
    }).then(r => r.json<{ success: boolean; hostname?: string }>());
    if (!ts.success || ts.hostname !== 'elpidazois.com') return json({ error: 'Αποτυχία επαλήθευσης.' }, 400);

    const name = clean(f.get('name'), 100);
    const email = clean(f.get('email'), 254);
    const message = clean(f.get('message'), 5000, true);
    if (!name || !EMAIL_RE.test(email) || message.length < 10 || f.get('consent') !== 'on')
      return json({ error: 'Ελέγξτε τα πεδία της φόρμας.' }, 422);

    await sendMail(env, {
      replyTo: email,
      subject: 'Νέο μήνυμα από την ιστοσελίδα',
      text: `Όνομα: ${name}\nEmail: ${email}\n\n${message}`,
    });
    return json({ ok: true });
  },
};

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;

function clean(v: FormDataEntryValue | null, max: number, multiline = false): string {
  if (typeof v !== 'string') return '';
  const ctrl = multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g;
  const s = v.normalize('NFC').replace(ctrl, '').trim();
  return s.length > max ? '' : s;
}

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
```
Without JS the form posts natively; have the Worker answer with a `303` redirect to `/ευχαριστούμε/` when the request `Accept` header isn't JSON.

### 5.3 Newsletter
Don't build list storage yourself. Use an EU-based provider with double opt-in (e.g. MailerLite, Brevo). The Worker validates + checks Turnstile, then calls the provider API. Double opt-in is how you prove consent under GDPR.

### 5.4 Supply chain
- Exact versions; commit `package-lock.json`; install with `npm ci`.
- Dependabot or Renovate weekly; `npm audit --audit-level=high` in CI.
- Minimal deps: `astro`, `@astrojs/sitemap`, `wrangler`.
- No CDN-loaded scripts. If ever needed, use Subresource Integrity (`integrity="sha384-…" crossorigin`).
- GitHub: branch protection on `main`, 2FA required, secret scanning + push protection on.

### 5.5 Domain & email
- DNSSEC on.
- `CAA` records limiting which CAs may issue certificates for the domain.
- SPF, DKIM, DMARC (`p=quarantine` → `p=reject`) so nobody can spoof `@elpidazois.com`.
- `/.well-known/security.txt` with a contact and `Expires`.
- Registrar lock + 2FA on registrar and Cloudflare accounts.

### 5.6 Downloads
- Strip metadata from PDFs/DOCX before publishing (author names, edit history): e.g. `exiftool -all= file.pdf`.
- Rename files to ASCII slugs (`katastatiko-idrysis.pdf`), keep Greek link text; 301 the old upload paths.
- Prefer a **fillable PDF** over `.docx` for the application (DOCX can carry macros and tracked changes).

---

## 6. Privacy & GDPR (Greek association → GDPR + Ν. 4624/2019)

| Item | Action |
|---|---|
| Fonts | Keep self-hosting (already done today). No requests to Google. |
| Analytics | Cloudflare Web Analytics or Plausible (EU) — cookieless, no banner required. Drop Google Analytics / Site Kit. |
| Cookies | Site sets none → **no cookie banner needed**. Document this in the privacy policy. |
| Embeds | No Facebook/YouTube iframes. Plain links, or a click-to-load facade. |
| Contact data | Privacy policy states: purpose, legal basis (Art. 6), retention (e.g. 12 months), processors (Cloudflare, email provider), data-subject rights, right to complain to ΑΠΔΠΧ (dpa.gr). |
| **Membership application** | If it asks about vaccination or any health status, that is **Art. 9 special-category data**. Requires explicit consent, a Data Protection Impact Assessment, a records-of-processing entry, and secure handling (not plain email attachments). **Do not move it to a web form** until those exist. If moved online, use an EU-hosted encrypted form service with a signed DPA. |
| Processors | Sign DPAs with Cloudflare, email provider, newsletter provider. |
| Privacy page | In Greek, at `/πολιτική-απορρήτου/`, linked from footer and every form. |

---

## 7. Accessibility (WCAG 2.2 AA; European Accessibility Act context)
- `<html lang="el">` (fixes the current `en-US` bug). Mark English passages with `lang="en"`.
- Skip link to `<main id="content">` (the current site has one — keep it).
- One `<h1>` per page; logical heading order. Current homepage has two `<h1>`s.
- Landmarks: `<header>`, `<nav aria-label>`, `<main>`, `<footer>`.
- Card images: `alt=""` when the heading already names the card, otherwise meaningful alt.
- Visible focus: `:focus-visible { outline: 3px solid var(--color-accent); outline-offset: 3px; }`.
- Target size ≥ 24×24 px (WCAG 2.2 SC 2.5.8).
- Label on every input; errors linked via `aria-describedby`; results via `role="status"`.
- `prefers-reduced-motion` disables view transitions and scroll animations.
- Test: axe DevTools, Lighthouse, keyboard-only pass, NVDA with a Greek voice.

---

## 8. Performance targets
| Metric | Target | How |
|---|---|---|
| LCP | < 1.5 s | Static HTML from CDN edge; preload heading font; `fetchpriority="high"` on hero image |
| CLS | 0 | `width`/`height` on every `<img>`; fallback-font `size-adjust` |
| INP | < 100 ms | Almost no JS |
| Home page weight | < 200 KB | AVIF/WebP via Astro `<Image>`; subset fonts (Greek + Latin), 2 weights max |
| JS | < 5 KB own code | `forms.js` only, plus Turnstile on form pages |

Extra: Speculation Rules for instant navigation (Astro `prefetch`). It injects an inline script, so it must be covered by the CSP — see withastro/astro#15408 for a known `clientPrerender` + CSP issue.

---

## 9. SEO & migration
- **Keep Greek slugs identical** → no ranking loss.
- `_redirects`:
  ```
  /privacy-policy-2/        /πολιτική-απορρήτου/    301
  /wp-content/uploads/*     /files/:splat           301
  /feed/                    /rss.xml                301
  /wp-admin/*               /                       301
  /wp-login.php             /                       301
  ```
  (If files are renamed to ASCII slugs, list each upload path explicitly instead of the wildcard.)
- Per page: unique `<title>`, meta description, `<link rel="canonical">`, Open Graph with `og:locale` = `el_GR`.
- JSON-LD: `NGO` on home (logo, `sameAs` Facebook), `Article` per blood post, `BreadcrumbList`.
- `@astrojs/sitemap` → reference in `robots.txt`; resubmit in Google Search Console.
- Health content falls under Google's "Your Money or Your Life" quality rules: rankings depend on visible authorship, dates and citations to recognised medical sources; claims that conflict with medical consensus tend to be down-ranked.

---

## 10. Quality gates (GitHub Actions, every push)
```yaml
- npm ci
- npm audit --audit-level=high
- npx astro check          # types + content schema
- npm run build
- npx html-validate "dist/**/*.html"
- npx pa11y-ci             # accessibility
- npx lhci autorun         # budgets: perf ≥ 95, a11y = 100, best-practices = 100, SEO = 100
- npx linkinator dist      # no broken links
- npx wrangler deploy      # main branch only; secrets from GitHub Environments
```

---

## 11. Migration plan
1. **Export content** from the WP REST API (`/wp-json/wp/v2/pages`, `/wp-json/wp/v2/posts`), convert HTML → Markdown (`turndown`). Download every referenced upload.
2. **Scaffold**: `npm create astro@latest -- --template minimal --yes`.
3. **Tokens + layout**, then components, then pages.
4. **Content**: 11 posts into `src/content/blood/`, 6 pages; proofread the Greek after conversion.
5. **Worker**: contact + newsletter endpoints, Turnstile, rate limit, email.
6. **Headers, redirects, CSP** (Report-Only first).
7. **Staging deploy** on `*.workers.dev`; CI gates; manual keyboard + screen-reader pass.
8. **DNS cutover**; watch CSP reports and 404s for a week; then enforce CSP and enable HSTS preload.
9. **Decommission WordPress**: full backup (files + DB), then remove the install and database. A forgotten WP on a subdomain is a classic breach path.
10. **Search Console**: submit the new sitemap, monitor coverage for 4 weeks.

---

## 12. Editing content after launch
| Option | For whom | Security note |
|---|---|---|
| Edit Markdown in GitHub web UI | Comfortable with GitHub | GitHub 2FA |
| **Keystatic** or **Decap CMS** (Git-based, no DB) | Non-technical editors | GitHub OAuth; still no server/DB |
| Headless CMS (Sanity, Storyblok EU) | Larger teams | Adds a vendor + DPA |

Recommended: Keystatic — free, Git-backed, Astro-native, nothing extra to host.

---

## 13. Effort estimate
| Work | Days |
|---|---|
| Content export + cleanup | 1 |
| Tokens, layout, components | 2 |
| 17 pages | 1–2 |
| Forms Worker + Turnstile + email + newsletter | 1 |
| Headers, CSP, redirects, DNS/email records | 1 |
| A11y / perf / SEO pass + CI | 1 |
| Privacy policy rewrite | needs legal review |
| **Total** | **7–8 dev days** |

---

## Sources
- Astro `security.csp` (stable in 6.0): https://docs.astro.build/en/reference/configuration-reference/
- Cloudflare Workers static-asset headers: https://developers.cloudflare.com/workers/static-assets/headers/
- Pages → Workers migration: https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/
- `@view-transition` (Baseline 2026): https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@view-transition
- Interop 2026: https://web.dev/blog/interop-2026
- OWASP Cheat Sheets (CSP, input validation, HTTP headers): https://cheatsheetseries.owasp.org/
- Turnstile server-side validation: https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
