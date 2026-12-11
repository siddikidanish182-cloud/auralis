/**
 * Colour parsing, normalisation and WCAG contrast utilities.
 */
const NAMED = {
  white: '#ffffff', black: '#000000', red: '#ff0000', green: '#008000', blue: '#0000ff',
  yellow: '#ffff00', orange: '#ffa500', purple: '#800080', gray: '#808080', grey: '#808080',
  silver: '#c0c0c0', navy: '#000080', teal: '#008080', maroon: '#800000', olive: '#808000',
  aqua: '#00ffff', fuchsia: '#ff00ff', lime: '#00ff00', whitesmoke: '#f5f5f5', gainsboro: '#dcdcdc',
};

const clamp255 = (n) => Math.max(0, Math.min(255, Math.round(n)));
const channel = (v) => (String(v).endsWith('%') ? (parseFloat(v) / 100) * 255 : parseFloat(v));
const alpha = (v) => (v === undefined ? 1 : String(v).endsWith('%') ? parseFloat(v) / 100 : parseFloat(v));

function hslToRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return { r: clamp255(f(0) * 255), g: clamp255(f(8) * 255), b: clamp255(f(4) * 255) };
}

/** Parse any CSS colour string into { r, g, b, a } or null. */
export function parseColor(input) {
  if (!input) return null;
  const str = String(input).trim().toLowerCase();
  if (str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (NAMED[str]) return parseColor(NAMED[str]);

  let m = str.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let hex = m[1];
    if (![3, 4, 6, 8].includes(hex.length)) return null;
    if (hex.length <= 4) hex = [...hex].map((c) => c + c).join('');
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16), a };
  }

  m = str.match(/^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { r: clamp255(channel(m[1])), g: clamp255(channel(m[2])), b: clamp255(channel(m[3])), a: alpha(m[4]) };

  m = str.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) return { ...hslToRgb(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])), a: alpha(m[4]) };

  return null;
}

export const toHex = ({ r, g, b }) => '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('');

export function relativeLuminance({ r, g, b }) {
  const lin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(a, b) {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const COLOR_TOKEN = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi;

/** First parseable colour inside a value such as a `background` shorthand. */
export function firstColorIn(value) {
  if (!value) return null;
  const word = String(value).trim().toLowerCase().split(/\s+/).find((w) => NAMED[w]);
  const tokens = String(value).match(COLOR_TOKEN) || [];
  for (const t of tokens) {
    const c = parseColor(t);
    if (c) return c;
  }
  return word ? parseColor(word) : null;
}

const distance = (a, b) => Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);

/**
 * Extract every colour from CSS text and cluster near-identical shades.
 * Returns clusters sorted by usage, plus the "core palette" size: the number of
 * clusters needed to cover 80% of all colour usage (robust against framework CSS).
 */
export function analysePalette(cssText) {
  const counts = new Map();
  for (const token of cssText.match(COLOR_TOKEN) || []) {
    const c = parseColor(token);
    if (!c || c.a < 0.1) continue;
    const hex = toHex(c);
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const clusters = [];
  for (const [hex, count] of sorted) {
    const rgb = parseColor(hex);
    const home = clusters.find((cl) => distance(cl.rgb, rgb) < 18);
    if (home) home.count += count;
    else clusters.push({ hex, rgb, count });
  }
  clusters.sort((a, b) => b.count - a.count);
  const total = clusters.reduce((s, c) => s + c.count, 0) || 1;
  let covered = 0;
  let core = 0;
  for (const cl of clusters) {
    if (covered / total >= 0.8) break;
    covered += cl.count;
    core += 1;
  }
  return {
    total,
    distinct: clusters.length,
    core,
    swatches: clusters.slice(0, 12).map(({ hex, count }) => ({ hex, count, share: +(count / total).toFixed(3) })),
  };
}
