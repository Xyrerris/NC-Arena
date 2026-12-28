/** One less, one more, and past ten also ten at a time: the choice both spending sheets open with. */

import { StyleSheet, View } from 'react-native';

import { FilterChip, IconButton, ThemedText, space } from '@/core/design-system';

import { runesStrings as words } from './strings';

/** A rune can have hundreds of levels to climb: past this many, the choice also moves by it. */
const STRIDE = 10;

interface End {
  readonly label: string;
  readonly selected: boolean;
}

export interface LevelPickerProps {
  /** Before every test id. */
  id: string;
  /** From 1 to `max`. */
  value: number;
  max: number;
  text: string;
  /** The chip that goes to 1. */
  first: End;
  /** The chip that goes to `max`. */
  last?: End;
  onChange: (value: number) => void;
}

export function LevelPicker({ id, value, max, text, first, last, onChange }: LevelPickerProps) {
  const go = (to: number): void => onChange(Math.min(max, Math.max(1, to)));
  return (
    <View>
      <View style={styles.row}>
        <IconButton
          icon="minus"
          accessibilityLabel={words.levelFewer}
          disabled={value === 1}
          onPress={() => go(value - 1)}
          testID={`${id}-fewer`}
        />
        <ThemedText
          variant="titleMedium"
          tone="primary"
          align="center"
          style={styles.count}
          accessibilityLiveRegion="polite"
          testID={`${id}-count`}
        >
          {text}
        </ThemedText>
        <IconButton
          icon="plus"
          accessibilityLabel={words.levelMore}
          disabled={value === max}
          onPress={() => go(value + 1)}
          testID={`${id}-more`}
        />
      </View>
      <View style={styles.row}>
        <FilterChip {...first} onPress={() => go(1)} testID={`${id}-one`} />
        {max <= STRIDE
          ? null
          : [-STRIDE, STRIDE].map((by) => (
              <FilterChip
                key={by}
                label={words.levelBy(by)}
                accessibilityLabel={words.levelByA11y(by)}
                selected={false}
                onPress={() => go(value + by)}
                testID={`${id}-by-${by}`}
              />
            ))}
        {last === undefined ? null : (
          <FilterChip {...last} onPress={() => go(max)} testID={`${id}-max`} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  count: { minWidth: space[56] },
});
