/**
 * The player detail screen (ARCHITECTURE.md §1, "Player detail"): rank, name, combat power
 * shown twice, and two tabs — the raw stat book, and the comparison against your avatar. A
 * pushed screen: back and Edit in the bar, the name in the content (CHECKPOINT_7, Q3).
 *
 * The back affordance is a real control rather than decoration. Android's predictive back
 * is enabled for the whole app (`app.config.ts`), and a gesture that animates a screen away
 * while the only visible way out is a chevron that does something *else* is worse than
 * having no chevron at all — so this one resolves to the same destination the gesture does.
 */

import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AppBar,
  CompareLine,
  CountStepper,
  EmptyState,
  ErrorState,
  LoadingState,
  Notice,
  PushedScreen,
  PushedScroll,
  RecordText,
  StatLine,
  ThemedButton,
  ThemedText,
  UnderlineTabs,
  layout,
  space,
  useTheme,
} from '@/core/design-system';
import type { MatchDelta, MatchOutcome, PlayerId } from '@/core/model';

import {
  DETAIL_TABS,
  STATS_FOOTER,
  type HeadToHeadUi,
  type PlayerDetailTab,
  type PlayerDetailUiState,
  type PlayerHeaderUi,
  type StatRowUi,
  type VersusUi,
} from './playerDetailUiState';
import { playerStrings } from './strings';
import { usePlayerDetail } from './usePlayerDetail';

export interface PlayerDetailScreenProps {
  id: PlayerId;
}

export function PlayerDetailScreen({ id }: PlayerDetailScreenProps) {
  const { state, onEvent } = usePlayerDetail(id);
  const router = useRouter();

  // A deep link into this screen has no history behind it, so `back()` would leave the app
  // entirely. Replacing with the roster is what the visible chevron promises, and it keeps
  // the gesture and the button agreeing on where "back" goes.
  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const selectTab = useCallback(
    (tab: PlayerDetailTab) => onEvent({ type: 'selectTab', tab }),
    [onEvent],
  );
  const retry = useCallback(() => onEvent({ type: 'refresh' }), [onEvent]);
  const adjust = useCallback(
    (outcome: MatchOutcome, delta: MatchDelta) => onEvent({ type: 'adjustRecord', outcome, delta }),
    [onEvent],
  );

  const edit = useCallback(
    () => router.push({ pathname: '/player/edit/[id]', params: { id } }),
    [router, id],
  );

  return (
    <PushedScreen>
      <AppBar
        back={{
          accessibilityLabel: playerStrings.backToRosterA11y,
          onPress: goBack,
          testID: 'player-back',
        }}
        // Every player, synced or not: an edit to a synced row is pushed by the next sync,
        // so every device on the account has the same say over it (ADR-0036).
        trailing={
          state.kind === 'ready' ? (
            <ThemedButton
              label={playerStrings.edit}
              icon="edit"
              variant="quiet"
              onPress={edit}
              accessibilityLabel={playerStrings.editA11y}
              testID="player-edit"
            />
          ) : undefined
        }
      />
      <DetailBody
        state={state}
        onSelectTab={selectTab}
        onRetry={retry}
        onAdjust={adjust}
        onBack={goBack}
      />
    </PushedScreen>
  );
}

interface DetailBodyProps {
  state: PlayerDetailUiState;
  onSelectTab: (tab: PlayerDetailTab) => void;
  onRetry: () => void;
  onAdjust: (outcome: MatchOutcome, delta: MatchDelta) => void;
  onBack: () => void;
}

