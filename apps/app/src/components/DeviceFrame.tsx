// On a phone the app is the app: no frame. The web version (DeviceFrame.web.tsx) shows it inside a phone on a big screen.

export const useDeviceFrame = () => false;

export function DeviceFrame() {
  return null;
}

/** Keeps the page's address in step with the screen inside the phone (web only). */
export function useFramedPath() {}
