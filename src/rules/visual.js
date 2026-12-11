import { result as r, plural, pct } from './helpers.js';
import { declFor } from '../utils/css.js';
import { firstColorIn, contrastRatio, toHex } from '../utils/color.js';

const category = 'visual';

const px = (value) => {
  if (!value) return null;
  const m = String(value).match(/^([\d.]+)(px|rem|em|pt)?$/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return { px: n * 1, rem: n * 16, em: n * 16, pt: n * 1.333 }[m[2] || 'px'];
};

export default [
  {
    id: 'vis-typefaces',
    category,
    severity: 'high',
    weight: 4,
    effort: 'medium',
    title: 'Disciplined typography (2–3 typefaces)',
    why: 'Professional brands use one heading font and one body font. Many different fonts make a site look patched-together.',
    fix: 'Choose one display font for headings and one readable font for body text (e.g. "Playfair Display" + "Inter"), and apply them through CSS variables everywhere.',
    check(ctx) {
      const fonts = ctx.fonts;
      if (!fonts.length) return r(null, 'Font usage could not be measured from the stylesheets.');
      const names = fonts.map((f) => f.name);
      if (fonts.length <= 3) return r(1, `${plural(fonts.length, 'typeface')} in use — a disciplined system.`, names);
      if (fonts.length === 4) return r(0.6, '4 different typefaces — slightly too many for a cohesive brand.', names);
      return r(0.25, `${fonts.length} different typefaces detected — the typography feels inconsistent.`, names);
    },
  },
  {
    id: 'vis-palette',
    category,
    severity: 'high',
    weight: 4,
    effort: 'medium',
    title: 'Consistent colour palette',
    why: 'A tight palette (brand colour, accent, neutrals) is what makes a design feel intentional and premium.',
    fix: 'Define 1 primary, 1 accent and 3–4 neutral colours as CSS variables (--brand, --accent, --ink, --muted, --surface) and replace one-off colour values with them.',
    check(ctx) {
      const { core, distinct, swatches } = ctx.palette;
      if (!distinct) return r(null, 'No colour declarations found to analyse.');
      const ev = swatches.slice(0, 8).map((s) => s.hex);
      if (core <= 8) return r(1, `A core palette of ${core} colours covers 80% of usage.`, ev);
      if (core <= 14) return r(0.6, `${core} colours are needed to cover 80% of usage — the palette is drifting.`, ev);
      return r(0.25, `${core} different colours in regular use — the colour system is inconsistent.`, ev);
    },
  },
  {
    id: 'vis-contrast',
    category,
    severity: 'critical',
    weight: 5,
    effort: 'quick',
    title: 'Readable text contrast',
    why: 'Low-contrast text looks washed out, tires the eyes and is unreadable outdoors on mobile screens.',
    fix: 'Aim for a contrast ratio of at least 4.5:1 for body text (WCAG AA). Dark grey (#1f2937) on white or off-white (#f5f5f4) on near-black both work well.',
    check(ctx) {
      const targets = ['body', 'html', ':root'];
      const fg = firstColorIn(declFor(ctx.cssRules, targets, 'color', ctx.rootVars));
      const bgRaw = declFor(ctx.cssRules, targets, 'background-color', ctx.rootVars) || declFor(ctx.cssRules, targets, 'background', ctx.rootVars);
      const bg = bgRaw ? firstColorIn(bgRaw) : { r: 255, g: 255, b: 255, a: 1 };
      if (!fg || !bg || bg.a < 1 || fg.a < 1) return r(null, 'Base text colours could not be determined from CSS.');
      const ratio = contrastRatio(fg, bg);
      const ev = [`Text ${toHex(fg)} on ${toHex(bg)} → ${ratio.toFixed(2)}:1`];
      if (ratio >= 7) return r(1, `Excellent body text contrast (${ratio.toFixed(1)}:1).`, ev);
      if (ratio >= 4.5) return r(0.9, `Body text contrast meets WCAG AA (${ratio.toFixed(1)}:1).`, ev);
      if (ratio >= 3) return r(0.45, `Body text contrast is weak (${ratio.toFixed(1)}:1, needs 4.5:1).`, ev);
      return r(0, `Body text contrast is very poor (${ratio.toFixed(1)}:1).`, ev);
    },
  },
  {
    id: 'vis-font-size',
    category,
    severity: 'high',
    weight: 3,
    effort: 'quick',
    title: 'Comfortable body text size',
    why: 'Small text makes a site feel dated and is hard to read on phones — visitors simply stop reading.',
    fix: 'Set body text to 16–18px and avoid anything below 13px except legal fine print.',
    check(ctx) {
      const base = px(declFor(ctx.cssRules, ['body', 'html'], 'font-size', ctx.rootVars));
      const sizes = ctx.cssRules.map((rule) => px(rule.decls['font-size'])).filter((n) => n && n > 0);
      const tiny = sizes.filter((n) => n < 12).length;
      const tinyShare = sizes.length ? tiny / sizes.length : 0;
      if (base && base < 14) return r(0.2, `Base font size is only ${base}px.`, [`body font-size: ${base}px`]);
      if (tinyShare > 0.25) return r(0.5, `${pct(tinyShare)} of font-size declarations are below 12px.`);
      if (base && base < 15.5) return r(0.7, `Base font size is ${base}px — 16px or more reads better.`);
      return r(1, base ? `Base font size is ${base}px.` : 'No undersized text styles detected.');
    },
  },
  {
    id: 'vis-line-height',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Breathing room between lines',
    why: 'Cramped lines of text look dense and cheap; generous line spacing instantly makes content feel premium.',
    fix: 'Set line-height: 1.5–1.7 on body text and 1.1–1.25 on large headings.',
    check(ctx) {
      const raw = declFor(ctx.cssRules, ['body', 'p', 'html'], 'line-height', ctx.rootVars);
      if (!raw) return r(0.5, 'No line-height set for body text — browsers default to a cramped ~1.2.');
      const n = parseFloat(raw);
      if (/px$/.test(raw)) return r(0.8, `Line height is a fixed ${raw}; a unitless value scales better.`, [raw]);
      if (n >= 1.4 && n <= 2) return r(1, `Comfortable body line-height (${raw}).`, [raw]);
      return r(0.45, `Body line-height of ${raw} is outside the comfortable 1.4–1.8 range.`, [raw]);
    },
  },
  {
    id: 'vis-webfonts',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Branded web fonts',
    why: 'Default system fonts make a site look like every other template. A carefully chosen typeface gives the brand personality.',
    fix: 'Load a brand font via Google Fonts or self-hosted @font-face (with font-display: swap).',
    check(ctx) {
      const { $ } = ctx;
      const providers = $('link[href*="fonts.googleapis"], link[href*="fonts.bunny"], link[href*="typekit"], link[href*="fonts.com"]').length;
      const faces = (ctx.css.match(/@font-face/gi) || []).length;
      if (providers || faces) return r(1, 'Custom web fonts are loaded.', ctx.fonts.slice(0, 4).map((f) => f.name));
      return r(0.4, 'Only default system fonts detected — the typography lacks brand character.');
    },
  },
  {
    id: 'vis-imagery',
    category,
    severity: 'high',
    weight: 4,
    effort: 'large',
    title: 'Meaningful visual content',
    why: 'Real photos, product shots and illustrations hold attention far better than text alone and build emotional connection.',
    fix: 'Add authentic photography (team, workplace, products, results) or custom illustrations. Avoid generic stock photos where possible.',
    check(ctx) {
      const { $ } = ctx;
      const imgs = $('img, picture').length;
      const videos = $('video, iframe[src*="youtube"], iframe[src*="vimeo"]').length;
      const bgImages = (ctx.css.match(/background(-image)?\s*:[^;]*url\(/gi) || []).length;
      const total = imgs + videos + Math.min(bgImages, 5);
      if (total >= 5) return r(1, `Rich visual content (${imgs} images, ${videos} videos).`);
      if (total >= 2) return r(0.65, `Only ${plural(total, 'visual element')} — the page relies heavily on text.`);
      return r(0.15, 'Almost no images or video — the page feels text-heavy and flat.');
    },
  },
  {
    id: 'vis-modern-layout',
    category,
    severity: 'high',
    weight: 3,
    effort: 'large',
    title: 'Modern layout techniques',
    why: 'Table-based or float-based layouts look dated, break on mobile and limit what the design can do.',
    fix: 'Rebuild page sections with CSS Flexbox and Grid; reserve <table> for real tabular data only.',
    check(ctx) {
      const { $ } = ctx;
      const modern = /display\s*:\s*(inline-)?(flex|grid)/i.test(ctx.css);
      const layoutTables = $('table table').length + $('table[width], table[bgcolor], td[width]').length;
      if (layoutTables > 2) return r(0.1, 'The page uses HTML tables for layout — a strong sign of an outdated design.');
      return modern ? r(1, 'Uses Flexbox / CSS Grid for layout.') : r(0.5, 'No Flexbox or Grid usage detected in the CSS.');
    },
  },
  {
    id: 'vis-deprecated',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'medium',
    title: 'No outdated HTML styling',
    why: 'Tags like <font>, <center> and <marquee> are instantly recognisable as 2000s-era web design.',
    fix: 'Remove presentational tags/attributes and move styling into CSS classes.',
    check(ctx) {
      const { $ } = ctx;
      const found = ['font', 'center', 'marquee', 'blink', '[bgcolor]']
        .map((s) => [s, $(s).length])
        .filter(([, n]) => n > 0);
      if (!found.length) return r(1, 'No deprecated presentational HTML found.');
      return r(0.2, 'Deprecated presentational HTML found.', found.map(([s, n]) => `${s} × ${n}`));
    },
  },
  {
    id: 'vis-inline-styles',
    category,
    severity: 'low',
    weight: 1,
    effort: 'medium',
    title: 'Centralised styling (design system)',
    why: 'Heavy inline styling usually means one-off spacing and colours, which creates visual inconsistency over time.',
    fix: 'Move inline style="" rules into reusable CSS classes or design tokens.',
    check(ctx) {
      const n = ctx.$('body [style]').length;
      if (n > 40) return r(0.4, `${n} elements use inline styles — the design system is fragmented.`);
      if (n > 15) return r(0.8, `${n} elements use inline styles.`);
      return r(1, 'Styling is centralised in stylesheets.');
    },
  },
  {
    id: 'vis-interaction',
    category,
    severity: 'low',
    weight: 2,
    effort: 'quick',
    title: 'Micro-interactions & hover feedback',
    why: 'Subtle hover states and transitions make a site feel alive, responsive and carefully crafted.',
    fix: 'Add hover/focus states to buttons, cards and links with short transitions (150–250ms) — e.g. slight lift, shadow or colour shift.',
    check(ctx) {
      const hover = /:hover/i.test(ctx.css);
      const transition = /transition\s*:/i.test(ctx.css) || /animation\s*:/i.test(ctx.css);
      if (hover && transition) return r(1, 'Hover states and transitions are defined.');
      if (hover) return r(0.7, 'Hover states exist but without smooth transitions.');
      return r(0.35, 'No hover states or transitions found — the interface feels static.');
    },
  },
  {
    id: 'vis-icons',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'Consistent iconography',
    why: 'Icons help visitors scan services and features quickly and add visual rhythm to text sections.',
    fix: 'Use one icon family (e.g. Lucide, Phosphor or Material Symbols) for services, features and contact details.',
    check(ctx) {
      const { $ } = ctx;
      const icons = $('svg, i[class*="fa-"], i[class*="icon"], span[class*="icon"], [class*="material-symbols"], [class*="material-icons"], i[class*="bi-"]').length;
      return icons >= 3 ? r(1, `${icons} icons support the content.`) : r(0.5, 'Little or no iconography used to support scanning.');
    },
  },
];
