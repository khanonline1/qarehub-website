import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { products, site } from './products.mjs';
import { googleTag, headersFile, policyFromEnv } from './security.mjs';

const dist = new URL('../dist/', import.meta.url);
const publicDir = new URL('./public/', import.meta.url);
const stylesheetVersion = createHash('sha256')
  .update(await readFile(new URL('assets/site.css', publicDir)))
  .digest('hex').slice(0, 12);
const scriptVersion = createHash('sha256')
  .update(await readFile(new URL('assets/analytics.js', publicDir)))
  .digest('hex').slice(0, 12);
const consentVersion = createHash('sha256')
  .update(await readFile(new URL('assets/consent.js', publicDir)))
  .digest('hex').slice(0, 12);
const featured = products.filter(product => product.featured);
const upcoming = products.filter(product => !product.featured && !product.partnerApp);
const partnerApp = products.find(product => product.partnerApp);
const routes = [];
const safe = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
// Declarative analytics attributes read by assets/analytics.js (no inline script).
const track = (event, product, extra = '') => ` data-track="${event}"${product ? ` data-app-id="${product.slug}" data-app-name="${safe(product.name)}"` : ''}${extra}`;
const pageType = path => path === '/' ? 'home' : path === '/404.html' ? 'not_found'
  : /^\/apps\/[^/]+\/$/.test(path) ? 'product' : /^\/apps\//.test(path) ? 'legal'
  : path.slice(1, -1) || 'other';
const appPath = product => '/apps/' + product.slug + '/';
// Homepage structured data. A JSON-LD block is data, not script, so it needs no CSP hash.
const structuredData = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [{
    '@type': 'Organization', '@id': `${site.origin}/#organization`,
    name: site.name, legalName: site.legalName,
    alternateName: ['Qarehub Technologies', 'Qarehub India'],
    url: `${site.origin}/`, logo: `${site.origin}/assets/logo.png`, email: site.email,
    brand: { '@type': 'Brand', name: 'QuickQare', url: 'https://quickqare.in/' },
  }, {
    '@type': 'WebSite', '@id': `${site.origin}/#website`,
    name: site.name, alternateName: 'Qarehub Technologies', url: `${site.origin}/`,
    publisher: { '@id': `${site.origin}/#organization` },
  }],
}).replace(/</g, '\\u003c');
const logo = '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Qarehub</span>';
const heroImage = '/assets/product-family.webp';
const glyphs = {
  quickqare: '<path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9 15h6m-3-3v6"/>',
  'quickqare-partner': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 13h18m-10 0v2h2v-2"/>',
  indopdf: '<path d="M8 3h6l4 4v14H6V3h2z"/><path d="M14 3v5h4M9 12h6m-6 4h6"/>',
  indocut: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 9 5 3-5 3z"/>',
  indosheet: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M4 14h16M10 9v11M15 9v11"/>',
  'carrom-royale': '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M7 7h.01m10 0h.01M7 17h.01m10 0h.01"/>',
};

function icon(product) {
  return `<span class="app-icon ${product.theme}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${glyphs[product.slug]}</svg></span>`;
}

function breadcrumbs(items) {
  return `<nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li>${items.map(([label, url]) => `<li>${url ? `<a href="${url}">${safe(label)}</a>` : `<span aria-current="page">${safe(label)}</span>`}</li>`).join('')}</ol></nav>`;
}

