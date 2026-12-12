import React, { useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { BorderRadius, FontSize, FontWeight, Spacing } from '@/theme';

// One real text input with six visual cells. Paste, SMS autofill, backspace and
// fast typing all behave like a normal field (six separate inputs lose digits).
export function OtpInput({
  value,
  onChange,
  onComplete,
  error,
  length = 6,
  editable = true,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (code: string) => void;
  error?: string;
  length?: number;
  editable?: boolean;
}) {
  const { colors } = useTheme();
  const ref = useRef<TextInput>(null);
  const cells = Array.from({ length }, (_, i) => value[i] || '');
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <View style={{ gap: Spacing.sm }}>
      <Pressable accessibilityLabel="Enter the 6-digit code" onPress={() => ref.current?.focus()} style={styles.row}>
        {cells.map((digit, i) => {
          const isActive = i === activeIndex && value.length < length;
          return (
            <View
              key={i}
              style={[
                styles.cell,
                {
                  backgroundColor: colors.inputBg,
                  borderColor: error ? colors.error : isActive || digit ? colors.primary : colors.inputBorder,
                  borderWidth: error || isActive || digit ? 2 : 1,
                },
              ]}
            >
              <Text style={[styles.digit, { color: colors.text }]}>{digit}</Text>
            </View>
          );
        })}
        <TextInput
          ref={ref}
          value={value}
          editable={editable}
          onChangeText={(t) => {
            const v = t.replace(/\D/g, '').slice(0, length);
            onChange(v);
            if (v.length === length) onComplete?.(v);
          }}
          keyboardType="number-pad"
          maxLength={length}
          autoFocus
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          caretHidden
          style={styles.hidden}
        />
      </Pressable>
      {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: Spacing.sm },
  cell: { width: 48, height: 56, borderRadius: BorderRadius.lg, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: FontSize.xl, fontWeight: FontWeight.bold },
  hidden: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.02, color: 'transparent' },
  error: { fontSize: FontSize.sm, textAlign: 'center' },
});
