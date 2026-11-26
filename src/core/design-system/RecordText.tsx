/**
 * Your record against a player, "8W · 2L", in the new scheme: wins in the accent, losses in the
 * negative colour only when they outnumber the wins. The label spells it out, so nothing depends
 * on hue. It takes over `RecordBadge`'s place as the screens move.
 */

import { StyleSheet, View } from 'react-native';

import { designStrings } from './strings';
import { ThemedText } from './ThemedText';

export interface RecordTextProps {
  wins: number;
  losses: number;
  testID?: string;
}

export function RecordText({ wins, losses, testID }: RecordTextProps) {
  const words = designStrings.recordBadge;
  const played = wins + losses;
  const label = played === 0 ? words.neverFought : words.wonOf(wins, played);

  return (
    <View accessible accessibilityLabel={label} style={styles.root} testID={testID}>
      <ThemedText variant="numericSmall" tone="muted">
        <ThemedText variant="numericSmall" tone="accent">
          {words.wins(wins)}
        </ThemedText>
        {words.separator}
        <ThemedText variant="numericSmall" tone={losses > wins ? 'negative' : 'muted'}>
          {words.losses(losses)}
        </ThemedText>
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row' },
});
