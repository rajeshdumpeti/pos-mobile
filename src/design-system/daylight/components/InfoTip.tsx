import React, { useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/design-system/theme';

import { Icon } from '../icons';
import { useReducedMotion } from '../motion';
import { DayPressable } from './DayPressable';
import { DayText } from './DayText';

export type InfoTipProps = {
  /** What it explains, for example "Points a day". Spoken as "About Points a day". */
  about: string;
  /** One to three short sentences in plain words. */
  text: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

type Box = { x: number; y: number; width: number; height: number };

const ICON = 20;
/** Makes the small icon a 44 pt target. */
const REACH = 12;
const SIDE = 16;
const GAP = 9;
const POINTER = 12;

/**
 * A small "i" beside a label. A tap opens a bubble next to it, and a tap anywhere closes it. Use it
 * to explain what something does; what people must know before acting stays on the screen.
 */
export function InfoTip({ about, text, style, testID }: InfoTipProps) {
  const { colors, elevation } = useTheme().daylight;
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const icon = useRef<View>(null);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<Box>();
  const [height, setHeight] = useState(0);
  const close = () => setOpen(false);
  const show = () => {
    setAnchor(undefined);
    setHeight(0);
    icon.current?.measureInWindow((x, y, width, tall) => setAnchor({ x, y, width, height: tall }));
    setOpen(true);
  };

  const width = Math.min(300, window.width - SIDE * 2);
  const middle = anchor ? anchor.x + anchor.width / 2 : window.width / 2;
  const left = Math.min(Math.max(middle - width / 2, SIDE), window.width - SIDE - width);
  const under = anchor ? anchor.y + anchor.height + GAP : window.height / 2;
  // Below the icon when it fits, otherwise above.
  const below = !anchor || under + height <= window.height - insets.bottom - SIDE;
  const top = below ? under : Math.max(insets.top + SIDE, anchor.y - GAP - height);
  const placed = Boolean(anchor) && height > 0;
  return (
    <>
      <DayPressable
        accessibilityRole="button"
        accessibilityLabel={`About ${about}`}
        accessibilityHint="Explains what this does"
        hitSlop={REACH}
        onPress={show}
        testID={testID}
        style={style}
      >
        <View ref={icon} collapsable={false}>
          <Icon name="info" size={ICON} strokeWidth={2} color="textSecondary" />
        </View>
      </DayPressable>
      <Modal
        visible={open}
        transparent
        animationType={reduced ? 'none' : 'fade'}
        onRequestClose={close}
        accessibilityViewIsModal
        statusBarTranslucent
      >
        <View style={StyleSheet.absoluteFill} onAccessibilityEscape={close}>
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPress={close}
            testID="info-tip-backdrop"
            style={StyleSheet.absoluteFill}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={text}
            accessibilityHint="Closes this tip"
            onPress={close}
            onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
            testID="info-tip"
            style={[
              {
                position: 'absolute',
                top,
                left,
                width,
                paddingHorizontal: 16,
                paddingVertical: 13,
                borderRadius: 18,
                backgroundColor: colors.ink,
                // Hidden until both the icon and the bubble are measured, so it never jumps.
                opacity: placed ? 1 : 0,
              },
              elevation.float,
            ]}
          >
            <View
              style={{
                position: 'absolute',
                left: Math.min(Math.max(middle - left - POINTER / 2, 18), width - 18 - POINTER),
                [below ? 'top' : 'bottom']: -POINTER / 2 + 1,
                width: POINTER,
                height: POINTER,
                borderRadius: 3,
                backgroundColor: colors.ink,
                transform: [{ rotate: '45deg' }],
              }}
            />
            <DayText color="onInk">{text}</DayText>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}
