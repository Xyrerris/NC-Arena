/**
 * Every component, on one screen (ROADMAP.md Phase 1 exit criterion).
 *
 * It exists to be photographed. The values are the widest the product can hold, because
 * the failure this catalogue guards against is a 13-character exact value clipping — and
 * that only shows up on the widest number (ARCHITECTURE.md §2.5). Run it at 100 % and at
 * 200 % font scale; nothing may be cut off at either.
 *
 * Formatted through the real `statFormatter` rather than with hand-written strings, so the
 * screenshots exercise the §6 contract instead of a plausible-looking imitation of it.
 */

import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { statFormatter } from '../common';
import { AppBar } from './AppBar';
import { ArenaButton } from './ArenaButton';
import { BottomBar } from './BottomBar';
import { Dialog } from './Dialog';
import { InsetGroup } from './InsetGroup';
import { ListRow } from './ListRow';
import { Sheet } from './Sheet';
import { EmptyState, ErrorState, LoadingState } from './StateViews';
import { ThemedButton } from './ThemedButton';
import { ThemedText } from './ThemedText';
import type { SchemeName } from './themes';
import { Toast } from './Toast';
import { ThemeOverrideProvider, useTheme } from './useTheme';
import { ArenaText } from './ArenaText';
import { CompareBar } from './CompareBar';
import { FormField } from './FormField';
import { RecordBadge } from './RecordBadge';
import { ScreenScaffold } from './ScreenScaffold';
import { SearchField } from './SearchField';
import { SegmentedTabs } from './SegmentedTabs';
import { SortChip } from './SortChip';
import { StatRow } from './StatRow';
import { ViewerCard } from './ViewerCard';
import { color, layout, space } from './tokens';

/**
 * The two players from the prototype spec. They are literals here rather than fixtures
 * read from anywhere: the seed that used to supply them is gone (ADR-0021), and what this
 * screen needs is not *data* but the widest numbers the formatter will ever be handed.
 */
const VALKROS = { atk: 2_418_904_113, critBp: 712_043, cp: 3_084_221 };
const KRIOS = { atk: 1_184_530_912, critBp: 584_127, cp: 2_145_880 };

type Sort = 'RANK' | 'COMBAT_POWER' | 'MY_WINS';
type Tab = 'stats' | 'vs';

export function Catalogue() {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('RANK');
  const [tab, setTab] = useState<Tab>('stats');

  return (
    <ScreenScaffold>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="ViewerCard">
          <ViewerCard
            testID="catalogue-viewer-card"
            name="Krios"
            combatPowerExact={statFormatter.exact(KRIOS.cp)}
            combatPowerShort={statFormatter.combatPowerShort(KRIOS.cp)}
            rank={9}
            score={1842}
          />
        </Section>

        <Section title="SearchField">
          <SearchField testID="catalogue-search" value={query} onChangeText={setQuery} />
        </Section>

        <Section title="FormField">
          <FormField
            testID="catalogue-field"
            label="Combat power"
            value={statFormatter.exact(VALKROS.atk)}
            onChangeText={() => undefined}
            hint="Whole numbers only."
            numeric
          />
          {/*
            Photographed in its rejected state as well as its resting one. The error is the
            half that only exists on this screen — no other surface renders it, and it is
            the half that has to stay readable at 200 %.
          */}
          <FormField
            testID="catalogue-field-error"
            label="Name"
            value=""
            onChangeText={() => undefined}
            error="A player needs a name."
          />
        </Section>

        <Section title="ArenaButton">
          <View style={styles.chips}>
            <ArenaButton testID="catalogue-button" label="Add player" onPress={() => undefined} />
            <ArenaButton label="Cancel" variant="secondary" onPress={() => undefined} />
            <ArenaButton label="Remove player" variant="destructive" onPress={() => undefined} />
            <ArenaButton label="Saving" onPress={() => undefined} busy />
            <ArenaButton label="Disabled" variant="secondary" onPress={() => undefined} disabled />
          </View>
        </Section>

        <Section title="SortChip">
          <View style={styles.chips}>
            <SortChip
              testID="catalogue-chip-rank"
              label="Rank"
              selected={sort === 'RANK'}
              onPress={() => setSort('RANK')}
            />
            <SortChip
              label="CP"
              selected={sort === 'COMBAT_POWER'}
              onPress={() => setSort('COMBAT_POWER')}
            />
            <SortChip
              label="My wins"
              selected={sort === 'MY_WINS'}
              onPress={() => setSort('MY_WINS')}
            />
          </View>
        </Section>

        <Section title="RecordBadge">
          <View style={styles.chips}>
            <RecordBadge wins={8} losses={2} />
            <RecordBadge wins={2} losses={8} />
            <RecordBadge wins={4} losses={4} />
            <RecordBadge wins={0} losses={0} />
          </View>
        </Section>

        <Section title="SegmentedTabs">
          <SegmentedTabs
            testID="catalogue-tabs"
            tabs={[
              { value: 'stats', label: 'Stats' },
              { value: 'vs', label: 'Vs You' },
            ]}
            selected={tab}
            onSelect={setTab}
          />
        </Section>

        <Section title="StatRow — the widest value the formatter takes">
          <StatRow
            testID="catalogue-stat-row"
            label="ATK"
            exact={statFormatter.exact(VALKROS.atk)}
            short={statFormatter.short(VALKROS.atk, 'BILLIONS')}
          />
          <StatRow
            label="CRIT"
            exact={statFormatter.critExact(VALKROS.critBp)}
            short={statFormatter.critShort(VALKROS.critBp)}
          />
        </Section>

        <Section title="CompareBar">
          <CompareBar
            testID="catalogue-compare-bar"
            label="ATK"
            mine={{
              exact: statFormatter.exact(KRIOS.atk),
              short: statFormatter.short(KRIOS.atk, 'BILLIONS'),
              fraction: KRIOS.atk / VALKROS.atk,
            }}
            theirs={{
              exact: statFormatter.exact(VALKROS.atk),
              short: statFormatter.short(VALKROS.atk, 'BILLIONS'),
              fraction: 1,
            }}
            delta={statFormatter.deltaPercent(KRIOS.atk, VALKROS.atk)}
            opponentAhead
          />
        </Section>

        <Section title="ArenaText — every variant that carries a number">
          <ArenaText variant="numericHero" tone="primary">
            {statFormatter.exact(VALKROS.atk)}
          </ArenaText>
          <ArenaText variant="numericLarge" tone="strong">
            {statFormatter.exact(VALKROS.atk)}
          </ArenaText>
          <ArenaText variant="numericMedium" tone="body">
            {statFormatter.exact(VALKROS.atk)}
          </ArenaText>
          <ArenaText variant="numericSmall" tone="muted">
            {statFormatter.exact(VALKROS.atk)}
          </ArenaText>
          <ArenaText variant="numericSmall" tone="subtle">
            {statFormatter.exact(VALKROS.atk)}
          </ArenaText>
        </Section>

        <Redesign />
      </ScrollView>
    </ScreenScaffold>
  );
}

