import { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { useI18n } from '@/i18n';

import type { SiteMessage, SiteViewProps } from './SiteView.types';

/** The website on this same address: at the root of myblanche.nl, under /website/ on the demo copy and locally. */
const root = () => (/(^|\.)myblanche\.nl$/.test(window.location.hostname) ? '/' : '/website/');

/**
 * A page of the website on a screen of the app in the browser (?in=app), in a frame on the same address: the page and
 * the app may talk, and the camera asks in the name of this site. The phone app has a web view instead: SiteView.tsx.
 */
export function SiteView({ ref, path, part, title, onMessage, background, style }: SiteViewProps) {
  const { locale } = useI18n();
  const frame = useRef<HTMLIFrameElement>(null);
  const heard = useRef(onMessage);
  useEffect(() => {
    heard.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || !event.data?.blanche) return;
      heard.current(event.data.blanche as SiteMessage);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  useImperativeHandle(ref, () => ({ send: (command) => frame.current?.contentWindow?.postMessage({ blanche: command }, window.location.origin) }), []);

  const src = useMemo(() => `${root()}${path}?in=app&lang=${locale}${part ? `#${part}` : ''}`, [path, part, locale]);
  return (
    <View style={[{ flex: 1, backgroundColor: background }, style]}>
      <iframe ref={frame} title={title} src={src} allow="camera" style={{ ...StyleSheet.flatten(StyleSheet.absoluteFill), width: '100%', height: '100%', border: 0, background } as React.CSSProperties} />
    </View>
  );
}
