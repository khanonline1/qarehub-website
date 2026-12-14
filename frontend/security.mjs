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
const ga = ['https://www.google-analytics.com', 'https://region1.google-analytics.com'];

/**
 * Production = Google's documented minimum for GTM + Google Analytics (no Ads).
 * debug = extra origins for GTM Preview mode / Tag Assistant. Enable only on
 *   preview deployments: GTM_DEBUG_HEADERS=1. It also drops the COOP header,
 *   because COOP: same-origin severs window.opener and Tag Assistant cannot connect.
 * cloudflareInsights = only if Cloudflare Web Analytics is intentionally enabled:
 *   CLOUDFLARE_INSIGHTS=1.
 */
export function headerPolicy({ debug = false, cloudflareInsights = false } = {}) {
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
    add('style-src', gtm, 'https://tagmanager.google.com', 'https://fonts.googleapis.com');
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
  return headers;
}

export function policyFromEnv(env = process.env) {
  return headerPolicy({ debug: env.GTM_DEBUG_HEADERS === '1', cloudflareInsights: env.CLOUDFLARE_INSIGHTS === '1' });
}

export function headersFile(policy) {
  return `/*\n${Object.entries(policy).map(([k, v]) => `  ${k}: ${v}`).join('\n')}\n\n/assets/*\n  Cache-Control: public, max-age=3600\n`;
}
