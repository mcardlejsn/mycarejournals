/* Optional, consent-gated website-only ChatGPT Ads measurement.
 * Set ENDPOINT to the deployed conversion Worker /event URL.
 * No OpenAI browser SDK or API key is used here.
 */
(function () {
  'use strict';
  const ENDPOINT = 'https://my-care-journals-conversions.mcardlejsn.workers.dev/event'; // Fill in after deploying the Worker.
  if (!ENDPOINT) return;

  const paths = new Set(['/', '/index.html', '/bn/', '/bn/index.html', '/get/', '/get/index.html']);
  if (!paths.has(location.pathname)) return;
  // Do not send measurement from visits referred by individual journal pages.
  if (document.referrer) {
    try {
      const referrer = new URL(document.referrer);
      if (referrer.origin === location.origin && !paths.has(referrer.pathname)) return;
    } catch (_) { return; }
  }

  const key = 'mcj_ads_measurement_consent_v1';
  const referenceKey = 'mcj_ads_click_reference_v1';
  const bangla = document.documentElement.lang.toLowerCase().startsWith('bn');
  const words = bangla ? {
    title: 'ঐচ্ছিক বিজ্ঞাপন পরিমাপ',
    description: 'আপনার অনুমতি পেলে, ChatGPT বিজ্ঞাপন থেকে অ্যাপ স্টোরের লিংকে ক্লিকের তথ্য OpenAI-কে পাঠানো হবে। এটি অ্যাপের ভেতরে কোনো ট্র্যাকিং যোগ করে না।',
    allow: 'অনুমতি দিন', deny: 'অনুমতি দেব না', privacy: 'গোপনীয়তা নীতি', settings: 'বিজ্ঞাপন পরিমাপের পছন্দ'
  } : {
    title: 'Optional advertising measurement',
    description: 'With your permission, OpenAI can measure app-store link clicks associated with ChatGPT ads. This does not add any tracking inside the app.',
    allow: 'Allow measurement', deny: 'Decline', privacy: 'Privacy policy', settings: 'Advertising measurement preferences'
  };

  let choice = null;

  const gpc = navigator.globalPrivacyControl === true;
  try { choice = localStorage.getItem(key); } catch (_) {}
  if (gpc) choice = 'denied';

  function saveReference() {
    if (choice !== 'allowed' || gpc) return;
    const reference = new URLSearchParams(location.search).get('oppref');
    if (reference && reference.length <= 1024) {
      try { sessionStorage.setItem(referenceKey, reference); } catch (_) {}
    }
  }

  function setChoice(value) {
    choice = gpc ? 'denied' : value;
    try { localStorage.setItem(key, choice); } catch (_) {}
    if (choice === 'allowed') saveReference();
    else { try { sessionStorage.removeItem(referenceKey); } catch (_) {} }
    panel.hidden = true;
    preferences.focus();
  }

  const panel = document.createElement('section');
  panel.className = 'mcj-measurement-panel';
  panel.setAttribute('aria-label', words.title);
  const heading = document.createElement('strong');
  heading.textContent = words.title;
  const description = document.createElement('p');
  description.textContent = words.description;
  const actions = document.createElement('div');
  function button(text, callback) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.addEventListener('click', callback);
    return element;
  }
  const allow = button(words.allow, function () { setChoice('allowed'); });
  const deny = button(words.deny, function () { setChoice('denied'); });
  const privacy = document.createElement('a');
  privacy.href = '/my-care-journals-privacy.html#website-measurement';
  privacy.textContent = words.privacy;
  actions.append(allow, deny, privacy);
  panel.append(heading, description, actions);
  panel.hidden = choice === 'allowed' || choice === 'denied';
  document.body.prepend(panel);

  const preferences = button(words.settings, function () {
    panel.hidden = false;
    (gpc ? deny : allow).focus();
    panel.scrollIntoView({ block: 'nearest' });
  });
  preferences.className = 'mcj-measurement-preferences';
  (document.querySelector('footer') || document.querySelector('main') || document.body).append(preferences);
  if (gpc) allow.hidden = true;
  if (choice === 'allowed') saveReference();
  else { try { sessionStorage.removeItem(referenceKey); } catch (_) {} }

  // Count only genuine store link clicks; no page view or automatic redirect event.
  function measure(event) {
    if (!event.isTrusted || choice !== 'allowed' || gpc) return;
    if (event.type === 'auxclick' && event.button !== 1) return;
    const target = event.target;
    const link = target && typeof target.closest === 'function' ? target.closest('a[href]') : null;
    if (!link) return;
    let url;
    try { url = new URL(link.href); } catch (_) { return; }
    const playStore = url.origin === 'https://play.google.com' &&
      url.pathname === '/store/apps/details' && url.searchParams.get('id') === 'com.mycarejournals.app';
    const appStore = url.origin === 'https://apps.apple.com' &&
      url.pathname.endsWith('/id6818978002');
    if (!playStore && !appStore) return;
    try {
      let reference = new URLSearchParams(location.search).get('oppref');
      if (!reference) { try { reference = sessionStorage.getItem(referenceKey); } catch (_) {} }
      const event = { id: crypto.randomUUID(), timestamp_ms: Date.now(), path: location.pathname };
      if (reference && reference.length <= 1024) event.oppref = reference;
      // Keep the store navigation independent from measurement.
      fetch(ENDPOINT, { method: 'POST', mode: 'cors', credentials: 'omit',
        referrerPolicy: 'no-referrer', keepalive: true,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(event) }).catch(function () {});
    } catch (_) {
      // Measurement failures must never interfere with store navigation.
    }
  }
  document.addEventListener('click', measure, true);
  document.addEventListener('auxclick', measure, true);
}());
