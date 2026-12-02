/* Static publishing keeps full-page navigation and uses the visitor's mail app. */
(() => {
  'use strict';
  const configNode = document.getElementById('portfolio-static-routes');
  const routes = configNode ? JSON.parse(configNode.textContent) : {};
  const destinationFor = pathname => routes[pathname] || routes[pathname.replace(/\/$/, '')];

  // Framer can navigate through history without dispatching an anchor click.
  // Every public route owns different materialized copy and its own CMS seed.
  // Keep that boundary when a mobile gesture or client router changes pages.
  for (const method of ['pushState', 'replaceState']) {
    const original = history[method];
    history[method] = function (state, unused, value) {
      if (value != null) {
        const url = new URL(value, location.href);
        const destination = url.origin === location.origin && destinationFor(url.pathname);
        if (destination && url.pathname !== location.pathname) {
          const next = new URL(destination, location.origin);
          if (url.search) next.search = url.search;
          if (url.hash) next.hash = url.hash;
          if (method === 'replaceState' && next.pathname === location.pathname) {
            return original.call(this, state, unused, next.href);
          }
          location.assign(next.href);
          return;
        }
      }
      return original.apply(this, arguments);
    };
  }

  function restoreDocumentRoute() {
    const expected = destinationFor(document.documentElement.dataset.portfolioRoute || "/en/");
    const destination = destinationFor(location.pathname);
    if (!expected || !destination) return;
    const next = new URL(destination, location.origin);
    if (next.pathname === new URL(expected, location.origin).pathname) return;
    if (location.search) next.search = location.search;
    if (location.hash) next.hash = location.hash;
    location.replace(next.href);
  }
  addEventListener('popstate', restoreDocumentRoute, true);
  addEventListener('pageshow', restoreDocumentRoute);

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || link.target === '_blank' || link.hasAttribute('data-language-switch')) return;
    const raw = link.getAttribute('href');
    if (!raw || raw.startsWith('#')) return;
    const url = new URL(link.href, document.baseURI);
    if (url.origin !== location.origin) return;
    const destination = destinationFor(url.pathname);
    if (!destination) return;
    const next = new URL(destination, location.origin);
    if (url.search) next.search = url.search;
    if (url.hash) next.hash = url.hash;
    if (next.pathname === location.pathname && next.hash && next.search === location.search) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    location.assign(next.href);
  }, true);

  document.addEventListener('submit', event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches('form.framer-XWLdX')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!form.reportValidity()) return;
    const seed = document.getElementById('cms-page-seed');
    let email;
    try { email = JSON.parse(seed?.textContent || '{}').contactDetails?.email; } catch { return; }
    if (!email) return;
    const data = new FormData(form);
    const name = String(data.get('Name') || '').trim();
    const sender = String(data.get('Email') || '').trim();
    const message = String(data.get('Message') || '').trim();
    const subject = encodeURIComponent("Website enquiry · " + name);
    const body = encodeURIComponent("Name: " + name + "\nEmail: " + sender + '\n\n' + message);
    location.href = 'mailto:' + email + '?subject=' + subject + '&body=' + body;
  }, true);
})();
