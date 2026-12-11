import { result as r } from './helpers.js';

const category = 'trust';

const SOCIAL = /(facebook\.com|instagram\.com|linkedin\.com|twitter\.com|\/\/x\.com|youtube\.com|tiktok\.com|pinterest\.|behance\.net|dribbble\.com|wa\.me|whatsapp\.com)/i;

export default [
  {
    id: 'tru-https',
    category,
    severity: 'critical',
    weight: 5,
    effort: 'quick',
    title: 'Secure connection (HTTPS)',
    why: 'Browsers label non-HTTPS sites "Not secure", which immediately destroys trust — especially on contact or payment forms.',
    fix: 'Install a free SSL certificate (e.g. Let\'s Encrypt or via your host) and redirect all http:// traffic to https://.',
    check: (ctx) => (ctx.isHttps ? r(1, 'Site is served securely over HTTPS.') : r(0, 'Site is served over insecure HTTP.')),
  },
  {
    id: 'tru-contact',
    category,
    severity: 'high',
    weight: 4,
    effort: 'quick',
    title: 'Easy-to-find contact details',
    why: 'Visible phone, email or address proves a real business stands behind the website and lowers the barrier to reach out.',
    fix: 'Show a clickable phone number (tel:), email (mailto:) or WhatsApp link in the header or footer, and link to a contact page.',
    check(ctx) {
      const signals = [];
      if (ctx.links.some((l) => l.href.startsWith('tel:'))) signals.push('Click-to-call phone');
      if (ctx.links.some((l) => l.href.startsWith('mailto:'))) signals.push('Email link');
      if (ctx.links.some((l) => /wa\.me|whatsapp/i.test(l.href))) signals.push('WhatsApp');
      if (ctx.links.some((l) => /contact/i.test(l.href) || /contact/i.test(l.text))) signals.push('Contact page');
      if (/\+?\d[\d\s().-]{8,}\d/.test(ctx.bodyText)) signals.push('Phone number in text');
      if (signals.length >= 2) return r(1, 'Contact options are clearly available.', signals);
      if (signals.length === 1) return r(0.6, 'Only one contact method is visible.', signals);
      return r(0, 'No contact details or contact page link found.');
    },
  },
  {
    id: 'tru-social-proof',
    category,
    severity: 'high',
    weight: 4,
    effort: 'medium',
    title: 'Social proof (reviews, clients, results)',
    why: 'People trust other customers more than the company itself. Testimonials, ratings and client logos are among the strongest conversion drivers.',
    fix: 'Add a testimonials section with real names/photos, Google review ratings, client logos or case-study numbers (e.g. "500+ projects delivered").',
    check(ctx) {
      const { $ } = ctx;
      const byClass = $('[class*="testimonial" i], [class*="review" i], [class*="rating" i], [class*="client" i], [class*="partner" i], [class*="trust" i], blockquote').length;
      const byText = ctx.bodyText.match(/testimonial|what (our )?(clients|customers) say|reviews?|rated \d|trusted by|happy (clients|customers)|case stud(y|ies)|★/gi) || [];
      if (byClass >= 2 || (byClass && byText.length)) return r(1, 'Testimonials, reviews or client proof are present.', [...new Set(byText)].slice(0, 4));
      if (byClass || byText.length) return r(0.55, 'Some social proof exists but it is not prominent.', [...new Set(byText)].slice(0, 4));
      return r(0, 'No testimonials, reviews or client logos detected.');
    },
  },
  {
    id: 'tru-social-links',
    category,
    severity: 'low',
    weight: 2,
    effort: 'quick',
    title: 'Linked social profiles',
    why: 'Active social profiles show the brand is real and current, and give visitors another way to follow the company.',
    fix: 'Add icon links to your active Instagram, LinkedIn, Facebook or YouTube profiles in the footer.',
    check(ctx) {
      const hits = [...new Set(ctx.links.filter((l) => SOCIAL.test(l.href)).map((l) => l.href.match(SOCIAL)[1].replace('//', '')))];
      return hits.length ? r(1, `Linked to ${hits.length} social platform(s).`, hits) : r(0.3, 'No social media profiles linked.');
    },
  },
  {
    id: 'tru-legal',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'quick',
    title: 'Privacy policy & terms',
    why: 'Legal pages signal a legitimate, compliant business — and are legally required in many regions when you collect form data.',
    fix: 'Publish a Privacy Policy and Terms page and link them in the footer.',
    check(ctx) {
      const found = ctx.links.filter((l) => /privacy|terms|cookie|refund|disclaimer/i.test(`${l.href} ${l.text}`)).map((l) => l.text || l.href);
      return found.length ? r(1, 'Legal pages are linked.', [...new Set(found)]) : r(0.2, 'No privacy policy or terms link found.');
    },
  },
  {
    id: 'tru-about',
    category,
    severity: 'medium',
    weight: 2,
    effort: 'medium',
    title: 'About / team story',
    why: 'People buy from people. An About page with the team and story turns an anonymous website into a brand visitors can relate to.',
    fix: 'Create an About page with the founding story, team photos, years in business and values, and link it in the main menu.',
    check(ctx) {
      const has = ctx.links.some((l) => /about|our-story|team|who-we-are/i.test(`${l.href} ${l.text}`)) || /about us|our story|our team|who we are/i.test(ctx.bodyText);
      return has ? r(1, 'An About / team section is available.') : r(0.3, 'No About page or team story found.');
    },
  },
  {
    id: 'tru-favicon',
    category,
    severity: 'low',
    weight: 1,
    effort: 'quick',
    title: 'Favicon & app icons',
    why: 'A branded tab icon looks professional and helps visitors find your site among many open tabs and bookmarks.',
    fix: 'Add favicon.svg / favicon.ico and an apple-touch-icon in <head>.',
    check(ctx) {
      const icons = ctx.$('link[rel*="icon" i]').length;
      return icons ? r(1, `${icons} icon declaration(s) found.`) : r(0.5, 'No favicon declared in the page head.');
    },
  },
];
