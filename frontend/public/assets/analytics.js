/* Qarehub analytics: pushes declarative click/view events to the GTM dataLayer.
   Events come from data-* attributes emitted by the build. No PII, no query strings,
   no network calls of its own, and it never blocks or delays navigation. */
(function () {
  'use strict';
  var dl = window.dataLayer = window.dataLayer || [];
  var DEDUPE_MS = 1000;
  var recent = new WeakMap();

  function attr(el, name) { return el && el.getAttribute(name) || undefined; }

  // Origin + path only: query strings and fragments can carry tokens or identifiers.
  function cleanUrl(href) {
    try {
      var u = new URL(href, location.href);
      return /^https?:$/.test(u.protocol) ? u.origin + u.pathname : undefined;
    } catch (e) { return undefined; }
  }

  function send(name, el, extra) {
    var holder = el.closest('[data-location]');
    var payload = {
      event: name,
      page_type: document.body.getAttribute('data-page-type') || 'other',
      button_location: attr(holder, 'data-location') || 'page_content',
      app_id: attr(el, 'data-app-id'),
      app_name: attr(el, 'data-app-name'),
      platform: attr(el, 'data-platform'),
      contact_method: attr(el, 'data-contact-method')
    };
    for (var key in extra) payload[key] = extra[key];
    for (var k in payload) if (payload[k] === undefined) delete payload[k];
    dl.push(payload);
  }

  function onClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return;
    var link = e.target.closest && e.target.closest('a[data-track]');
    if (!link) return;
    var now = Date.now(), last = recent.get(link);
    if (last && now - last < DEDUPE_MS) return;
    recent.set(link, now);
    var name = link.getAttribute('data-track');
    // Contact links (mailto:/tel:) never report the address or number.
    send(name, link, name === 'contact_click' ? {} : { destination_url: cleanUrl(link.href) });
  }

  document.addEventListener('click', onClick);
  document.addEventListener('auxclick', onClick);

  var view = document.querySelector('[data-product-view]');
  if (view) send('product_view', view, { button_location: undefined });
})();
