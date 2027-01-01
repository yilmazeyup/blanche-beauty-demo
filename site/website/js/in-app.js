// A page of the site inside the member app (?in=app): the app shows it on a screen of its own, so she never leaves the
// app. The header, the footer and the booking bar stay away (app.js), and a tapped link goes to the app, which opens its
// own screen for it. The phone app holds the page in a web view, the app in the browser in a frame on the same address
// (apps/app/src/components/SiteView.tsx and SiteView.web.tsx).
import { $$, params } from './core.js';

export const IN_APP = params.get('in') === 'app';

/** Tells the app something: { is: 'link', href }, and what live-app.js says. */
export function tellApp(message) {
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  else if (parent !== window) parent.postMessage({ blanche: message }, location.origin);
}

/** What the app asks of this page: its web view calls window.blanche(…), its frame posts { blanche: … }. */
export function onApp(answer) {
  window.blanche = answer;
  addEventListener('message', (event) => {
    if (event.origin === location.origin && event.source === parent && event.data?.blanche) answer(event.data.blanche);
  });
}

export function inApp() {
  document.documentElement.classList.add('in-app');
  // On myblanche.nl the frame comes with the page: the app has its own.
  for (const part of $$('.skip, #top, #menu, #foot')) part.remove();
  document.addEventListener('click', (event) => {
    const a = event.target.closest?.('a[href]');
    // A link within the page itself (#…) simply scrolls there.
    if (!a || a.getAttribute('href').startsWith('#')) return;
    event.preventDefault();
    tellApp({ is: 'link', href: a.href });
  });
}
