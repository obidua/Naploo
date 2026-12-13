import React from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** how faded the element gets while a finger is on it */
  activeOpacity?: number;
  /** a short tick under the finger; set false for elements that fire very often */
  haptic?: boolean;
};

/**
 * One touchable for the whole app. Every tap now gives a clear response: the element dims and shrinks a little
 * while pressed, and the phone gives a light tick. Replaces TouchableOpacity, which barely showed on some screens.
 */
export function Touch({ activeOpacity = 0.6, haptic = true, onPress, style, disabled, children, ...rest }: Props) {
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPress={(e) => {
        if (haptic && !disabled) Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && !disabled ? { opacity: activeOpacity, transform: [{ scale: 0.97 }] } : null]}
    >
      {children}
    </Pressable>
  );
}
