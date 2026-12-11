/** Fingerprints the platform / frameworks a site is built with. */
const SIGNATURES = [
  ['WordPress', (c) => /wp-content|wp-includes/i.test(c.html)],
  ['Elementor', (c) => /elementor/i.test(c.html)],
  ['Shopify', (c) => /cdn\.shopify\.com|Shopify\.theme/i.test(c.html)],
  ['Wix', (c) => /wixstatic\.com|_wixCIDX|wix-code/i.test(c.html)],
  ['Squarespace', (c) => /squarespace/i.test(c.html)],
  ['Webflow', (c) => /webflow/i.test(c.html)],
  ['Framer', (c) => /framerusercontent|__framer/i.test(c.html)],
  ['Next.js', (c) => /__NEXT_DATA__|\/_next\//.test(c.html)],
  ['Nuxt', (c) => /__NUXT__|\/_nuxt\//.test(c.html)],
  ['React', (c) => /data-reactroot|react(-dom)?(\.production)?(\.min)?\.js/i.test(c.html)],
  ['Vue.js', (c) => /data-v-[0-9a-f]{6,}|vue(\.runtime)?(\.global)?(\.prod)?(\.min)?\.js/i.test(c.html)],
  ['Angular', (c) => /ng-version=/i.test(c.html)],
  ['Bootstrap', (c) => /bootstrap(\.min)?\.(css|js)/i.test(c.html) || /\.navbar-expand-|\.col-md-/.test(c.css)],
  ['Tailwind CSS', (c) => /--tw-|tailwindcss/i.test(c.css) || /class="[^"]*\b(flex|grid) [^"]*\b(px|py|mt|mb)-\d/.test(c.html)],
  ['jQuery', (c) => /jquery(\.min)?\.js/i.test(c.html)],
  ['Google Analytics', (c) => /googletagmanager\.com|google-analytics\.com|gtag\(/i.test(c.html)],
  ['Meta Pixel', (c) => /connect\.facebook\.net|fbq\(/i.test(c.html)],
  ['Font Awesome', (c) => /font-?awesome|fa-solid|fa-brands/i.test(c.html)],
  ['Google Fonts', (c) => /fonts\.googleapis\.com/i.test(c.html)],
  ['Cloudflare', (c) => /cloudflare/i.test(c.headers.server || '') || 'cf-ray' in c.headers],
];

export function detectTechnology(ctx) {
  const found = SIGNATURES.filter(([, test]) => {
    try { return test(ctx); } catch { return false; }
  }).map(([name]) => name);
  const generator = ctx.$('meta[name="generator" i]').attr('content');
  if (generator && !found.some((f) => generator.toLowerCase().includes(f.toLowerCase()))) found.unshift(generator.split(/[;,]/)[0].trim());
  return found;
}
