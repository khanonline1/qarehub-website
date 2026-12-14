// Runs assets/analytics.js against a minimal DOM and models GTM's Data Layer Variable
// (Version 2) merge: a pushed key, even with value undefined, replaces the stored value.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import vm from 'node:vm';

const source = await readFile(new URL('./public/assets/analytics.js', import.meta.url), 'utf8');
const PARAMS = ['app_name', 'app_id', 'platform', 'button_location', 'page_type', 'contact_method', 'destination_url'];

function element(attrs, location) {
  const el = {
    href: attrs.href,
    getAttribute: name => attrs[name] ?? null,
    closest: selector => selector === 'a[data-track]' ? el
      : location ? { getAttribute: () => location } : null,
  };
  return el;
}

function load({ pageType = 'home', productView = null } = {}) {
  let now = 10_000;
  const listeners = {};
  const window = { dataLayer: [] };
  vm.runInNewContext(source, {
    window, URL, WeakMap,
    Date: { now: () => now },
    location: { href: 'https://qarehub.in/' },
    document: {
      body: { getAttribute: () => pageType },
      querySelector: () => productView,
      addEventListener: (type, listener) => { listeners[type] = listener; },
    },
  });
  const model = {};
  let seen = 0;
  // What GTM's tags would read for each new event.
  const read = () => window.dataLayer.slice(seen).map(message => {
    seen++;
    Object.assign(model, message);
    return Object.fromEntries(['event', ...PARAMS].filter(key => model[key] !== undefined).map(key => [key, model[key]]));
  });
  const click = (el, { type = 'click', button = 0, wait = 2000 } = {}) => {
    now += wait;
    listeners[type]({ type, button, target: el });
    return read();
  };
  return { window, read, click };
}

const product = (id, name, location = 'app_card') => element({
  'data-track': 'product_select', 'data-app-id': id, 'data-app-name': name,
  href: `https://qarehub.in/apps/${id}/?utm=x#top`,
}, location);
const support = () => element({ 'data-track': 'support_click', href: 'https://qarehub.in/support/' }, 'header');
const contact = () => element({
  'data-track': 'contact_click', 'data-contact-method': 'email', href: 'mailto:support@qarehub.in',
}, 'support_contact');
const website = () => element({
  'data-track': 'quickqare_website_click', 'data-platform': 'web', href: 'https://quickqare.in/?ref=a@b.com',
}, 'support_contact');

test('every push sets all seven parameters and never uses null', () => {
  const { window, click } = load();
  for (const el of [product('indopdf', 'IndoPDF'), support(), contact(), website()]) click(el);
  assert.equal(window.dataLayer.length, 4);
  for (const message of window.dataLayer) {
    assert.deepEqual(Object.keys(message).sort(), ['event', ...PARAMS].sort());
    assert.ok(!Object.values(message).includes(null));
  }
});

test('a general contact or support click after a product inherits nothing', () => {
  const { click } = load();
  click(product('quickqare', 'QuickQare'));
  assert.deepEqual(click(contact()), [{
    event: 'contact_click', button_location: 'support_contact', page_type: 'home', contact_method: 'email',
  }]);
  click(product('quickqare', 'QuickQare'));
  assert.deepEqual(click(support()), [{
    event: 'support_click', button_location: 'header', page_type: 'home',
    destination_url: 'https://qarehub.in/support/',
  }]);
});

test('switching apps replaces both identifiers, and platform does not carry over', () => {
  const { click } = load();
  click(website());
  const [first] = click(product('quickqare', 'QuickQare'));
  assert.equal(first.platform, undefined);
  assert.equal(first.contact_method, undefined);
  const [second] = click(product('indocut', 'IndoCut'));
  assert.equal(second.app_id, 'indocut');
  assert.equal(second.app_name, 'IndoCut');
  const [third] = click(website());
  assert.equal(third.app_id, undefined);
  assert.equal(third.app_name, undefined);
  assert.equal(third.platform, 'web');
});

test('product_view does not leave values behind and has no button_location', () => {
  const view = element({ 'data-app-id': 'indopdf', 'data-app-name': 'IndoPDF' }, 'product_hero');
  const { read, click } = load({ pageType: 'product', productView: view });
  assert.deepEqual(read(), [{ event: 'product_view', app_id: 'indopdf', app_name: 'IndoPDF', page_type: 'product' }]);
  assert.equal(click(support())[0].app_id, undefined);
});

test('URLs lose query and fragment; contact links report no address', () => {
  const { window, click } = load();
  click(product('indopdf', 'IndoPDF'));
  click(contact());
  click(website());
  assert.equal(window.dataLayer[0].destination_url, 'https://qarehub.in/apps/indopdf/');
  assert.equal(window.dataLayer[1].destination_url, undefined);
  assert.equal(window.dataLayer[2].destination_url, 'https://quickqare.in/');
  assert.ok(!JSON.stringify(window.dataLayer).includes('@'));
});

test('double clicks are dropped, later repeats and middle clicks are counted', () => {
  const { click } = load();
  const link = support();
  assert.equal(click(link).length, 1);
  assert.equal(click(link, { wait: 200 }).length, 0);
  assert.equal(click(link, { wait: 1500 }).length, 1);
  assert.equal(click(link, { type: 'auxclick', button: 1 }).length, 1);
  assert.equal(click(link, { type: 'auxclick', button: 2 }).length, 0);
});
