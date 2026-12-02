/**
 * The redesigned labelled field: outlined, with an accent ring while focused. It takes over
 * `FormField`'s place as the screens move, and carries only what a moved screen needs.
 *
 * As there, the visible label is the field's name (linked by id, not copied onto the input, which
 * TalkBack would read instead of what was typed), and an error replaces the hint.
 */

import { useId, useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type TextInputProps,
} from 'react-native';

import { FONTS_BUNDLED } from './fontAssets';
import { Icon } from './Icon';
import { ThemedText } from './ThemedText';
import { layout, radius, space } from './tokens';
import { fontAssetName, typeScale } from './typography';
import { useTheme } from './useTheme';

export interface ThemedFieldProps {
  label: string;
  value: string;
  onChangeText: (next: string) => void;
  hint?: string;
  error?: string | null;
  placeholder?: string;
  /** The tabular numeric face, so digits line up. */
  numeric?: boolean;
  /** For a hint that only helps while typing (where to look, which format). */
  hintOnFocus?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoFocus?: boolean;
  maxLength?: number;
  /** A taller box that wraps, for pasted text. */
  multiline?: boolean;
  /** Dots instead of the text, and no suggestions: a passphrase. */
  secret?: boolean;
  testID?: string;
}

const ERROR_ICON = 16;

export function ThemedField({
  label,
  value,
  onChangeText,
  hint,
  error = null,
  placeholder,
  numeric = false,
  hintOnFocus = false,
  keyboardType,
  autoCapitalize = 'none',
  autoFocus,
  maxLength,
  multiline = false,
  secret = false,
  testID,
}: ThemedFieldProps) {
  const { color } = useTheme();
  const [focused, setFocused] = useState(false);
  const invalid = error !== null && error !== '';
  const labelId = useId();
  const spec = numeric ? typeScale.numericMedium : typeScale.bodyMedium;
  const edge = focused ? color.accent : invalid ? color.negative : color.border;

  return (
    <View style={styles.root}>
      <ThemedText variant="label" tone="strong" nativeID={labelId}>
        {label}
      </ThemedText>
      {/* The outer line is there only with the focus: it makes the ring without moving anything. */}
      <View style={[styles.ring, { borderColor: focused ? color.accent : 'transparent' }]}>
        <TextInput
          accessibilityLabelledBy={labelId}
          aria-invalid={invalid}
          autoCapitalize={autoCapitalize}
          autoComplete={secret ? 'off' : undefined}
          autoCorrect={false}
          contextMenuHidden={secret}
          importantForAutofill={secret ? 'no' : undefined}
          spellCheck={secret || multiline ? false : undefined}
          autoFocus={autoFocus}
          keyboardType={keyboardType}
          maxLength={maxLength}
          multiline={multiline}
          secureTextEntry={secret}
          textAlignVertical={multiline ? 'top' : 'center'}
          cursorColor={color.accent}
          onBlur={() => setFocused(false)}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          placeholder={placeholder}
          placeholderTextColor={color.text.muted}
          style={[
            styles.input,
            multiline && styles.multiline,
            // A background of its own replaces Android's input drawable, whose line shows otherwise.
            { backgroundColor: color.background, borderColor: edge },
            { color: color.text.primary, fontSize: spec.fontSize },
            // The weight is in the bundled family's name; sending both draws the system font.
            FONTS_BUNDLED ? { fontFamily: fontAssetName(spec) } : { fontWeight: spec.fontWeight },
          ]}
          testID={testID}
          value={value}
        />
      </View>
      {invalid ? (
        // An icon and words, never the colour alone.
        <View style={styles.error}>
          <Icon name="alert" tone="negative" size={ERROR_ICON} />
          <ThemedText
            variant="bodySmall"
            tone="negative"
            style={styles.errorText}
            testID={testID && `${testID}-error`}
          >
            {error}
          </ThemedText>
        </View>
      ) : hint === undefined || (hintOnFocus && !focused) ? null : (
        <ThemedText variant="bodySmall" tone="muted">
          {hint}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space[4] },
  error: { flexDirection: 'row', gap: space[6] },
  errorText: { flex: 1 },
  ring: { borderWidth: 1, borderRadius: radius.sm },
  input: {
    minHeight: layout.minTouchTarget,
    paddingHorizontal: space[14],
    // As well as the minimum height: at large scales the text is taller than 48 dp.
    paddingVertical: space[8],
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  multiline: { minHeight: layout.minTouchTarget * 2.5 },
});
