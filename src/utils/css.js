/**
 * Lightweight, dependency-free CSS reader.
 * Not a full CSS parser — it extracts flat rule blocks (including those nested
 * inside @media) which is exactly what the design heuristics need.
 */
export function parseCss(cssText) {
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(clean))) {
    const selector = m[1].trim();
    if (!selector) continue;
    const decls = {};
    for (const part of m[2].split(';')) {
      const i = part.indexOf(':');
      if (i < 0) continue;
      const prop = part.slice(0, i).trim().toLowerCase();
      const value = part.slice(i + 1).trim().replace(/\s*!important$/i, '');
      if (prop && value) decls[prop] = value;
    }
    rules.push({ selector, selectors: selector.split(',').map((s) => s.trim().toLowerCase()), decls });
  }
  return rules;
}

/** Collect custom properties declared on :root / html / body. */
export function collectRootVars(rules) {
  const vars = {};
  for (const rule of rules) {
    if (!rule.selectors.some((s) => s === ':root' || s === 'html' || s === 'body')) continue;
    for (const [prop, value] of Object.entries(rule.decls)) {
      if (prop.startsWith('--') && !(prop in vars)) vars[prop] = value;
    }
  }
  return vars;
}

/** Resolve var(--x, fallback) references (up to 5 levels deep). */
export function resolveVars(value, vars, depth = 0) {
  if (!value || depth > 5 || !value.includes('var(')) return value;
  const next = value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g, (_, name, fallback) =>
    vars[name] !== undefined ? vars[name] : fallback !== undefined ? fallback.trim() : '',
  );
  return resolveVars(next, vars, depth + 1);
}

/** Last declared value of `prop` for any rule whose selector list contains one of `targets`. */
export function declFor(rules, targets, prop, vars = {}) {
  let found;
  for (const rule of rules) {
    if (rule.selectors.some((s) => targets.includes(s)) && rule.decls[prop] !== undefined) {
      found = rule.decls[prop];
    }
  }
  return found === undefined ? undefined : resolveVars(found, vars);
}

const GENERIC = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'inherit', 'initial', 'unset', 'revert',
  'ui-sans-serif', 'ui-serif', 'ui-monospace', 'emoji', 'math',
]);
const SYSTEM = new Set(['system-ui', '-apple-system', 'blinkmacsystemfont', 'segoe ui']);
const ICON_FONT = /awesome|fontawesome|material ?(icons|symbols)|icomoon|dashicons|bootstrap-icons|eicons|glyphicons|swiper-icons|slick|ionicons|feather|remixicon|themify|elegant ?icons|simple-line-icons|fa\b|fa-/i;

/** Primary font families in use, ignoring icon fonts and generic fallbacks. */
export function fontFamilies(rules, vars) {
  const counts = new Map();
  for (const rule of rules) {
    if (rule.selector.startsWith('@font-face')) continue;
    const raw = resolveVars(rule.decls['font-family'], vars);
    if (!raw) continue;
    const first = raw.split(',')[0].trim().replace(/^['"]|['"]$/g, '');
    if (!first || ICON_FONT.test(first)) continue;
    const key = first.toLowerCase();
    if (GENERIC.has(key)) continue;
    const name = SYSTEM.has(key) ? 'System UI stack' : first;
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

export const isIconFont = (name) => ICON_FONT.test(name);
