import firstImpression from './firstImpression.js';
import visual from './visual.js';
import layout from './layout.js';
import content from './content.js';
import trust from './trust.js';
import accessibility from './accessibility.js';
import performance from './performance.js';
import seo from './seo.js';

export const CATEGORIES = Object.freeze({
  firstImpression: { label: 'First Impression', weight: 1.3, blurb: 'Headline, hero and call-to-action — what visitors judge in the first seconds.' },
  visual: { label: 'Visual Design', weight: 1.3, blurb: 'Typography, colour discipline, imagery and craft details.' },
  layout: { label: 'Layout & Mobile', weight: 1.1, blurb: 'Responsiveness, structure and layout stability.' },
  content: { label: 'Content & Copy', weight: 1.0, blurb: 'Clarity, readability and persuasive flow.' },
  trust: { label: 'Trust & Credibility', weight: 1.0, blurb: 'Signals that a real, reliable business stands behind the site.' },
  accessibility: { label: 'Accessibility', weight: 0.9, blurb: 'Usable by everyone, on every device and assistive technology.' },
  performance: { label: 'Speed & Performance', weight: 0.9, blurb: 'How quickly the experience appears and responds.' },
  seo: { label: 'Search & Share Preview', weight: 0.7, blurb: 'How the brand appears on Google and when shared on social apps.' },
});

export const RULES = Object.freeze([
  ...firstImpression,
  ...visual,
  ...layout,
  ...content,
  ...trust,
  ...accessibility,
  ...performance,
  ...seo,
]);
