// Every page loads this: the frame, then the page's own part (body data-page). Inside the member app (?in=app) only that
// part: the app has its own frame (in-app.js).
import { reveal } from './core.js';
import { fx } from './fx.js';
import { IN_APP, inApp } from './in-app.js';
import { shell } from './shell.js';

const PAGES = {
  home: () => import('./pages/home.js'),
  treatments: () => import('./pages/treatments.js'),
  treatment: () => import('./pages/treatment.js'),
  booking: () => import('./pages/booking.js'),
  shades: () => import('./pages/shades.js'),
  live: () => import('./pages/live.js'),
  giftcard: () => import('./pages/giftcard.js'),
  account: () => import('./pages/account.js'),
  paid: () => import('./pages/paid.js'),
  about: () => import('./pages/about.js'),
  privacy: () => import('./pages/privacy.js'),
  terms: () => import('./pages/terms.js'),
  partners: () => import('./pages/partners.js'),
  cafe: () => import('./pages/cafe.js'),
  work: () => import('./pages/work.js'),
  notfound: () => import('./pages/notfound.js'),
};

if (IN_APP) inApp();
else shell();
const page = PAGES[document.body.dataset.page];
if (page) (await page()).start();
reveal();
fx();
document.body.classList.add('ready');
