/* Qarehub cookie consent: shows the banner, stores the choice and passes it to Google
   Consent Mode and Microsoft Clarity. The default (denied unless this browser has a stored
   acceptance) is set before GTM loads by the inline snippet in security.mjs, which reads
   the same storage key. */
(function () {
  'use strict';
  var KEY = 'qh_consent';
  var MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
  var dl = window.dataLayer = window.dataLayer || [];
  function gtag() { dl.push(arguments); }

  // Same queue that Clarity's GTM template uses, so calls made before it loads are kept.
  window.clarity = window.clarity || function () {
    (window.clarity.q = window.clarity.q || []).push(arguments);
  };

  function stored() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      var age = Date.now() - saved.at;
      if (age >= 0 && age < MAX_AGE_MS) return saved.analytics;
    } catch (e) { /* nothing stored, unreadable, or storage blocked */ }
  }

  function tellClarity(value) {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: value });
  }

  // Expires the Google Analytics and Clarity first-party cookies on every domain they can be set on.
  function deleteCookies() {
    var labels = location.hostname.split('.');
    var domains = [''];
    for (var i = 0; i < labels.length - 1; i++) domains.push('; Domain=.' + labels.slice(i).join('.'));
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (!/^(_ga(_.*)?|_clck|_clsk)$/.test(name)) return;
      domains.forEach(function (domain) { document.cookie = name + '=; Max-Age=0; Path=/' + domain; });
    });
  }

  function apply(value) {
    gtag('consent', 'update', { analytics_storage: value });
    tellClarity(value);
  }

  var choice = stored();
  var banner = document.querySelector('[data-consent-banner]');
  var opener = document.querySelector('[data-consent-open]');

  function choose(value) {
    var withdrawn = choice === 'granted' && value === 'denied';
    choice = value;
    try {
      localStorage.setItem(KEY, JSON.stringify({ analytics: value, at: Date.now() }));
    } catch (e) { /* the choice then lasts for this page only */ }
    apply(value);
    if (value === 'denied') deleteCookies();
    banner.hidden = true;
    // Scripts that already started stay in memory, so start the page again without them.
    if (withdrawn) location.reload();
  }

  if (choice === 'granted') tellClarity('granted');
  if (choice === 'denied') deleteCookies();

  banner.addEventListener('click', function (e) {
    var button = e.target.closest('[data-consent]');
    if (button) choose(button.getAttribute('data-consent'));
  });
  opener.addEventListener('click', function () {
    banner.hidden = false;
    banner.focus();
  });
  // A withdrawal made in another tab applies to this one too.
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY || choice !== 'granted' || stored() === 'granted') return;
    choice = 'denied';
    apply('denied');
    deleteCookies();
    location.reload();
  });

  opener.hidden = false;
  banner.hidden = choice === 'granted' || choice === 'denied';
})();
