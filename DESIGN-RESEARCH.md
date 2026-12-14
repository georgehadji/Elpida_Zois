# elpidazois.com — Redesign Research: a modern, professional look

Research date: 2026-12-14. Companion to `REBUILD-RESEARCH.md` (tech, security, migration).
Visual preview of the three directions: `design-directions.html`.

---

## 1. Why the current site reads as "template", not "professional"

Reviewed at 1366×900 desktop.

| # | What you see | Why it looks amateur |
|---|---|---|
| 1 | Full-width stock photo (two arms with heart plasters) under a dark overlay; no headline or button above the fold | The first screen says nothing about who you are or what to do. Stock + overlay is the default Elementor hero. |
| 2 | Red band, small centred light text, white **wave divider** underneath | Wave dividers are the most recognisable page-builder signature. |
| 3 | "Το Αίμα" grid of 11 flat duotone icons | Clip-art style; doesn't match the logo's white monoline drawing. Two visual languages on one page. |
| 4 | Body copy: small, thin, light grey, often centred | Low contrast, tiring to read; centred paragraphs break reading flow. |
| 5 | Zig-zag text / stock illustration blocks | Generic layout, no hierarchy; images decorate instead of informing. |
| 6 | 6 font families loaded (Alegreya, Alegreya Sans, Alegreya Sans SC, Fira Sans, Fira Sans Condensed, Inter) | No type system. Professionals use 1–2 families, 2–3 weights. |
| 7 | No primary call to action | The organisation's goal — **new members** — has no button on the home page. |
| 8 | The whole founder letter is the home page body | Long-form text with no summary layer. |

What *is* strong: **the logo**. White monoline hands, a drop, a heart, on red. One stroke weight, hand-drawn warmth, a clear symbol. The redesign should grow from it.

---

## 2. What makes a site read as "built by a professional"

Consistency and restraint, not effects:

1. **One type system** — 2 families max, a mathematical scale, 60–70 character lines.
2. **A grid you can sense** — everything aligns to the same columns and spacing steps (8-px base).
3. **One visual language** — icons, illustrations, photos and logo look like they came from the same hand.
4. **Clear hierarchy, one primary action per screen.**
5. **Real content over decoration** — real photos, real documents, real numbers.
6. **Details** — focus states, a designed 404, per-article share images, a favicon set, print styles, correct Greek typography (§6).
7. **Speed** — slow sites feel cheap however they look.