function layout(title, description, path, main, { index = true } = {}) {
  return `<!doctype html>
<html lang="en"><head>
${googleTag}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f7f8f3">
<title>${safe(title)}</title>
<meta name="description" content="${safe(description)}">
${index ? `<link rel="canonical" href="${site.origin + path}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Qarehub">
<meta property="og:title" content="${safe(title)}">
<meta property="og:description" content="${safe(description)}">
<meta property="og:url" content="${site.origin + path}">
<meta property="og:image" content="${site.origin + heroImage}">
<meta property="og:image:alt" content="Illustrated previews of three Qarehub apps">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/site.css?v=${stylesheetVersion}">
${path === '/' ? `<script type="application/ld+json">${structuredData}</script>\n` : ''}<script src="/assets/consent.js?v=${consentVersion}" defer></script>
<script src="/assets/analytics.js?v=${scriptVersion}" defer></script>
</head><body data-page-type="${pageType(path)}">
<a class="skip" href="#main">Skip to content</a>
<header class="top" data-location="header"><div class="shell bar">
  <a class="brand" href="/" aria-label="Qarehub home">${logo}</a>
  <nav class="main-nav" aria-label="Main navigation"><a href="/#apps"${path.startsWith('/apps/') ? ' aria-current="true"' : ''}>Our apps</a><a href="/company/"${path === '/company/' ? ' aria-current="page"' : ''}>Company</a><a href="/privacy/"${path === '/privacy/' ? ' aria-current="page"' : ''}>Privacy</a></nav>
  <a class="button quiet header-action"${track('support_click')} href="/support/"${path === '/support/' ? ' aria-current="page"' : ''}>Support</a>
</div></header>
<main id="main">${main}</main>
<footer class="footer" data-location="footer"><div class="shell">
  <div class="footer-top">
    <div class="footer-brand"><a class="brand" href="/" aria-label="Qarehub home">${logo}</a><p>${site.legalName}</p></div>
    <nav class="footer-links" aria-label="Products"><p>Products</p>${featured.map(product => `<a href="${appPath(product)}">${safe(product.name)}</a>`).join('')}<a href="${appPath(partnerApp)}">QuickQare Partner</a></nav>
    <nav class="footer-links" aria-label="Company resources"><p>Qarehub</p><a href="/company/">About</a><a href="/support/"${track('support_click')}>Support</a><a href="/privacy/">Privacy centre</a></nav>
  </div>
  <div class="footer-bottom"><span>&copy; ${new Date().getUTCFullYear()} ${site.legalName}</span><button type="button" class="link-button" data-consent-open hidden>Cookie settings</button><span>India</span></div>
</div></footer>
<section class="consent" data-consent-banner aria-labelledby="consent-title" tabindex="-1" hidden><div class="shell consent-inner">
  <div><h2 id="consent-title">Cookies on Qarehub</h2>
    <p>We'd like to use Google Analytics and Microsoft Clarity to understand how visitors use this site. Clarity records interactions such as clicks and scrolling. Analytics cookies stay off unless you accept. <a href="/privacy/">Privacy centre</a></p></div>
  <div class="consent-actions"><button type="button" class="button primary" data-consent="granted">Accept</button><button type="button" class="button primary" data-consent="denied">Decline</button></div>
</div></section></body></html>`;
}

function card(product) {
  return `<article class="app-card ${product.theme}" data-location="app_card">
  <div class="card-top">${icon(product)}<span class="category">${safe(product.category)}</span></div>
  <div class="card-body"><h3>${safe(product.name)}</h3><p>${safe(product.description)}</p></div>
  <a class="text-link"${track('product_select', product)} href="${appPath(product)}">Explore ${safe(product.name)}</a>
</article>`;
}

function appRow(product, url = appPath(product), label = product.category, event = 'product_select') {
  return `<a class="app-row"${track(event, product)} href="${url}">${icon(product)}<span><strong>${safe(product.name)}</strong><small>${safe(label)}</small></span></a>`;
}

function companyProduct(product, description) {
  return `<article class="company-product" data-location="company_portfolio">${icon(product)}<div>
    <h4>${safe(product.name)}</h4><p>${safe(description)}</p>
    <a class="text-link"${track('product_select', product)} href="${appPath(product)}">Explore ${safe(product.name)}</a>
  </div></article>`;
}

const companyPortfolio = [
  ['Home services', [
    ['quickqare', 'QuickQare helps households in supported areas of Kolkata book home services. Customers can check availability by PIN code, choose a service and appointment slot, and track their booking in the app. The catalogue includes AC servicing, repairs and installation, at-home beauty and salon appointments, and mehendi for occasions including weddings.'],
    ['quickqare-partner', 'QuickQare Partner is the companion app for the professionals who fulfil those bookings. They can manage their availability, receive job requests, update the status of a visit, and review their earnings and payout information.'],
  ]],
  ['Mobile tools', [
    ['indopdf', 'IndoPDF turns paper documents into PDFs using a phone camera. It is built for tasks such as digitising receipts, forms and handwritten notes. Users can review the captured pages, adjust the crop, and save a PDF for filing or sharing.'],
    ['indocut', 'IndoCut is a mobile video editor for people who record and edit on their phones. It focuses on taking everyday footage from source clips to a finished video that users can export and share.'],
  ]],
  ['In development', [
    ['indosheet', 'IndoSheet is a mobile spreadsheet app in development for organising information in tables. It is intended for everyday work such as maintaining lists, keeping simple records, and tracking tasks.'],
    ['carrom-royale', 'Carrom Royale brings traditional carrom to mobile. The game is being developed around the familiar board, striker and pockets, with modes including classic carrom, Pocket Race and Freestyle.'],
  ]],
];

const home = `
<section class="hero"><div class="shell hero-grid">
  <div class="hero-copy">
    <h1><span class="eyebrow hero-brand">Qarehub Technologies</span> Technology for <span class="hero-accent">everyday life.</span></h1>
    <p class="hero-intro">Book home services in Kolkata, scan documents, or edit videos from your phone.</p>
    <p class="hero-company">${site.legalName} is an Indian technology company based in Kolkata, West Bengal.</p>
    <div class="actions"><a href="/#apps" class="button primary">Explore our apps</a><a href="/company/" class="button quiet">About Qarehub</a></div>
  </div>
  <figure class="hero-art"><img src="${heroImage}" width="1536" height="1024" alt="Illustrated previews of the QuickQare, IndoPDF and IndoCut apps" fetchpriority="high"></figure>
</div></section>
<section id="apps" class="section portfolio"><div class="shell">
  <div class="section-heading"><h2>Our apps</h2></div>
  <div class="card-grid">${featured.map(card).join('')}</div>
  <div class="portfolio-more">
    <div class="more-panel" data-location="app_list"><h3>For service professionals</h3>${appRow(partnerApp)}</div>
    <div class="more-panel" data-location="app_list"><h3>In development</h3><div class="upcoming-list">${upcoming.map(product => appRow(product)).join('')}</div></div>
  </div>
</div></section>
<section class="support-band" data-location="support_band"><div class="shell band-inner">
  <div><h2>Need help with an app?</h2><p>Find product support, booking help, and privacy information.</p></div>
  <div class="actions"><a class="button light"${track('support_click')} href="/support/">Visit support</a><a class="button inverse" href="/privacy/">Privacy centre</a></div>
</div></section>`;

function intro(label, title, description, crumbs) {
  return `<section class="inner-hero"><div class="shell">${breadcrumbs(crumbs)}
    ${label ? `<p class="eyebrow">${safe(label)}</p>` : ''}<h1>${safe(title)}</h1><p class="page-intro">${safe(description)}</p>
  </div></section>`;
}

function content(markup) {
  return `<section class="section"><div class="shell readable">${markup}</div></section>`;
}

function productActions(product) {
  const links = [
    [product.url, `Visit ${product.name}`, track('quickqare_website_click', product, ' data-platform="web"')],
    [product.googlePlay, 'Google Play', track('play_store_click', product, ' data-platform="android"')],
    [product.appStore, 'App Store', ''],
  ].filter(([url]) => url);
  if (!links.length) return `<p class="release-note">${product.featured || product.partnerApp ? 'App store links will be available at launch.' : 'In development'}</p>`;
  return `<div class="actions">${links.map(([url, label, attrs], index) => `<a class="button ${index === 0 ? 'primary' : 'quiet'}"${attrs} href="${safe(url)}">${safe(label)}</a>`).join('')}</div>`;
}

function productPage(product) {
  const path = appPath(product);
  return `<section class="inner-hero product-hero ${product.theme}" data-location="product_hero" data-product-view data-app-id="${product.slug}" data-app-name="${safe(product.name)}"><div class="shell">
    ${breadcrumbs([['Our apps', '/#apps'], [product.name]])}
    <div class="product-lockup">
      ${icon(product)}
      <div><p class="eyebrow">${safe(product.category)}</p><h1>${safe(product.name)}</h1></div>
    </div>
    <p class="page-intro">${safe(product.description)}</p>
    ${productActions(product)}
  </div></section>
  ${product.features.length ? `<section class="section"><div class="shell"><h2>What you can do</h2>
    <dl class="feature-list">${product.features.map(([label, detail]) => `<div><dt>${safe(label)}</dt><dd>${safe(detail)}</dd></div>`).join('')}</dl>
  </div></section>` : ''}
  <section class="section product-support" id="support" data-location="product_support"><div class="shell split-section">
    <div><h2>App support</h2><p>${safe(product.support)}</p></div>
    <div class="link-list"><a href="/support/#contact"${track('support_click', product)}>Support and contact</a><a href="${path}privacy/">Privacy information</a>${product.slug === 'indopdf' ? `<a href="${path}terms/">Terms and conditions</a>` : ''}${product.slug === 'quickqare' ? `<a href="${appPath(partnerApp)}">QuickQare Partner app</a>` : ''}</div>
  </div></section>`;
}


// Minimal markdown renderer for the legal documents in frontend/legal (headings, paragraphs, bullets, tables, bold, links).
function inline(text) {
  return safe(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
}
async function legalDoc(name) {
  const lines = (await readFile(new URL(`./legal/${name}.md`, import.meta.url), 'utf8')).split(/\r?\n/);
  const out = []; let title = ''; let para = []; let list = []; let table = [];
  const flush = () => {
    if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
    if (list.length) out.push(`<ul>${list.map(item => `<li>${inline(item)}</li>`).join('')}</ul>`);
    if (table.length) {
      const rows = table.filter(row => !/^\|[-| :]+\|$/.test(row)).map(row => row.replace(/^\||\|$/g, '').split('|').map(cell => cell.trim()));
      out.push(`<div class="table-wrap"><table><thead><tr>${rows[0].map(cell => `<th>${inline(cell)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(row => `<tr>${row.map(cell => `<td>${inline(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    }
    para = []; list = []; table = [];
  };
  for (const line of lines) {
    if (/^# /.test(line)) { flush(); title = line.slice(2).trim(); }
    else if (/^## /.test(line)) { flush(); out.push(`<h2>${inline(line.slice(3))}</h2>`); }
    else if (/^- /.test(line)) { if (para.length || table.length) flush(); list.push(line.slice(2)); }
    else if (/^\|/.test(line)) { if (para.length || list.length) flush(); table.push(line.trim()); }
    else if (!line.trim()) flush();
    else { if (list.length || table.length) flush(); para.push(line.trim()); }
  }
  flush();
  // The document's own "Last updated" line dates it in the sitemap.
  const stated = lines.join('\n').match(/^\*\*Last updated:\*\* (\d{1,2} \w+ \d{4})/m);
  const updated = stated && new Date(`${stated[1]} UTC`).toISOString().slice(0, 10);
  return { title, updated, html: out.join('\n    ') };
}

async function page(path, title, description, body, options) {
  const file = new URL(path === '/404.html' ? '404.html' : path.slice(1) + 'index.html', dist);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, layout(title, description, path, body, options));
  if (options?.index !== false) routes.push({ path, lastmod: options?.lastmod });
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(publicDir, dist, { recursive: true });
await writeFile(new URL('_headers', dist), headersFile(policyFromEnv()));

await page('/', 'Qarehub Technologies | QuickQare, IndoPDF & IndoCut',
  'Qarehub Technologies, an Indian company building QuickQare home services in Kolkata, IndoPDF document scanning and IndoCut video editing.', home,
  { lastmod: '2026-12-15' });

await page('/company/', 'Company | Qarehub',
  'Meet Qarehub Technologies Private Limited and explore its home services platform, mobile tools and products in development.',
  intro('Company', 'About Qarehub', 'Qarehub Technologies Private Limited is an Indian technology company. We build a home services platform for customers and service professionals, alongside mobile software for working with documents, video and data.', [['Company']]) +
  `<section class="section" id="what-we-build"><div class="shell split-section company-page">
    <div><h2>What we build</h2>
      ${companyPortfolio.map(([label, entries]) => `<section class="company-group"><h3>${safe(label)}</h3>
        ${entries.map(([slug, description]) => companyProduct(products.find(product => product.slug === slug), description)).join('')}
      </section>`).join('')}
    </div>
    <aside class="company-details"><h2>Company information</h2><dl><div><dt>Registered name</dt><dd>${safe(site.legalName)}</dd></div><div><dt>Country</dt><dd>India</dd></div></dl><a href="/#apps" class="text-link">Explore our apps</a></aside>
  </div></section>`);

await page('/support/', 'Support & contact | Qarehub',
  'Find app support and ways to contact Qarehub.',
  intro('', 'Support and contact', 'Choose an app for help or visit QuickQare for booking enquiries.', [['Support']]) +
  `<section class="section"><div class="shell split-section">
    <div><h2>Help by app</h2><div class="support-grid">${products.map(product => appRow(product, appPath(product) + '#support', product.category, 'support_click')).join('')}</div></div>
    <div class="company-details" id="contact" data-location="support_contact"><h2>Contact</h2><p>For QuickQare bookings, service coverage and partner enquiries, visit QuickQare.</p>
    <a class="button primary"${track('quickqare_website_click', null, ' data-platform="web"')} href="https://quickqare.in">Visit QuickQare</a>
    ${site.email ? `<p>For other enquiries, email <a${track('contact_click', null, ' data-contact-method="email"')} href="mailto:${safe(site.email)}">${safe(site.email)}</a>.</p>` : ''}</div>
  </div></section>`);

await page('/privacy/', 'Privacy centre | Qarehub',
  'Find privacy information for the Qarehub website and apps.',
  intro('', 'Privacy centre', 'Find privacy information for the Qarehub website and individual apps.', [['Privacy centre']]) +
  `<section class="section"><div class="shell split-section">
    <div><h2>App privacy</h2><div class="link-list">${products.map(product => `<a href="${appPath(product)}privacy/">${safe(product.name)} privacy</a>`).join('')}</div></div>
    <div class="company-details"><h2>Website privacy</h2><p>This website has no sign-in or forms. We use Google Tag Manager with Google Analytics, and Microsoft Clarity, to understand how visitors use the site.</p><p>Analytics cookies are off unless you choose Accept. If you accept, these services may set cookies and receive your IP address, device and browser details, and the pages you view and how you interact with them.</p><p>If you decline or make no choice, Microsoft Clarity is not loaded and Google Analytics sets no cookies. Google Tag Manager still loads, and Google still receives limited information about page views and basic interactions such as scrolling, without cookies, including your IP address, browser details and the page address.</p><p>We remember your choice in your browser for 12 months. You can change it at any time with “Cookie settings” at the bottom of any page. Declining after accepting removes the Google Analytics and Clarity cookies from this site.</p><p>We do not collect names or contact details through the website, and we ask Clarity to mask text and page content. See the <a href="https://policies.google.com/privacy">Google</a> and <a href="https://privacy.microsoft.com/privacystatement">Microsoft</a> privacy statements. The hosting provider may also process technical request information to operate the website.</p></div>
  </div></section>`, { lastmod: '2026-12-15' });

for (const product of products) {
  const path = appPath(product);
  await page(path, `${product.name} | Qarehub`, product.description, productPage(product));
  const legal = product.slug === 'indopdf' ? await legalDoc('indopdf-privacy') : null;
  if (legal) {
    await page(path + 'privacy/', `${legal.title} | Qarehub`, 'How the IndoPDF app handles your information.',
      intro('', legal.title, 'Privacy policy for the IndoPDF app by Qarehub Technologies Private Limited.', [['Privacy centre', '/privacy/'], [product.name, path], ['Privacy policy']]) +
      content(`<div class="legal">${legal.html}</div>`),
      { lastmod: legal.updated });
    const terms = await legalDoc('indopdf-terms');
    await page(path + 'terms/', `${terms.title} | Qarehub`, 'The terms for using the IndoPDF app.',
      intro('', terms.title, 'Terms for using the IndoPDF app by Qarehub Technologies Private Limited.', [[product.name, path], ['Terms and conditions']]) +
      content(`<div class="legal">${terms.html}</div>`),
      { lastmod: terms.updated });
    continue;
  }
  await page(path + 'privacy/', `${product.name} privacy information | Qarehub`,
    `App privacy information for ${product.name}.`,
    intro('', `${product.name} privacy`, `Privacy information for the ${product.name} app.`, [['Privacy centre', '/privacy/'], [product.name]]) +
    content(product.privacyUrl ? `<a class="button primary" href="${safe(product.privacyUrl)}">Read the privacy policy</a>`
      : product.url ? `<p>For privacy information about QuickQare services, visit the QuickQare website.</p><a class="button primary"${track('quickqare_website_click', null, ' data-platform="web"')} href="${safe(product.url)}">Visit QuickQare</a>`
      : `<p>The privacy policy for ${safe(product.name)} will be published before its app store release.</p><a class="text-link" href="/privacy/">Back to privacy centre</a>`),
    { index: false });
}

await page('/404.html', 'Page not found | Qarehub', 'The requested Qarehub page could not be found.',
  intro('', 'Page not found', 'The page you requested could not be found.', [['Page not found']]) +
  content('<a class="button primary" href="/">Back to home</a>'), { index: false });

await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes.map(({ path, lastmod }) => `  <url><loc>${site.origin + path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${site.origin}/sitemap.xml\n`);
console.log(`Built ${routes.length} indexable Qarehub pages.`);
