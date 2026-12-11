import { result as r, plural } from './helpers.js';

const category = 'content';

export default [
  {
    id: 'con-depth',
    category,
    severity: 'high',
    weight: 3,
    effort: 'large',
    title: 'Enough content to persuade',
    why: 'Thin pages fail to answer visitor questions and rank poorly in search, so the company loses both trust and traffic.',
    fix: 'Cover the essentials: what you offer, who it is for, how it works, proof (results, reviews) and a clear next step — at least 300 words on key pages.',
    check(ctx) {
      const n = ctx.wordCount;
      if (n >= 300) return r(1, `${n} words of content on the page.`);
      if (n >= 120) return r(0.6, `Only ${n} words — the page may not answer key visitor questions.`);
      return r(0.15, `Very little content (${n} words).`);
    },
  },
  {
    id: 'con-headings',
    category,
    severity: 'medium',
    weight: 3,
    effort: 'quick',
    title: 'Scannable heading hierarchy',
    why: 'Visitors scan headings first. A logical H1 → H2 → H3 structure guides the eye and makes long pages digestible.',
    fix: 'Give each section an H2, use H3 for sub-points, and never skip levels (e.g. H2 straight to H4).',
    check(ctx) {
      const levels = ctx.$('h1, h2, h3, h4, h5, h6').toArray().map((el) => Number(el.tagName[1]));
      const h2 = levels.filter((l) => l === 2).length;
      let skips = 0;
      for (let i = 1; i < levels.length; i += 1) if (levels[i] - levels[i - 1] > 1) skips += 1;
      if (!levels.length) return r(0, 'The page has no headings at all.');
      if (!h2 && ctx.wordCount > 250) return r(0.4, 'Long content without H2 section headings is hard to scan.');
      if (skips > 2) return r(0.6, `Heading levels are skipped ${skips} times.`);
      return r(1, `${plural(levels.length, 'heading')} with a logical hierarchy.`);
    },
  },
  {
    id: 'con-paragraphs',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Short, readable paragraphs',
    why: 'Walls of text get skipped. Short paragraphs, bullet points and bold key phrases keep visitors reading.',
    fix: 'Keep paragraphs to 2–4 sentences (under ~80 words) and convert lists of features into bullet points.',
    check(ctx) {
      const long = ctx.$('p').toArray().map(ctx.textOf).filter((t) => t.split(/\s+/).length > 120);
      if (!long.length) return r(1, 'Paragraph lengths are comfortable.');
      return r(long.length > 3 ? 0.3 : 0.6, `${plural(long.length, 'paragraph')} exceed 120 words.`, long.map((t) => `${t.slice(0, 90)}…`));
    },
  },
  {
    id: 'con-link-text',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'Descriptive button & link text',
    why: '"Click here" and "Read more" waste valuable space; specific labels increase clicks and help accessibility.',
    fix: 'Replace generic labels with specific ones: "Read more" → "See our pricing", "Click here" → "Download the brochure".',
    check(ctx) {
      const generic = ctx.links.filter((l) => /^(click here|here|read more|more|link|this|go)$/i.test(l.text));
      if (generic.length > 8) return r(0.3, `${generic.length} links use generic labels.`, [...new Set(generic.map((l) => l.text))]);
      if (generic.length > 3) return r(0.65, `${generic.length} links use generic labels.`, [...new Set(generic.map((l) => l.text))]);
      return r(1, 'Link labels are descriptive.');
    },
  },
  {
    id: 'con-placeholder',
    category,
    severity: 'critical',
    weight: 4,
    effort: 'quick',
    title: 'No placeholder or unfinished content',
    why: 'Lorem ipsum or "coming soon" sections tell visitors the business is unfinished or careless.',
    fix: 'Replace every placeholder with real copy or remove the section until it is ready.',
    check(ctx) {
      const m = ctx.bodyText.match(/lorem ipsum|dolor sit amet|under construction|your (text|title|heading|content) here|sample text|insert (text|content) here|page coming soon/gi);
      return m ? r(0, 'Placeholder or unfinished content is visible.', [...new Set(m)]) : r(1, 'No placeholder text detected.');
    },
  },
  {
    id: 'con-freshness',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Site looks actively maintained',
    why: 'An old copyright year makes visitors wonder whether the company is still operating.',
    fix: 'Update the footer to the current year — ideally generated automatically.',
    check(ctx) {
      const matches = [...ctx.bodyText.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–—]\s*)?(\d{4})/gi)].map((m) => Number(m[1]));
      if (!matches.length) return r(null, 'No copyright year found.');
      const year = Math.max(...matches);
      if (year >= ctx.year) return r(1, `Copyright year is current (${year}).`);
      if (year === ctx.year - 1) return r(0.8, `Copyright says ${year} — update it to ${ctx.year}.`);
      return r(0.3, `Copyright year is ${year} — the site looks abandoned.`, [`© ${year}`]);
    },
  },
  {
    id: 'con-cta-repeat',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Calls-to-action throughout the page',
    why: 'Visitors become ready to act at different points. Repeating the main action after key sections captures them when they are convinced.',
    fix: 'Repeat the primary call-to-action after the services/benefits section and again in a closing banner before the footer.',
    check(ctx) {
      const lower = ctx.ctas.filter((c) => c.position > 0.5).length;
      if (ctx.ctas.length >= 3 && lower) return r(1, `${ctx.ctas.length} calls-to-action spread across the page.`);
      if (ctx.ctas.length >= 2) return r(0.7, 'Calls-to-action exist but are not repeated in the lower half of the page.');
      return r(ctx.ctas.length ? 0.5 : 0.1, ctx.ctas.length ? 'Only one call-to-action on the whole page.' : 'No calls-to-action found.');
    },
  },
];
