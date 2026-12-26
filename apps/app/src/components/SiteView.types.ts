import type { Ref } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

// What the app and a page of the website inside it say to each other; the website's side is site/website/js/in-app.js
// (every page) and js/live-app.js (the hand of "Live op je hand").

export type Facing = 'environment' | 'user';

/** What the camera page is doing (site/website/js/live-nails.js). */
export type LiveStatus = 'idle' | 'loading' | 'starting' | 'searching' | 'palm' | 'tracking' | 'denied' | 'no-camera' | 'unsupported';

/** From the page to the app. */
export type SiteMessage =
  | { is: 'ready' }
  | { is: 'link'; href: string }
  | { is: 'status'; status: LiveStatus; facing: Facing; cameras: number }
  | { is: 'picture'; data: string | null };

/** From the app to the page. */
export type SiteCommand =
  | { do: 'look'; shade: { hex: string; finish: string }; shape: string; art: string }
  | { do: 'camera'; facing: Facing }
  | { do: 'photo' }
  | { do: 'capture' };

export type SiteHandle = { send: (command: SiteCommand) => void };

export type SiteViewProps = {
  ref?: Ref<SiteHandle>;
  /** The page under the website's root, e.g. "privacy/". */
  path: string;
  /** A heading on it to start at. */
  part?: string;
  title: string;
  onMessage: (message: SiteMessage) => void;
  /** The page fills the view and does not scroll (the hand). */
  still?: boolean;
  /** The colour behind the page while it loads. */
  background: string;
  style?: StyleProp<ViewStyle>;
};
