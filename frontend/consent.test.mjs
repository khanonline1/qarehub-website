// Runs the inline Consent Mode default and assets/consent.js against a minimal browser.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';
import { googleTag, headerPolicy, inlineScript } from './security.mjs';

const source = await readFile(new URL('./public/assets/consent.js', import.meta.url), 'utf8');
const DAY = 24 * 60 * 60 * 1000;
const saved = (analytics, ageDays = 0) => JSON.stringify({ analytics, at: Date.now() - ageDays * DAY });

function load({ value = null, cookies = [], blocked = false } = {}) {
  const store = new Map(value === null ? [] : [['qh_consent', value]]);
  const written = [];
  const listeners = {};
  let reloads = 0;
  const element = name => ({
    hidden: true,
    focus() {},
    addEventListener: (type, listener) => { listeners[`${name}:${type}`] = listener; },
  });
  const banner = element('banner');
  const opener = element('opener');
  const window = { addEventListener: (type, listener) => { listeners[`window:${type}`] = listener; } };
  const context = vm.createContext({
    window,
    localStorage: {
      getItem: key => { if (blocked) throw new Error('blocked'); return store.get(key) ?? null; },
      setItem: (key, next) => { if (blocked) throw new Error('blocked'); store.set(key, next); },
    },
    location: { hostname: 'www.qarehub.in', reload: () => { reloads++; } },
    document: {
      get cookie() { return cookies.join('; '); },
      set cookie(next) { written.push(next); },
      querySelector: selector => selector === '[data-consent-banner]' ? banner : opener,
    },
  });
  // As in a browser, window.x and the global x are the same thing.
  Object.defineProperty(context, 'dataLayer', { get: () => window.dataLayer, set: next => { window.dataLayer = next; } });
  vm.runInContext(inlineScript, context);
  vm.runInContext(source, context);
  const gtagCalls = () => window.dataLayer.map(args => Array.from(args)).filter(([command]) => command === 'consent');
  return {
    banner, opener, store, written,
    reloads: () => reloads,
    consent: () => JSON.parse(JSON.stringify(gtagCalls())),
    clarity: () => JSON.parse(JSON.stringify((window.clarity.q || []).map(args => Array.from(args)))),
    click: choice => listeners['banner:click']({ target: { closest: () => ({ getAttribute: () => choice }) } }),
    open: () => listeners['opener:click'](),
    otherTab: next => { store.set('qh_consent', next); listeners['window:storage']({ key: 'qh_consent' }); },
  };
}

const defaults = analytics => ['consent', 'default', {
  ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: analytics,
}];
const update = analytics => ['consent', 'update', { analytics_storage: analytics }];
const clarityCall = analytics => ['consentv2', { ad_Storage: 'denied', analytics_Storage: analytics }];

test('the default is queued before GTM loads and the CSP allows the inline script', () => {
  assert.ok(googleTag.indexOf("'consent', 'default'") < googleTag.indexOf('googletagmanager.com/gtm.js'));
  const hash = createHash('sha256').update(inlineScript).digest('base64');
  assert.ok(headerPolicy()['Content-Security-Policy'].includes(`'sha256-${hash}'`));
});

test('a first visit is denied, shows the banner and says nothing to Clarity', () => {
  const page = load();
  assert.deepEqual(page.consent(), [defaults('denied')]);
  assert.deepEqual(page.clarity(), []);
  assert.equal(page.banner.hidden, false);
  assert.equal(page.opener.hidden, false);
});

test('accepting grants analytics only, and is remembered', () => {
  const page = load();
  page.click('granted');
  assert.deepEqual(page.consent(), [defaults('denied'), update('granted')]);
  assert.deepEqual(page.clarity(), [clarityCall('granted')]);
  assert.equal(page.banner.hidden, true);

  const next = load({ value: page.store.get('qh_consent') });
  assert.deepEqual(next.consent(), [defaults('granted')]);
  assert.deepEqual(next.clarity(), [clarityCall('granted')]);
  assert.equal(next.banner.hidden, true);
});

test('declining stays denied, is remembered and does not reload', () => {
  const page = load();
  page.click('denied');
  assert.deepEqual(page.consent(), [defaults('denied'), update('denied')]);
  assert.equal(page.reloads(), 0);

  const next = load({ value: page.store.get('qh_consent') });
  assert.deepEqual(next.consent(), [defaults('denied')]);
  assert.equal(next.banner.hidden, true);
});

test('withdrawing deletes only the analytics cookies on every domain, then reloads', () => {
  const page = load({ value: saved('granted'), cookies: ['_ga=1', '_ga_5MT61WVLVR=2', '_clck=3', '_clsk=4', 'other=5', '_gap=6'] });
  page.open();
  assert.equal(page.banner.hidden, false);
  page.click('denied');
  assert.deepEqual(page.clarity().at(-1), clarityCall('denied'));
  assert.equal(page.reloads(), 1);
  assert.deepEqual([...new Set(page.written.map(cookie => cookie.split('=')[0]))], ['_ga', '_ga_5MT61WVLVR', '_clck', '_clsk']);
  assert.deepEqual(page.written.filter(cookie => cookie.startsWith('_ga=')), [
    '_ga=; Max-Age=0; Path=/',
    '_ga=; Max-Age=0; Path=/; Domain=.www.qarehub.in',
    '_ga=; Max-Age=0; Path=/; Domain=.qarehub.in',
  ]);
});

test('a withdrawal in another tab stops analytics in this one', () => {
  const page = load({ value: saved('granted') });
  page.otherTab(saved('denied'));
  assert.deepEqual(page.consent().at(-1), update('denied'));
  assert.equal(page.reloads(), 1);
});

test('a choice older than 12 months, or unreadable, is asked again and not honoured', () => {
  for (const value of [saved('granted', 366), 'granted', '{}']) {
    const page = load({ value });
    assert.deepEqual(page.consent(), [defaults('denied')]);
    assert.equal(page.banner.hidden, false);
  }
});

test('blocked storage defaults to denied and the buttons still work', () => {
  const page = load({ blocked: true });
  assert.deepEqual(page.consent(), [defaults('denied')]);
  page.click('granted');
  assert.deepEqual(page.consent().at(-1), update('granted'));
  assert.equal(page.banner.hidden, true);
});
