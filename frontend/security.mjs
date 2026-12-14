import { createHash } from 'node:crypto';

export const gtmId = 'GTM-5LRX5W5V';

// Google's current Tag Manager container snippet (nonce/hash-capable form).
// Installed once per page, immediately after <head>. Changing the inline script
// changes its CSP hash automatically.
const inlineScript = `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
`;
export const googleTag = `<script async src="https://www.googletagmanager.com/gtm.js?id=${gtmId}"></script>\n<script>${inlineScript}</script>`;
const inlineHash = `'sha256-${createHash('sha256').update(inlineScript).digest('base64')}'`;

const gtm = 'https://www.googletagmanager.com';
// Inline <style> blocks injected by GTM Preview mode (bootstrap and badge), as reported by the
// browser console. Debug builds only; Google may change them, so re-copy from the console if needed.
const previewStyleHashes = [
  "'sha256-xWGOGGMGQQ+IV0Om4xzgbDHXUh/+L1c375p0Pb6vF9A='",
  "'sha256-9HGruJg4WccHXas5I1NmLn7tI1TDh6N26o6+/dy8sm4='",
  "'sha256-thkzZLnJ7dNR7I/P1TI56IbQN8LsYaIdsuyvzvHmAWE='",
];
const ga = ['https://www.google-analytics.com', 'https://region1.google-analytics.com'];

/**
 * Build mode comes from build-time values only (no runtime or dashboard variables):
 *  - Cloudflare Workers Builds sets WORKERS_CI_BRANCH for every build automatically.
 *  - "main" is production: strict CSP + COOP, indexable. Nothing can enable debug there.
 *  - Any other branch is a preview: noindex headers + meta, no sitemap in robots.txt.
 *  - The branch named "gtm-debug" (or a local `npm run build:debug`, which passes --debug) also gets GTM
 *    Preview-mode origins and drops COOP, because COOP: same-origin severs window.opener
 *    and Tag Assistant cannot connect.
 */
export const debugBranch = 'gtm-debug';

export function buildMode(env = process.env) {
  const branch = env.WORKERS_CI_BRANCH || env.CF_PAGES_BRANCH || '';
  const production = branch === 'main';
  const localDebug = process.argv.includes('--debug');
  const debug = !production && (branch === debugBranch || localDebug);
  const preview = debug || (branch !== '' && !production);
  return { branch, debug, preview, cloudflareInsights: env.CLOUDFLARE_INSIGHTS === '1' };
}

export function headerPolicy({ debug = false, preview = false, cloudflareInsights = false } = {}) {
  const csp = {
    'default-src': ["'self'"],
    'script-src': ["'self'", inlineHash, gtm],
    'style-src': ["'self'"],
    'img-src': ["'self'", gtm, ...ga],
    'connect-src': ["'self'", gtm, ...ga, 'https://analytics.google.com', 'https://www.google.com'],
    'base-uri': ["'none'"],
    'frame-ancestors': ["'none'"],
    'form-action': ["'self'"],
  };
  const add = (directive, ...sources) => { csp[directive] = [...(csp[directive] || []), ...sources]; };
  if (debug) {
    add('script-src', 'https://tagmanager.google.com');
    add('style-src', gtm, 'https://tagmanager.google.com', 'https://fonts.googleapis.com', ...previewStyleHashes);
    add('img-src', 'https://ssl.gstatic.com', 'https://www.gstatic.com');
    add('font-src', 'https://fonts.gstatic.com', 'data:');
    add('frame-src', gtm);
  }
  if (cloudflareInsights) {
    add('script-src', 'https://static.cloudflareinsights.com');
    add('connect-src', 'https://cloudflareinsights.com');
  }
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': Object.entries(csp).map(([k, v]) => `${k} ${v.join(' ')}`).join('; '),
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Strict-Transport-Security': 'max-age=31536000',
  };
  if (!debug) headers['Cross-Origin-Opener-Policy'] = 'same-origin';
  if (preview) headers['X-Robots-Tag'] = 'noindex, nofollow';
  return headers;
}

export function policyFromEnv(env = process.env) {
  return headerPolicy(buildMode(env));
}

export function headersFile(policy) {
  return `/*\n${Object.entries(policy).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n\n/assets/*\n  Cache-Control: public, max-age=3600\n`;
}
