/**
 * Builds the immutable "audit context" every rule reads from.
 * All expensive work (CSS parsing, CTA detection, text extraction) happens once here.
 */
import { parseCss, collectRootVars, fontFamilies } from '../utils/css.js';
import { analysePalette } from '../utils/color.js';

export const CTA_PATTERN =
  /\b(get started|start (now|free|today|your|here)|sign ?up|register|join|book|schedule|request|get (a |an |your |my )?(quote|demo|started|in touch|offer|free|access|estimate)|contact( us)?|talk to|call (us|now|today)|buy|shop|order|subscribe|download|try|enquire|inquire|apply|hire|reserve|claim|explore|discover|see (pricing|plans|how)|view (plans|pricing|products|menu|collection)|add to cart|whatsapp)\b/i;

const BUTTON_CLASS = /\b(btn|button|cta)\b|btn-|button-|-btn|-button|cta-/i;

export function buildContext(page, $, sheets) {
  const textOf = (el) => $(el).text().replace(/\s+/g, ' ').trim();

  // Inline <style> blocks + style="" attributes + external stylesheets.
  const inlineCss = $('style').map((_, el) => $(el).text()).get().join('\n');
  const styleAttrs = $('[style]').map((_, el) => `x{${$(el).attr('style')}}`).get().join('\n');
  const css = `${sheets.css}\n${inlineCss}`;
  const cssRules = parseCss(`${css}\n${styleAttrs}`);
  const rootVars = collectRootVars(cssRules);

  // Visible text.
  const $body = $('body').clone();
  $body.find('script, style, noscript, template, svg, iframe').remove();
  const bodyText = $body.text().replace(/\s+/g, ' ').trim();
  const wordCount = bodyText ? bodyText.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;

  // Document order — lets rules reason about "above the fold" without a browser.
  const allEls = $('body *').toArray();
  const indexOf = new Map(allEls.map((el, i) => [el, i]));
  const firstH1 = $('h1').get(0);
  const firstH2 = $('h2').get(0);
  let topBoundary = firstH2 ? indexOf.get(firstH2) : Math.ceil(allEls.length * 0.35);
  if (firstH1 && topBoundary <= indexOf.get(firstH1)) topBoundary = indexOf.get(firstH1) + 60;

  // Calls to action.
  const ctas = [];
  $('a, button, input[type="submit"], input[type="button"]').each((_, el) => {
    const $el = $(el);
    const label = (textOf(el) || $el.attr('value') || $el.attr('aria-label') || '').slice(0, 60);
    if (!label || label.length > 45) return;
    const cls = $el.attr('class') || '';
    if (CTA_PATTERN.test(label) || (BUTTON_CLASS.test(cls) && label.length >= 2)) {
      const idx = indexOf.get(el) ?? Infinity;
      ctas.push({ label, inTop: idx <= topBoundary, position: allEls.length ? idx / allEls.length : 0 });
    }
  });

  const links = $('a[href]').map((_, el) => ({ href: ($(el).attr('href') || '').trim(), text: textOf(el) })).get();

  let hostname = '';
  try { hostname = new URL(page.url).hostname; } catch { /* noop */ }

  return Object.freeze({
    url: page.url,
    hostname,
    isHttps: page.url.startsWith('https:'),
    status: page.status,
    headers: page.headers || {},
    html: page.text,
    htmlBytes: page.bytes,
    truncated: page.truncated,
    ttfbMs: page.ttfbMs,
    totalMs: page.totalMs,
    redirects: page.redirects || 0,
    $,
    textOf,
    css,
    cssRules,
    rootVars,
    cssFiles: sheets.files,
    stylesheetCount: sheets.discovered,
    palette: analysePalette(`${css}\n${styleAttrs}`),
    fonts: fontFamilies(cssRules, rootVars),
    bodyText,
    wordCount,
    topBoundary,
    indexOf,
    ctas,
    links,
    year: new Date().getFullYear(),
  });
}
