/**
 * The switch between the app's sections, Arena, Collection and Upgrade (ADR-0044), as the bar
 * docked under them (redesign, Checkpoint 4, Option 1).
 *
 * A feature of its own, composed by the three routes: the sections are separate features and may
 * not import each other (ARCHITECTURE.md §4), and a switcher that lived in one would have to know
 * about the others. `replace` rather than `push`, so flipping between them does not build a
 * history the back button has to unwind — they are siblings, not a flow.
 */

import { useRouter } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BottomBar, type BottomBarItem } from '@/core/design-system';

export type Section = 'arena' | 'collection' | 'upgrade';

const sectionTabsStrings = {
  arena: 'Arena',
  collection: 'Collection',
  upgrade: 'Upgrade',
  a11y: 'Switch between the arena, your collection and the upgrade material',
} as const;

const TABS: readonly BottomBarItem<Section>[] = [
  { key: 'arena', label: sectionTabsStrings.arena, icon: 'trophy' },
  { key: 'collection', label: sectionTabsStrings.collection, icon: 'grid' },
  { key: 'upgrade', label: sectionTabsStrings.upgrade, icon: 'up' },
];

export interface SectionTabsProps {
  current: Section;
}

export function SectionTabs({ current }: SectionTabsProps) {
  const router = useRouter();
  const select = useCallback(
    (next: Section) => {
      if (next === current) return;
      router.replace(next === 'arena' ? '/' : next === 'collection' ? '/collection' : '/upgrade');
    },
    [current, router],
  );

  return (
    <BottomBar
      items={TABS}
      selected={current}
      onSelect={select}
      accessibilityLabel={sectionTabsStrings.a11y}
      testID="section-tabs"
    />
  );
}

/** A section's screen with the bar under it, so the screen ends where the bar begins. */
export function SectionFrame({ current, children }: SectionTabsProps & { children: ReactNode }) {
  return (
    <View style={styles.fill}>
      <View style={styles.fill}>{children}</View>
      <SectionTabs current={current} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
