/* Locale is explicit in the URL; switching keeps the same document and anchor. */
(() => {
  'use strict';
  const control = document.querySelector('[data-language-switch]');
  if (!control) return;
  const destination = control.getAttribute('href');
  function sync() {
    const url = new URL(destination, location.origin);
    url.search = location.search;
    url.hash = location.hash;
    if (control.href !== url.href) control.href = url.href;
  }
  sync();
  addEventListener('hashchange', sync);
  addEventListener('popstate', sync);
  addEventListener('pageshow', sync);
  control.addEventListener('click', () => {
    sync();
    try { localStorage.setItem('portfolio-language', document.documentElement.lang === 'en' ? 'zh-CN' : 'en'); } catch {}
  }, true);
})();