function DetailBody({ state, onSelectTab, onRetry, onAdjust, onBack }: DetailBodyProps) {
  switch (state.kind) {
    case 'loading':
      return (
        <View testID="player-loading">
          <LoadingState accessibilityLabel={playerStrings.loading} />
          {/* The skeleton already says this to a screen reader; the words are for the eye. */}
          <ThemedText
            variant="bodySmall"
            tone="muted"
            align="center"
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={styles.loadingWords}
          >
            {playerStrings.loading}
          </ThemedText>
        </View>
      );

    case 'notFound':
      return (
        <EmptyState
          testID="player-not-found"
          icon="users"
          title={playerStrings.notFoundTitle}
          message={playerStrings.notFoundBody}
          action={{
            label: playerStrings.backToRosterA11y,
            onPress: onBack,
            testID: 'player-not-found-back',
          }}
        />
      );

    case 'error':
      return (
        <ErrorState
          testID="player-error"
          title={playerStrings.errorTitle}
          message={state.message}
          retry={state.canRetry ? { label: playerStrings.tryAgain, onPress: onRetry } : undefined}
        />
      );

    case 'ready':
      return (
        <PushedScroll testID="player-detail">
          <DetailHeader header={state.header} />
          <View style={styles.tabs}>
            <UnderlineTabs
              tabs={DETAIL_TABS}
              selected={state.tab}
              onSelect={onSelectTab}
              accessibilityLabel={playerStrings.tabsA11y}
              testID="player-tabs"
            />
          </View>
          {state.tab === 'STATS' ? (
            <StatsTab stats={state.stats} />
          ) : (
            <VersusTab versus={state.versus} recordError={state.recordError} onAdjust={onAdjust} />
          )}
        </PushedScroll>
      );
  }
}

function DetailHeader({ header }: { header: PlayerHeaderUi }) {
  return (
    <View style={styles.header}>
      <ThemedText variant="label" tone="muted" testID="player-rank">
        {header.rankLabel}
      </ThemedText>
      <ThemedText variant="displayName" tone="primary" accessibilityRole="header">
        {header.name}
      </ThemedText>
      {header.identityLabel === null ? null : (
        <ThemedText variant="bodyCaption" tone="muted" testID="player-identity">
          {header.identityLabel}
        </ThemedText>
      )}
      <View
        accessible
        accessibilityLabel={playerStrings.combatPowerA11y(header.combatPowerExact)}
        style={styles.power}
      >
        <ThemedText variant="labelSmall" tone="muted">
          {playerStrings.combatPowerAbbr}
        </ThemedText>
        {/* The rounded figure large and the exact one small beside it, as on the ladder's viewer row
            (N6): one figure, one hierarchy. The exact value wraps under it when it must, so it is
            never capped. */}
        <ThemedText
          variant="numericHero"
          tone="accent"
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.powerHero}
          testID="player-power"
        >
          {header.combatPowerShort}
        </ThemedText>
        <ThemedText variant="numericSmall" tone="muted" testID="player-power-exact">
          {header.combatPowerExact}
        </ThemedText>
      </View>
    </View>
  );
}

function StatsTab({ stats }: { stats: readonly StatRowUi[] }) {
  return (
    <View testID="player-stats-tab">
      {stats.map((stat) => (
        <StatLine
          key={stat.key}
          label={stat.label}
          exact={stat.exact}
          short={stat.short}
          testID={`stat-${stat.key}`}
        />
      ))}
      <ThemedText variant="numericSmall" tone="muted" style={styles.caption}>
        {STATS_FOOTER}
      </ThemedText>
    </View>
  );
}

interface VersusTabProps {
  versus: VersusUi | null;
  recordError: string | null;
  onAdjust: (outcome: MatchOutcome, delta: MatchDelta) => void;
}

