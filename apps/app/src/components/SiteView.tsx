import { SITE } from '@blanche/shared';
import { useImperativeHandle, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { useI18n } from '@/i18n';
import { useTheme } from '@/theme';

import { Button } from './Button';
import type { SiteMessage, SiteViewProps } from './SiteView.types';
import { Txt } from './Txt';

/** A page of myblanche.nl itself; anything else is a link and goes to the app. */
const isSite = (url: string) => url.startsWith(SITE.home) || url === 'about:blank';

/**
 * A page of the website on a screen of the app (?in=app: without the website's header, footer and booking bar), in the
 * phone's own web view. Its links come back as messages, so nothing on it leads out of the app. The camera is only given
 * to myblanche.nl itself; the phone asks its owner first. In the browser the same is a frame: SiteView.web.tsx.
 */
export function SiteView({ ref, path, part, title, onMessage, still, background, style }: SiteViewProps) {
  const theme = useTheme();
  const { t, locale } = useI18n();
  const view = useRef<WebView<object>>(null);
  const [state, setState] = useState<'loading' | 'shown' | 'failed'>('loading');
  const [round, setRound] = useState(0);
  const uri = `${SITE.home}${path}?in=app&lang=${locale}${part ? `#${part}` : ''}`;
  const dark = background === theme.c.ink;

  useImperativeHandle(ref, () => ({ send: (command) => view.current?.injectJavaScript(`window.blanche && window.blanche(${JSON.stringify(command)}); true;`) }), []);

  const again = () => {
    setState('loading');
    setRound((n) => n + 1);
  };
  const message = (event: WebViewMessageEvent) => {
    let said: SiteMessage;
    try {
      said = JSON.parse(event.nativeEvent.data) as SiteMessage;
    } catch {
      return;
    }
    onMessage(said);
  };

  return (
    <View style={[{ flex: 1, backgroundColor: background }, style]}>
      {state === 'failed' ? null : (
        <WebView<object>
          key={round}
          ref={view}
          source={{ uri }}
          accessibilityLabel={title}
          style={{ flex: 1, backgroundColor: background }}
          containerStyle={{ backgroundColor: background }}
          onMessage={message}
          onLoadEnd={() => setState((s) => (s === 'loading' ? 'shown' : s))}
          onError={() => setState('failed')}
          onHttpError={(e) => {
            // Android also reports a picture that is missing; only the page itself counts.
            if (e.nativeEvent.url.split('#')[0] === uri.split('#')[0]) setState('failed');
          }}
          onShouldStartLoadWithRequest={(request) => {
            if (request.isTopFrame === false || isSite(request.url)) return true;
            onMessage({ is: 'link', href: request.url });
            return false;
          }}
          // The phone may take the page's memory back while another app is in front: then it starts again.
          onContentProcessDidTerminate={again}
          onRenderProcessGone={again}
          scrollEnabled={!still}
          bounces={!still}
          overScrollMode={still ? 'never' : 'content'}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grantIfSameHostElseDeny"
          webviewDebuggingEnabled={__DEV__}
        />
      )}
      {state === 'shown' ? null : (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 28, backgroundColor: background }]}>
          {state === 'loading' ? (
            <ActivityIndicator color={dark ? theme.c.onInk : theme.c.ink} accessibilityLabel={t('common.loading')} />
          ) : (
            <>
              <Txt variant="body" align="center" color={dark ? theme.c.onInk : theme.c.ink}>
                {t('site.offline')}
              </Txt>
              <Button label={t('site.retry')} kind={dark ? 'light' : 'ink'} size="md" icon="refresh" onPress={again} />
            </>
          )}
        </View>
      )}
    </View>
  );
}
