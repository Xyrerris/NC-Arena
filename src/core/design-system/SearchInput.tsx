/**
 * The redesigned search field: outlined, with the glyph beside the text.
 *
 * It carries no `accessibilityLabel` by default: it would become the node's
 * `contentDescription`, which TalkBack reads instead of what has been typed. The placeholder is
 * already the field's name while it is empty.
 */

import { StyleSheet, TextInput, View } from 'react-native';

import { FONTS_BUNDLED } from './fontAssets';
import { Icon } from './Icon';
import { designStrings } from './strings';
import { layout, radius, space } from './tokens';
import { fontAssetName, typeScale } from './typography';
import { useTheme } from './useTheme';

export interface SearchInputProps {
  value: string;
  onChangeText: (next: string) => void;
  placeholder?: string;
  testID?: string;
}

const spec = typeScale.bodyMedium;

export function SearchInput({
  value,
  onChangeText,
  placeholder = designStrings.searchField.placeholder,
  testID,
}: SearchInputProps) {
  const { color } = useTheme();
  return (
    <View style={[styles.root, { borderColor: color.border }]}>
      <Icon name="search" tone="muted" />
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        cursorColor={color.accent}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={color.text.muted}
        returnKeyType="search"
        style={[styles.input, { color: color.text.primary }]}
        testID={testID}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[10],
    paddingHorizontal: space[14],
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  input: {
    flex: 1,
    minHeight: layout.minTouchTarget,
    fontSize: spec.fontSize,
    // The weight is in the bundled family's name; sending both draws the system font (as `ThemedText` does).
    ...(FONTS_BUNDLED ? { fontFamily: fontAssetName(spec) } : { fontWeight: spec.fontWeight }),
  },
});
