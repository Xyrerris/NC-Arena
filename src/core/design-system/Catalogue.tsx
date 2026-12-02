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
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { statFormatter } from '../common';
import { AppBar } from './AppBar';
import { ArenaButton } from './ArenaButton';
import { BottomBar } from './BottomBar';
import { CompareLine } from './CompareLine';
import { CountStepper } from './CountStepper';
import { NavRow } from './NavRow';
import { PinnedBar } from './PinnedBar';
import { StatLine } from './StatLine';
import { Dialog } from './Dialog';
import { FilterChip } from './FilterChip';
import { InsetGroup } from './InsetGroup';
import { ListRow } from './ListRow';
import { Meter } from './Meter';
import { Notice } from './Notice';
import { RecordText } from './RecordText';
import { SearchInput } from './SearchInput';
import { SelectableRow } from './SelectableRow';
import { SelectedBlock } from './SelectedBlock';
import { SelectionBar } from './SelectionBar';
import { PageSection } from './PageSection';
import { Sheet, SheetActions, SheetFooter } from './Sheet';
import { EmptyState, ErrorState, LoadingState } from './StateViews';
import { StatusLine } from './StatusLine';
import { ThemedButton } from './ThemedButton';
import { ThemedField } from './ThemedField';
import { ThemedText } from './ThemedText';
import type { SchemeName } from './themes';
import { Toast } from './Toast';
import { UnderlineTabs } from './UnderlineTabs';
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
type SectionView = 'collections' | 'items' | 'offers';

