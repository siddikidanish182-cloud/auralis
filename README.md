<div align="center">

# ◆ Auralis

### Website Design Intelligence

**See your website the way your customers do.**

Auralis audits any website against **58 weighted design, trust and conversion checkpoints**
and delivers a prioritised, consultant-grade plan to make it more attractive.

`Node.js 18+` · `Express` · `Cheerio` · `Zero build step` · `MIT`

</div>

---

## What it does

Point Auralis at any public URL. In seconds it returns:

| Output | Description |
|---|---|
| **Design Score (0–100) + Grade** | Weighted overall score with an executive verdict |
| **8 category scores** | First Impression · Visual Design · Layout & Mobile · Content & Copy · Trust & Credibility · Accessibility · Speed & Performance · Search & Share Preview |
| **Priority Action Plan** | Top 6 fixes ranked by *business impact ÷ effort*, plus the score the site could reach after fixing them |
| **Design DNA** | Extracted colour palette, typefaces, platform/tech stack and page statistics |
| **Full audit** | Every checkpoint with status, evidence, *why it matters* and *how to fix it* |
| **Exports** | PDF (print-optimised layout) and JSON |

### Examples of what it catches

- Missing or weak headline, no call-to-action above the fold, no hero section
- Too many fonts, an inconsistent colour palette, poor text contrast, tiny or cramped text
- No mobile viewport, no responsive breakpoints, rigid fixed-width layouts
- No testimonials, contact details, About page, privacy policy or social links
- Lorem ipsum, outdated copyright year, walls of text, "click here" links
- Missing alt text, unlabelled forms, disabled zoom, hidden focus outlines
- Slow server, render-blocking scripts, no lazy loading, old image formats
- Missing title/description, no WhatsApp/LinkedIn share preview (Open Graph)

---

## Quick start

```bash
npm install
npm start
# → open http://localhost:4310
```

Development with auto-reload:

```bash
npm run dev
```

### Command line

```bash
node bin/auralis.js example.com
node bin/auralis.js example.com --json
node bin/auralis.js example.com --out report.json
```

### REST API

```http
POST /api/audit
Content-Type: application/json

{ "url": "example.com", "fresh": false }
```

```http
GET /api/health
```

Errors always come back in one shape:

```json
{ "error": { "code": "TIMEOUT", "message": "The website took longer than 15s to respond." } }
```

---

## Architecture

```
auralis/
├── bin/auralis.js            CLI
├── src/
│   ├── server.js             HTTP server, rate limiting, caching, error handling
│   ├── config.js             Environment-driven configuration
│   ├── core/
│   │   ├── fetcher.js        Hardened fetching (SSRF guard, redirects, size & time limits)
│   │   ├── context.js        Builds the audit context once (CSS, CTAs, text, document order)
│   │   ├── engine.js         Runs rules, scores categories, builds the action plan
│   │   ├── tech.js           Platform / framework fingerprinting
│   │   └── errors.js
│   ├── rules/                58 checkpoints, one file per category
│   └── utils/                Colour science (WCAG contrast, palette clustering), CSS reader, logger
├── public/                   Web console (vanilla JS, no build step)
└── test/                     node:test suite + HTML fixtures
```

**Pipeline:** `normalise URL → fetch page → fetch stylesheets → build context → evaluate rules → score → prioritise → report`

### Scoring model

- Each rule returns a score from 0 to 1 (or `null` when it cannot be measured, so it is excluded rather than penalised).
- Category score = weighted average of its rules.
- Overall score = weighted average of categories (First Impression and Visual Design weigh most).
- Action-plan priority = `weight × (1 − score) × severity ÷ effort`.

### Adding a rule

Create an object in the right `src/rules/*.js` file:

```js
{
  id: 'vis-example',
  category: 'visual',
  severity: 'medium',        // critical | high | medium | low
  weight: 2,                 // importance inside its category
  effort: 'quick',           // quick | medium | large
  title: 'Short checkpoint name',
  why: 'Business impact in plain language.',
  fix: 'Concrete, actionable recommendation.',
  check(ctx) {
    return result(1, 'Message shown in the report', ['optional evidence']);
  },
}
```

The test suite checks automatically that every rule is fully documented.

---

## Security

- **SSRF protection:** every request, including each redirect hop, must resolve to a public IP. Localhost and private ranges are blocked.
- Hard limits: 15s page timeout, 5 MB HTML, 1.5 MB per stylesheet, 5 redirects.
- Per-IP rate limiting, in-flight de-duplication and a 10-minute result cache.
- Strict security headers and CSP on the console; untrusted site content is always HTML-escaped.

> `ALLOW_PRIVATE_HOSTS=true` exists only for local testing. Never enable it in production.

---

## Testing

```bash
npm test
```

---

## Roadmap

- Headless-browser mode (Playwright) for rendered screenshots, real above-the-fold detection and computed contrast on every element
- Competitor comparison: audit two sites side by side
- White-label PDF reports with agency branding
- Scheduled monitoring with score-change alerts

---

<div align="center">

© 2026 Auralis Labs · MIT License

</div>
