import { createContext, useCallback, useContext, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { EASE, nativeDriver } from './Motion';
import { Txt } from './Txt';

const ToastContext = createContext<(message: string) => void>(() => {});

/** Short confirmations fade in at the top as an espresso bar with a tick, and fade away after a moment: long enough to read. */
export function ToastProvider({ children }: PropsWithChildren) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const drop = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(
    (text: string) => {
      if (timer.current) clearTimeout(timer.current);
      setMessage(text);
      drop.setValue(0);
      Animated.timing(drop, { toValue: 1, duration: 220, easing: EASE, useNativeDriver: nativeDriver }).start();
      timer.current = setTimeout(() => {
        Animated.timing(drop, { toValue: 0, duration: 220, useNativeDriver: nativeDriver }).start(({ finished }) => {
          if (finished) setMessage(null);
        });
      }, Math.max(2600, text.length * 65));
    },
    [drop],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, top: insets.top + 8, alignItems: 'center' }}>
        <Animated.View
          style={{
            opacity: drop,
            transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }],
            maxWidth: 460,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: message ? theme.c.ink : 'transparent',
            borderRadius: theme.r,
            paddingStart: 14,
            paddingEnd: 18,
            paddingVertical: message ? 13 : 0,
          }}
        >
          {message ? (
            <>
              <Icon name="check" size={17} color={theme.c.onInk} />
              <Txt variant="smallStrong" color={theme.c.onInk} style={{ flexShrink: 1 }}>
                {message}
              </Txt>
            </>
          ) : null}
        </Animated.View>
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