function VersusTab({ versus, recordError, onAdjust }: VersusTabProps) {
  const { color } = useTheme();
  if (versus === null) {
    // No avatar yet (open decision 3). The Stats tab beside this one is fully readable, so
    // this is a missing comparison rather than a broken screen.
    return (
      <View style={styles.noAvatar} testID="player-versus-tab">
        <ThemedText variant="titleMedium" tone="primary">
          {playerStrings.noAvatarTitle}
        </ThemedText>
        <ThemedText variant="body" tone="body">
          {playerStrings.noAvatarBody}
        </ThemedText>
      </View>
    );
  }

  return (
    <View testID="player-versus-tab">
      <View
        style={[styles.headToHead, { borderBottomColor: color.divider }]}
        testID="player-head-to-head"
      >
        <View style={styles.headToHeadWords}>
          <ThemedText variant="labelSmall" tone="muted">
            {playerStrings.headToHead}
          </ThemedText>
          <ThemedText variant="bodySmall" tone="body">
            {versus.headToHead.note}
          </ThemedText>
        </View>
        {versus.headToHead.record === null ? null : (
          <RecordText
            wins={versus.headToHead.record.wins}
            losses={versus.headToHead.record.losses}
          />
        )}
      </View>

      <RecordStepper headToHead={versus.headToHead} onAdjust={onAdjust} />

      {/*
        A step that changed nothing says so here, under the buttons that were pressed. The
        comparison is fine; one write was refused (ADR-0029).
      */}
      {recordError === null ? null : (
        <View style={styles.recordError}>
          <Notice text={recordError} tone="negative" live testID="player-record-error" />
        </View>
      )}

      {versus.rows.map((row) => (
        <CompareLine
          key={row.key}
          label={row.label}
          mine={row.mine}
          theirs={row.theirs}
          delta={row.delta}
          opponentAhead={row.opponentAhead}
          tied={row.tied}
          testID={`compare-${row.key}`}
        />
      ))}

      <ThemedText
        variant="numericSmall"
        tone="muted"
        style={styles.caption}
        testID="player-verdict"
      >
        {versus.verdict}
      </ThemedText>
    </View>
  );
}

/**
 * The record, editable in place (ADR-0029).
 *
 * The roster's swipe only ever adds, so this is the only screen where a match can come back
 * off — the undo ADR-0027 shipped without. Two rows rather than one, because "wins" and
 * "losses" are separate counts and a single control would have to invent a direction.
 */
function RecordStepper({
  headToHead,
  onAdjust,
}: {
  headToHead: HeadToHeadUi;
  onAdjust: (outcome: MatchOutcome, delta: MatchDelta) => void;
}) {
  // Absent on your own page. There is no record against yourself, so this is a control with
  // nothing to act on rather than one that would explain itself (ADR-0027).
  if (!headToHead.canAdjust) return null;

  const row = (outcome: MatchOutcome, label: string, value: number, canRemove: boolean) => {
    const noun = outcome === 'WIN' ? 'win' : 'loss';
    return (
      <CountStepper
        label={label}
        value={value}
        valueTestID={`record-count-${outcome}`}
        remove={{
          accessibilityLabel: playerStrings.removeA11y(noun),
          disabled: !canRemove,
          onPress: () => onAdjust(outcome, -1),
          testID: `record-remove-${outcome}`,
        }}
        add={{
          accessibilityLabel: playerStrings.addA11y(noun),
          onPress: () => onAdjust(outcome, 1),
          testID: `record-add-${outcome}`,
        }}
      />
    );
  };

  return (
    <View testID="record-stepper">
      {row('WIN', playerStrings.winsLabel, headToHead.record?.wins ?? 0, headToHead.canRemoveWin)}
      {row(
        'LOSS',
        playerStrings.lossesLabel,
        headToHead.record?.losses ?? 0,
        headToHead.canRemoveLoss,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWords: { paddingTop: space[14], paddingHorizontal: layout.screenGutter },
  header: { paddingHorizontal: layout.screenGutter, paddingTop: space[4], gap: space[4] },
  power: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space[10],
    rowGap: space[2],
    paddingTop: space[10],
  },
  powerHero: { flexShrink: 1 },
  tabs: { paddingTop: space[8] },
  caption: { paddingTop: space[12], paddingHorizontal: layout.screenGutter },
  noAvatar: { paddingTop: space[22], paddingHorizontal: layout.screenGutter, gap: space[6] },
  headToHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[10],
    paddingVertical: space[14],
    paddingHorizontal: layout.screenGutter,
    borderBottomWidth: 1,
  },
  headToHeadWords: { flexShrink: 1, gap: space[4] },
  recordError: { paddingTop: space[10], paddingHorizontal: layout.screenGutter },
});