/**
 * The redesign's components, in either scheme. The only place the light one can be seen while it
 * is switched off for the app (docs/redesign/CHECKPOINT_8.md, step 3).
 */
function Redesign() {
  const [scheme, setScheme] = useState<SchemeName>('dark');

  return (
    <Section title="Redesign">
      <ArenaButton
        testID="catalogue-scheme"
        label={`Scheme: ${scheme}`}
        variant="secondary"
        onPress={() => setScheme(scheme === 'dark' ? 'light' : 'dark')}
      />
      <ThemeOverrideProvider value={scheme}>
        <RedesignSamples />
      </ThemeOverrideProvider>
    </Section>
  );
}

function RedesignSamples() {
  const { color: themed } = useTheme();
  const [overlay, setOverlay] = useState<'sheet' | 'dialog' | null>(null);
  const [toast, setToast] = useState(false);
  const [section, setSection] = useState<'arena' | 'collection' | 'upgrade'>('arena');
  const close = () => setOverlay(null);
  const noop = () => undefined;

  return (
    <View style={[styles.samples, { backgroundColor: themed.background }]}>
      <AppBar
        title="Arena"
        season="Season 14"
        actions={[
          { icon: 'person', accessibilityLabel: 'You', onPress: noop },
          { icon: 'plus', accessibilityLabel: 'New player', onPress: noop, tone: 'accent' },
        ]}
      />
      <ListRow
        title="Valkros"
        subtitle={statFormatter.exact(VALKROS.cp)}
        leading={<ThemedText variant="displayRank">128</ThemedText>}
        trailing={
          <ThemedText variant="numericSmall">{statFormatter.exact(VALKROS.atk)}</ThemedText>
        }
        selected
        onPress={noop}
      />
      <InsetGroup>
        <ListRow title="Wallet" subtitle="In a group" onPress={noop} last />
      </InsetGroup>
      <ThemedButton label="Open sheet" onPress={() => setOverlay('sheet')} />
      <ThemedButton label="Open dialog" variant="secondary" onPress={() => setOverlay('dialog')} />
      <ThemedButton label="Show toast" variant="quiet" onPress={() => setToast(true)} />
      <ThemedButton label="Disabled" onPress={noop} disabled />
      <ThemedButton label="Saving" onPress={noop} busy />
      {toast ? <Toast message="Saved" onDismiss={() => setToast(false)} /> : null}
      <EmptyState
        icon="users"
        title="No players yet"
        message="Add the players you want to track."
        action={{ label: 'New player', icon: 'plus', onPress: noop }}
      />
      <ErrorState
        title="The ladder could not be read"
        message="Could not reach the server."
        retry={{ label: 'Try again', onPress: noop }}
      />
      <LoadingState accessibilityLabel="Reading the ladder" rows={2} />
      <BottomBar
        accessibilityLabel="Sections"
        items={[
          { key: 'arena', label: 'Arena', icon: 'trophy' },
          { key: 'collection', label: 'Collection', icon: 'grid' },
          { key: 'upgrade', label: 'Upgrade', icon: 'up' },
        ]}
        selected={section}
        onSelect={setSection}
      />
      {overlay === 'sheet' ? (
        <Sheet
          title="Buy this piece"
          onClose={close}
          footer={<ThemedButton label="Buy" onPress={close} />}
        >
          <ThemedText>{statFormatter.exact(VALKROS.atk)}</ThemedText>
        </Sheet>
      ) : null}
      {overlay === 'dialog' ? (
        <Dialog
          title="Remove this player?"
          message="This cannot be undone."
          cancel={{ label: 'Keep', onPress: close }}
          confirm={{ label: 'Remove', onPress: close, destructive: true }}
        />
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ArenaText variant="labelSmall" tone="accent" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </ArenaText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: layout.screenGutter,
    gap: space[28],
    backgroundColor: color.backdrop,
  },
  section: { gap: space[10] },
  samples: { gap: space[10], paddingVertical: space[10] },
  sectionTitle: { letterSpacing: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
});
