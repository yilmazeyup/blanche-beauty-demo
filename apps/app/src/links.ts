import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import { STUDIO, type StudioLocation } from './data';

// Everything a button opens outside a screen. Whoever opened the app stays in it (the owner's wish, 26 Dec 2026): the
// website's own pages show on a sheet of the app (SitePage), WhatsApp, Instagram and the map open in their own app when
// the phone has it, and any other page in a browser sheet over the app, which closes back to the same screen. Only the
// app on the web opens a tab, as a website does.

const web = Platform.OS === 'web';

/** The website's pages the app shows itself (app/pagina/[id].tsx); `part` is a heading on it. */
export type SitePage = 'privacy' | 'voorwaarden';
export const openPage = (id: SitePage, part?: string) => router.push({ pathname: '/pagina/[id]', params: { id, ...(part ? { deel: part } : null) } });

/** A page of someone else, in a browser sheet over the app. */
export async function openWeb(url: string): Promise<void> {
  if (web) return void Linking.openURL(url).catch(() => {});
  await WebBrowser.openBrowserAsync(url, {
    // The same task: closing the sheet, or Android's back button, is back in the app.
    createTask: false,
    toolbarColor: '#FFFDF8',
    controlsColor: '#40272A',
    dismissButtonStyle: 'close',
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  }).catch(() => {});
}

/** Another app when the phone has it, otherwise its page in the browser sheet. */
async function openIn(app: string, page: string): Promise<void> {
  if (web) return openWeb(page);
  try {
    await Linking.openURL(app);
  } catch {
    await openWeb(page);
  }
}

const number = () => STUDIO.phoneLink.replace(/\D/g, '');

/** A WhatsApp chat with the studio, with a first message when there is one. */
export const openWhatsApp = (message?: string) => {
  const text = message ? encodeURIComponent(message) : '';
  return openIn(`whatsapp://send?phone=${number()}${text ? `&text=${text}` : ''}`, `https://wa.me/${number()}${text ? `?text=${text}` : ''}`);
};

export const openInstagram = () => openIn(`instagram://user?username=${STUDIO.instagram}`, `https://www.instagram.com/${STUDIO.instagram}/`);

/** The way to the studio in the phone's own maps app. */
export const openRoute = (place: StudioLocation) => {
  const to = encodeURIComponent(`${place.address}, ${place.postcode} ${place.city}`);
  return openIn(Platform.OS === 'ios' ? `maps:0,0?q=${to}` : `geo:0,0?q=${to}`, `https://www.google.com/maps/search/?api=1&query=${to}`);
};

export const call = () => void Linking.openURL(`tel:${STUDIO.phoneLink}`).catch(() => {});
export const mail = () => void Linking.openURL(`mailto:${STUDIO.email}`).catch(() => router.push('/contact'));

/** The app's own screen for a page of the website. */
const SCREENS: Record<string, string> = {
  '': '/',
  account: '/mijn',
  afspraak: '/boeken',
  behandelingen: '/boeken',
  behandeling: '/boeken',
  cadeaubon: '/cadeaukaart',
  kleurstudio: '/kleurstudio',
  studio: '/contact',
  cafe: '/cafe',
};

/** A link tapped on one of the website's pages inside the app: the app's own screen for it, or the page in a sheet. */
export function openSiteLink(href: string): void {
  if (/^(mailto|tel):/i.test(href)) return void Linking.openURL(href).catch(() => {});
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return;
  }
  // The website stands at the root of myblanche.nl and under /website/ on the demo copy.
  const own = web ? url.origin === window.location.origin : /(^|\.)myblanche\.nl$/.test(url.hostname);
  if (!own) return void openWeb(href);
  const page = url.pathname.replace(/^\/website(?=\/)/, '').split('/').filter(Boolean)[0] ?? '';
  if (page === 'privacy' || page === 'voorwaarden') return openPage(page, url.hash.slice(1) || undefined);
  const screen = SCREENS[page];
  if (!screen) return void openWeb(href);
  if (router.canDismiss()) router.dismissAll();
  router.navigate(screen);
}