Sector references (study, don't copy):
- Australian Red Cross Lifeblood — https://www.lifeblood.com.au
- NHS Blood and Transplant — https://www.blood.co.uk
- Sanquin (NL) — https://www.sanquin.nl

---

## 3. Hard constraint: Greek typography

Many fashionable fonts have **no Greek** and would fall back to a system font mid-word. Checked against Google Fonts subsets on 2026-12-14:

| Has Greek ✅ | No Greek ❌ |
|---|---|
| **Commissioner** (by Greek designer Kostas Bartsokas), **Literata**, **Piazzolla**, **Brygada 1918**, **Source Serif 4**, **Noto Serif Display**, **GFS Didot**, **EB Garamond**, **Manrope**, **Ysabeau**, **Sofia Sans** (+ Condensed), **Geologica**, **Advent Pro**, **Gentium Book Plus**, **Noto Sans Display**, Fira Sans, Alegreya | Fraunces, Instrument Serif, Instrument Sans, Playfair Display, Bricolage Grotesque, Mona Sans, Roboto Serif, Big Shoulders, Unbounded, Wix Madefor, Golos |

Inter is excluded on purpose (generic). Fira Sans works but reads as "default Elementor" here.

---

## 4. Three directions

All three keep the brand red and the logo. They differ in tone.

### A. «Τεύχος» — Editorial / magazine
*The site as a well-edited publication. Gravitas through typography.*

| | |
|---|---|
| Display | **Noto Serif Display** — high contrast, elegant Greek capitals |
| Body | **Commissioner** — humanist, very legible Greek |
| Palette | Paper `#F6F1EA` · Ink `#1E1A18` · Rule `#D9CFC2` · Red `#B3141B` (accent only) |
| Layout | Asymmetric 12-column grid, wide margins, left-heavy. Big section numerals. The Βάρναλης quote as a huge pull quote. Drop caps on articles. |
| "Το Αίμα" | A numbered series **01–11**, each with a large numeral and a one-line summary. |
| Motion | Minimal: page-change fades only. |
| Best for | Long texts (letter, statute, articles). Trust and seriousness. |
| Risk | Depends on well-edited copy; quiet for a volunteer call-to-action. |

### B. «Εργαστήριο» — Neo-Swiss / scientific
*Clinical precision. Credibility through clarity and useful tools.*

| | |
|---|---|
| Type | **Geologica** (one variable family) + **Fira Mono**-style monospace for blood-type labels |
| Palette | White `#FFFFFF` · Slate `#20262B` · Mist `#E7EBEE` · Red `#C41C1F` as a *signal* only |
| Layout | Strict 12-col grid, hairline rules, annotation callouts like a lab manual. |
| Signature | The "Συμβατότητα" pages become an **interactive compatibility checker**: pick a blood type, see who you can give to / receive from. |
| Motion | Functional only. |
| Best for | Educational content; credibility with medical readers. |
| Risk | Cooler, less emotional; less inviting for new volunteers. |

### C. «Γραμμή Ζωής» — Monoline warmth  ⭐ recommended
*Everything is drawn with the logo's single line. Warm, human, unmistakably this organisation.*

| | |
|---|---|
| Display | **Brygada 1918** — warm serif with character, full Greek |
| Body | **Ysabeau** — humanist sans, soft and readable in Greek |
| Palette | Red `#B3141B` (dominant, full-bleed) · Deep red `#7A0D12` · Cream `#FBF5EE` · Ink `#231B1B` · Blush `#F3D9D6` |
| Layout | Alternating full-bleed red and cream sections, left-heavy asymmetry, generous whitespace. |
| Signature | **One continuous line** — the logo's stroke — runs down the page, links the sections, and draws itself as you scroll (CSS only). |
| Icons | Replace the 11 clip-art icons with **custom monoline icons** in the logo's stroke weight. |
| Photography | Real people at donation days, red duotone for consistency. |
| Motion | Choreographed hero reveal; line draws on scroll; cards rise in. Off under `prefers-reduced-motion`. |
| Best for | Recruiting members; memorability. |
| Risk | Needs ~12 custom SVG icons (≈1 day) and careful motion tuning. |

**Why C:** the logo already contains the whole system — a line, hands, a drop, a heart. Extending it everywhere is what a studio would do, and it's what visitors will remember. B's compatibility checker is worth adding to C as a feature.

---

## 5. Direction C in detail

### 5.1 Tokens
```css
:root {
  --red:      #B3141B;
  --red-deep: #7A0D12;
  --cream:    #FBF5EE;
  --blush:    #F3D9D6;
  --ink:      #231B1B;
  --ink-soft: #5A4D4C;

  --font-display: "Brygada 1918", Georgia, serif;
  --font-text:    "Ysabeau", "Segoe UI", sans-serif;

  /* perfect-fourth scale (1.333), fluid */
  --step--1: clamp(0.88rem, 0.85rem + 0.15vw, 0.94rem);
  --step-0:  clamp(1.06rem, 1rem + 0.3vw, 1.19rem);   /* body ≥ 17px */
  --step-1:  clamp(1.41rem, 1.3rem + 0.5vw, 1.58rem);
  --step-2:  clamp(1.88rem, 1.6rem + 1.2vw, 2.37rem);
  --step-3:  clamp(2.5rem, 2rem + 2.4vw, 3.55rem);
  --step-4:  clamp(3.3rem, 2.4rem + 4.4vw, 5.3rem);   /* hero */

  --line: 2px;
  --ease-out: cubic-bezier(.22, 1, .36, 1);
}
```
Verify every text/background pair with a contrast checker (target WCAG AA) before launch.

### 5.2 Home page structure
1. **Hero** (cream): big serif statement + one sentence + primary button **«Γίνε μέλος»** + secondary «Μάθε για το αίμα». Logo hands large on the right; the life-line starts from the drop.
2. **Τι κάνουμε** (red, full-bleed): 3 short points with monoline icons.
3. **Το Αίμα** (cream): 11-part series, custom icons, numbered 01–11.
4. **Compatibility checker** (blush): interactive.
5. **Λόγια της προέδρου** (red): the Βάρναλης quote as a pull quote, 2–3 lines, link to the full letter.
6. **Έγγραφα** (cream): documents as clean rows (title, type, size, download).
7. **Newsletter** (deep red): one field, one button.
8. **Footer** (ink): contact, legal details, privacy, social.

Navigation: **Το Σωματείο · Το Αίμα · Γίνε Μέλος · Αρχεία · Επικοινωνία**, «Γίνε μέλος» as a pill button.

### 5.3 The life-line (CSS-only scroll drawing)
```html
<svg class="lifeline" viewBox="0 0 100 2000" preserveAspectRatio="none" aria-hidden="true">
  <path pathLength="1" d="M50 0 C 90 250, 10 500, 50 750 S 90 1250, 50 1500 S 10 1850, 50 2000"/>
</svg>
```
```css
.lifeline { position: absolute; inset: 0 auto 0 8vw; width: 12vw; height: 100%; pointer-events: none; }
.lifeline path {
  fill: none; stroke: var(--red); stroke-width: var(--line);
  vector-effect: non-scaling-stroke; stroke-linecap: round;
  stroke-dasharray: 1; stroke-dashoffset: 1;
}
@media (prefers-reduced-motion: no-preference) {
  .lifeline path { animation: draw linear both; animation-timeline: scroll(root); }
}
@media (prefers-reduced-motion: reduce) { .lifeline path { stroke-dashoffset: 0; } }
@keyframes draw { to { stroke-dashoffset: 0; } }
```

### 5.4 Hero load choreography
```css
@media (prefers-reduced-motion: no-preference) {
  .hero > * { animation: rise .8s var(--ease-out) both; }
  .hero > :nth-child(2) { animation-delay: .08s; }
  .hero > :nth-child(3) { animation-delay: .16s; }
  .hero > :nth-child(4) { animation-delay: .24s; }
}
@keyframes rise { from { opacity: 0; translate: 0 1.25rem; } }
```

### 5.5 Texture & depth
- Paper grain on cream: SVG `feTurbulence` noise on `body::before`, `opacity: .04`, `pointer-events: none`.
- Red sections: soft radial light top-left so the red feels alive.
- Warm-tinted shadows only on interactive cards on hover.
- **No** wave dividers, glass blur, or stock-photo overlays.

### 5.6 Icon system
- 24×24 grid, 2 px round stroke, no fills — same DNA as the logo.
- Set: drop, plasma bag, platelet, white cell, red cell, haemoglobin, hands, heart, compatibility, document, envelope, membership card.
- Inline SVG with `currentColor`, works on red and cream.

---

## 6. Professional details (any direction)

**Greek typography**
- `<html lang="el">` — required for the next two.
- `text-transform: uppercase` with `lang="el"` drops accents automatically (ΑΙΜΑ, not ΑΊΜΑ). Never type accented caps by hand.
- Greek quotes «…» and a real ellipsis ….
- `hyphens: auto` for narrow columns; `text-wrap: pretty` for paragraphs, `balance` for headings.
- `font-variant-numeric: lining-nums tabular-nums` in tables.

**Interface**
- Visible focus ring (red on cream, white on red), 3 px, offset 3 px.
- Buttons ≥ 44 px tall; hover = colour shift + 2 px lift.
- Form errors inline, in Greek, icon + text.
- Designed 404 page.
- Per-article Open Graph image generated at build time.
- Favicon set from an SVG logo.
- Print stylesheet for articles and statute.

**Content**
- Replace stock photos with real ones; apply the duotone treatment.
- Home page: summary first, full letter on its own page.
- Check licences of existing stock images before reuse.

---

## 7. Next step

Pick a direction (or a mix), then prototype the home page at desktop and mobile before building all 17 pages.