/** The widest sets the screens draw: three tab labels and six slot chips. */
const VIEWS = [
  { value: 'collections', label: 'Collections' },
  { value: 'items', label: 'Items' },
  { value: 'offers', label: 'Offers' },
] as const;
const SLOT_CHIPS = ['All slots', 'Weapon', 'Armor', 'Belt', 'Necklace', 'Ring'];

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
  const [overlay, setOverlay] = useState<'sheet' | 'pinned' | 'dialog' | null>(null);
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
      <ThemedButton
        label="Open sheet, action pinned by its body"
        variant="secondary"
        onPress={() => setOverlay('pinned')}
      />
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
      <ListSamples />
      {/* No insets here: the sample is not at the bottom of the screen. */}
      <SafeAreaInsetsContext.Provider value={null}>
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
      </SafeAreaInsetsContext.Provider>
      {overlay === 'sheet' ? (
        <Sheet
          title="Buy this piece"
          onClose={close}
          footer={<ThemedButton label="Buy" onPress={close} />}
        >
          <ThemedText>{statFormatter.exact(VALKROS.atk)}</ThemedText>
        </Sheet>
      ) : null}
      {overlay === 'pinned' ? (
        <Sheet title="Before buying" onClose={close} close={{ label: 'Close' }}>
          <ThemedText>{statFormatter.exact(VALKROS.atk)}</ThemedText>
          <SheetFooter>
            <SheetActions
              primary={<ThemedButton label="Buy for real (1,200 NCG)" onPress={close} />}
              way={<ThemedButton label="Back" variant="quiet" onPress={close} />}
            />
          </SheetFooter>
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

/** What the section screens are made of: controls, rows, notices and the selection bar. */
function ListSamples() {
  const [view, setView] = useState<SectionView>('collections');
  const [slot, setSlot] = useState('All slots');
  const [picked, setPicked] = useState(true);
  const [search, setSearch] = useState('');
  const [ceiling, setCeiling] = useState('');
  const noop = () => undefined;

  return (
    <View style={styles.samples}>
      <UnderlineTabs
        tabs={VIEWS}
        selected={view}
        onSelect={setView}
        accessibilityLabel="Views"
        testID="catalogue-underline-tabs"
      />
      <View style={styles.gutter}>
        <SearchInput value={search} onChangeText={setSearch} />
      </View>
      <View style={[styles.chips, styles.gutter]}>
        {SLOT_CHIPS.map((label) => (
          <FilterChip
            key={label}
            label={label}
            selected={slot === label}
            onPress={() => setSlot(label)}
          />
        ))}
      </View>
      <View style={[styles.samples, styles.gutter]}>
        <ThemedField
          label="Grade 9 ceiling, NCG per Gexp"
          value={ceiling}
          onChangeText={setCeiling}
          placeholder="8,46"
          hint="Now 8,46. Leave empty for the default."
          numeric
        />
        <ThemedField label="Name" value="" onChangeText={noop} error="A player needs a name." />
        <PageSection
          first
          label="Keystore"
          caption="Paste the file so the app can check that it is yours."
        >
          <ThemedField label="Keystore text" value="" onChangeText={noop} multiline />
          <ThemedField label="Passphrase" value="secret" onChangeText={noop} secret />
          <StatusLine kind="accent">Saved. It is still locked.</StatusLine>
          <StatusLine kind="negative">Wrong passphrase, or the keystore was changed.</StatusLine>
        </PageSection>
        <PageSection
          alert
          label="Purchases not settled"
          caption="Only clear one if you are sure."
        />
        <Meter fraction={0.52} accessibilityLabel="490 of 942 collections unlocked" />
        <Notice text="Reading the market: 56 of 78 items…" tone="accent" />
        <Notice
          text="3 items could not be read."
          tone="negative"
          action={{ label: 'Retry failed', onPress: noop }}
        />
        <View style={styles.chips}>
          <RecordText wins={8} losses={2} />
          <RecordText wins={2} losses={8} />
          <RecordText wins={0} losses={0} />
        </View>
      </View>
      <View>
        <StatLine
          label="DEF"
          exact={statFormatter.exact(Number.MAX_SAFE_INTEGER)}
          short={statFormatter.short(Number.MAX_SAFE_INTEGER, 'BILLIONS')}
        />
        <CompareLine
          label="ATK"
          mine={{ exact: '1.184.530.912', short: '1,18 B', fraction: 0.49 }}
          theirs={{ exact: '2.418.904.113', short: '2,42 B', fraction: 1 }}
          delta="+104,2%"
          opponentAhead
        />
        <CountStepper
          label="Wins"
          value={0}
          remove={{ accessibilityLabel: 'Remove one', onPress: noop, disabled: true }}
          add={{ accessibilityLabel: 'Add one', onPress: noop }}
        />
        <AppBar
          leading={<ThemedButton label="Cancel" variant="quiet" onPress={noop} />}
          trailing={<ThemedButton label="Not you?" variant="quiet" onPress={noop} />}
        />
        <NavRow title="Roster backup" summary="No players yet" onPress={() => undefined} />
        <NavRow
          title="Keystore and purchases"
          summary="Real purchases: ON"
          alert
          onPress={() => undefined}
        />
        <PinnedBar>
          <ThemedButton label="Save my stats" onPress={noop} />
        </PinnedBar>
      </View>
      <SelectedBlock>
        <ListRow title="Valkros" eyebrow="Your avatar" subtitle="1842 pts" last />
        <View style={[styles.chips, styles.gutter]}>
          <ThemedButton label="Update my stats" icon="refresh" variant="quiet" onPress={noop} />
        </View>
      </SelectedBlock>
      <SelectableRow
        title="Warrior's Necklace +0 · Normal"
        price="10 NCG (free raise to +2)"
        lines={[
          { text: 'helps 1 collection · bought as +0 · CP 7.564 · seller 0x634C…55Aa' },
          { text: 'bargain', tone: 'primary' },
        ]}
        accessibilityLabel="Review this purchase"
        onPress={noop}
        toggle={{
          label: picked ? 'Selected' : 'Select',
          accessibilityLabel: 'Select this offer',
          selected: picked,
          onPress: () => setPicked((now) => !now),
        }}
      />
      <SelectionBar
        confirm={{ label: 'Buy the selection', accessibilityLabel: 'Buy', onPress: noop }}
        clear={{ label: 'Clear', accessibilityLabel: 'Clear', onPress: noop }}
      >
        <ThemedText variant="titleMedium" tone="primary">
          12 offers selected · 14.200 NCG
        </ThemedText>
        <ThemedText variant="bodySmall" tone="muted">
          39 units in all
        </ThemedText>
        <ThemedText variant="bodySmall">You hold 50.265,03 NCG</ThemedText>
        <ThemedText variant="bodySmall" tone="negative">
          1.200 NCG short of the price
        </ThemedText>
        <ThemedText variant="bodySmall">
          Plus 320 NCG still to spend raising the pieces after buying them.
        </ThemedText>
        <ThemedText variant="bodySmall" tone="muted">
          Asking prices, read a little while ago. Nothing is bought from here.
        </ThemedText>
      </SelectionBar>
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
  gutter: { paddingHorizontal: layout.screenGutter },
  sectionTitle: { letterSpacing: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
});
