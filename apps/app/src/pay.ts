import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import type { PayPage } from './api';

// Paying online (Huidly, 26 Dec 2026): Mollie's payment page, and the app's own screen that says how it went
// (app/(studio)/betaald.tsx). On the phone that screen opens first and Mollie's page comes over it in a sheet of the
// phone's own browser (Safari or Chrome; iDEAL may not run in a web view of the app), so closing it is back in the app.
// Her bank's app hands her to the phone's browser when she has paid there: the website's /betaald/ then opens the app
// again (myblanche://betaald). The app in a browser goes to Mollie in the same tab and leaves a note there, so that same
// page brings her back to the app and not to the website.

const web = Platform.OS === 'web';

/** The pages of this visit, by the payment's id. Only these are opened: never an address that came in with a link. */
const pages = new Map<string, string>();
/** Mollie's page is over the app now (iPhone: the app goes on underneath and closes it itself once it is decided). */
let sheet = false;

/**
 * To the payment page of an order, a pass or a subscription; false when there is none to go to (nothing to pay now).
 * `replace`: the form she filled in goes, so back does not lead to an order she already placed.
 */
export function goToCheckout(page: PayPage | null | undefined, replace = false): boolean {
  if (!page?.checkoutUrl) return false;
  if (web) {
    try {
      sessionStorage.setItem('blanche-pay-app', '1');
    } catch {
      // Private mode: the website's own page then says how it went.
    }
    // On a big screen the app runs in a phone on the page (DeviceFrame): the page itself has to go to Mollie. When she
    // comes back with the browser's back button, the page may be the one she left: it starts again.
    window.addEventListener('pageshow', (e) => e.persisted && window.location.reload(), { once: true });
    (window.top ?? window).location.assign(page.checkoutUrl);
    return true;
  }
  const id = page.payment ?? '';
  pages.set(id, page.checkoutUrl);
  const to = { pathname: '/betaald', params: { b: id, open: '1' } } as const;
  if (replace) router.replace(to);
  else router.push(to);
  return true;
}

/** Whether this visit knows the page of a payment, so it can be opened (again). */
export const hasCheckout = (id: string) => pages.has(id);

/** Opens the payment's page over the app; resolves once she closed it (on Android as soon as it is open). */
export async function openCheckout(id: string): Promise<void> {
  const url = pages.get(id);
  if (!url || sheet) return;
  sheet = Platform.OS === 'ios';
  try {
    await WebBrowser.openBrowserAsync(url, {
      createTask: false,
      toolbarColor: '#FFFDF8',
      controlsColor: '#40272A',
      dismissButtonStyle: 'close',
    });
  } catch {
    // No browser to open it in: the screen says that nothing was paid.
  } finally {
    sheet = false;
  }
}

/** Whether Mollie's page is open over the app. */
export const checkoutOpen = () => sheet;

/** Takes Mollie's page away once the payment is decided. Only the iPhone can; on Android coming back does it. */
export function closeCheckout(): void {
  if (sheet) void Promise.resolve(WebBrowser.dismissBrowser()).catch(() => {});
}
