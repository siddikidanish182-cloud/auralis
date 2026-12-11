import { result as r, pct } from './helpers.js';

const category = 'accessibility';

export default [
  {
    id: 'a11y-alt',
    category,
    severity: 'high',
    weight: 4,
    effort: 'quick',
    title: 'Image descriptions (alt text)',
    why: 'Alt text lets screen-reader users understand images and helps images rank in Google Image search.',
    fix: 'Add a short, descriptive alt attribute to every meaningful image; use alt="" for purely decorative ones.',
    check(ctx) {
      const imgs = ctx.$('img').toArray();
      if (!imgs.length) return r(null, 'No images to evaluate.');
      const missing = imgs.filter((el) => ctx.$(el).attr('alt') === undefined);
      const share = 1 - missing.length / imgs.length;
      const ev = missing.slice(0, 4).map((el) => (ctx.$(el).attr('src') || '').split('/').pop());
      if (share === 1) return r(1, 'Every image has an alt attribute.');
      return r(share >= 0.9 ? 0.8 : share * 0.8, `${missing.length} of ${imgs.length} images (${pct(1 - share)}) have no alt text.`, ev);
    },
  },
  {
    id: 'a11y-lang',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Page language declared',
    why: 'The lang attribute lets screen readers pronounce text correctly and helps browsers offer translation.',
    fix: 'Add lang to the html tag, e.g. <html lang="en"> or <html lang="hi">.',
    check(ctx) {
      const lang = ctx.$('html').attr('lang');
      return lang ? r(1, `Language declared: "${lang}".`) : r(0, 'No lang attribute on the <html> tag.');
    },
  },
  {
    id: 'a11y-form-labels',
    category,
    severity: 'high',
    weight: 3,
    effort: 'quick',
    title: 'Labelled form fields',
    why: 'Unlabelled fields confuse users once they start typing (placeholders disappear) and block screen-reader users from submitting enquiries.',
    fix: 'Give every input a visible <label for="…">. Placeholders should only show examples, not replace labels.',
    check(ctx) {
      const { $ } = ctx;
      const fields = $('input, select, textarea').toArray().filter((el) => !/^(hidden|submit|button|image|reset)$/i.test($(el).attr('type') || ''));
      if (!fields.length) return r(null, 'No form fields on this page.');
      const unlabelled = fields.filter((el) => {
        const $el = $(el);
        const id = $el.attr('id');
        return !(
          (id && $(`label[for="${id.replace(/"/g, '')}"]`).length) ||
          $el.closest('label').length ||
          $el.attr('aria-label') ||
          $el.attr('aria-labelledby') ||
          $el.attr('title')
        );
      });
      if (!unlabelled.length) return r(1, `All ${fields.length} form fields are labelled.`);
      const share = 1 - unlabelled.length / fields.length;
      return r(share * 0.8, `${unlabelled.length} of ${fields.length} form fields have no label.`, unlabelled.slice(0, 4).map((el) => $(el).attr('placeholder') || $(el).attr('name') || el.tagName));
    },
  },
  {
    id: 'a11y-zoom',
    category,
    severity: 'high',
    weight: 3,
    effort: 'quick',
    title: 'Pinch-to-zoom allowed',
    why: 'Blocking zoom frustrates mobile users with small text or low vision and fails accessibility standards.',
    fix: 'Remove user-scalable=no and maximum-scale=1 from the viewport meta tag.',
    check(ctx) {
      const content = ctx.$('meta[name="viewport"]').attr('content') || '';
      if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/i.test(content)) return r(0, 'Zooming is disabled on mobile.', [content]);
      return r(1, 'Users can zoom freely.');
    },
  },
  {
    id: 'a11y-control-names',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Named buttons & icon links',
    why: 'Icon-only buttons with no label are announced as just "button" or "link" — users cannot tell what they do.',
    fix: 'Add aria-label to icon-only buttons and links (e.g. aria-label="Open menu", aria-label="Instagram").',
    check(ctx) {
      const { $ } = ctx;
      const nameless = $('a, button').toArray().filter((el) => {
        const $el = $(el);
        if (ctx.textOf(el) || $el.attr('aria-label') || $el.attr('aria-labelledby') || $el.attr('title')) return false;
        return !$el.find('img[alt]:not([alt=""]), svg title').length;
      });
      if (!nameless.length) return r(1, 'All buttons and links have accessible names.');
      return r(nameless.length > 10 ? 0.3 : 0.65, `${nameless.length} buttons/links have no accessible name.`, nameless.slice(0, 4).map((el) => $(el).attr('href') || $(el).attr('class') || el.tagName));
    },
  },
  {
    id: 'a11y-focus',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Visible keyboard focus',
    why: 'Removing focus outlines makes the site unusable with a keyboard and hides where the user is on the page.',
    fix: 'Never remove outlines globally. Style them instead: :focus-visible { outline: 2px solid var(--brand); outline-offset: 3px; }',
    check(ctx) {
      const removed = /outline\s*:\s*(none|0)\b/i.test(ctx.css);
      const restyled = /:focus-visible/i.test(ctx.css);
      if (removed && !restyled) return r(0.4, 'Focus outlines are removed without a :focus-visible replacement.');
      return r(1, restyled ? 'Custom :focus-visible styles are defined.' : 'Default focus outlines are preserved.');
    },
  },
];
