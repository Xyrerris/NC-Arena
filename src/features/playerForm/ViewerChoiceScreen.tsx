/**
 * "Who are you?" — the half of the viewer screen that answers *which* player you are
 * (ADR-0022).
 *
 * It picks from rows that already exist and offers no name field, because inventing a
 * player here would answer open decision 3 twice over: once as an identity, once as a
 * roster entry nobody asked for. An empty roster is therefore sent to the add-player form
 * rather than being given a shortcut of its own.
 *
 * A `FlashList` rather than a `ScrollView` for the same reason the roster uses one — this
 * is the roster, filtered by nothing.
 */

import { FlashList } from '@shopify/flash-list';
import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppBar,
  EmptyState,
  ErrorState,
  Icon,
  ListRow,
  LoadingState,
  Notice,
  PushedScreen,
  PushedScroll,
  ThemedButton,
  ThemedText,
  layout,
  space,
} from '@/core/design-system';
import type { PlayerId } from '@/core/model';

import { playerFormStrings } from './strings';
import { useViewerChoice } from './useViewerChoice';
import {
  candidateLabel,
  type ViewerCandidateUi,
  type ViewerChoiceUiState,
} from './viewerChoiceUiState';

export interface ViewerChoiceScreenProps {
  /** Called once a player has been stored as the viewer. */
  onChosen: () => void;
  /** Leaves without choosing. Absent when there is no viewer to fall back to. */
  onCancel?: () => void;
  onAddPlayer: () => void;
  /**
   * Rendered at the end of every state this screen has. It carries the roster backup
   * controls (ADR-0033), and the state that needs them most is `empty`: a phone with nothing
   * to pick from is a phone that has just been wiped.
   */
  footer?: ReactNode;
}

export function ViewerChoiceScreen({
  onChosen,
  onCancel,
  onAddPlayer,
  footer,
}: ViewerChoiceScreenProps) {
  const { state, onChoose } = useViewerChoice({ onChosen });

  return (
    <PushedScreen>
      <AppBar
        leading={
          onCancel === undefined ? undefined : (
            <ThemedButton
              label={playerFormStrings.cancel}
              variant="quiet"
              onPress={onCancel}
              accessibilityLabel={playerFormStrings.cancelChoiceA11y}
              testID="viewer-choice-cancel"
            />
          )
        }
      />

      <ChoiceBody state={state} onChoose={onChoose} onAddPlayer={onAddPlayer} footer={footer} />
    </PushedScreen>
  );
}

/** The question and what answering it does. It scrolls away with what is under it. */
function Intro() {
  return (
    <View style={styles.intro}>
      <ThemedText variant="displaySmall" tone="primary" accessibilityRole="header">
        {playerFormStrings.whoAreYou}
      </ThemedText>
      <ThemedText variant="bodyMessage" tone="body">
        {playerFormStrings.whoAreYouBody}
      </ThemedText>
    </View>
  );
}

interface ChoiceBodyProps {
  state: ViewerChoiceUiState;
  onChoose: (id: PlayerId) => void;
  onAddPlayer: () => void;
  footer?: ReactNode;
}

function ChoiceBody({ state, onChoose, onAddPlayer, footer }: ChoiceBodyProps) {
  const insets = useSafeAreaInsets();

  switch (state.kind) {
    case 'loading':
      return (
        <PushedScroll testID="viewer-choice-loading">
          <Intro />
          <LoadingState accessibilityLabel={playerFormStrings.choiceLoading} />
          {/* The skeleton already says this to a screen reader; the words are for the eye. */}
          <ThemedText
            variant="bodySmall"
            tone="muted"
            align="center"
            style={styles.caption}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {playerFormStrings.choiceLoading}
          </ThemedText>
          {footer}
        </PushedScroll>
      );

    case 'error':
      return (
        <PushedScroll testID="viewer-choice-error">
          <Intro />
          <ErrorState inline title={playerFormStrings.choiceErrorTitle} message={state.message} />
          {footer}
        </PushedScroll>
      );

    case 'empty':
      return (
        <PushedScroll testID="viewer-choice-empty">
          <Intro />
          <EmptyState
            inline
            icon="users"
            title={playerFormStrings.nobodyTitle}
            message={playerFormStrings.nobodyBody}
            action={{
              label: playerFormStrings.addPlayerButton,
              icon: 'plus',
              primary: true,
              onPress: onAddPlayer,
              accessibilityLabel: playerFormStrings.addPlayerA11y,
              testID: 'viewer-choice-add-player',
            }}
          />
          {footer}
        </PushedScroll>
      );

    case 'ready':
      return (
        <>
          {/* Over the list rather than in it: the refused row may be a long way down. */}
          {state.message === null ? null : (
            <View style={styles.message}>
              <Notice text={state.message} tone="negative" live testID="viewer-choice-message" />
            </View>
          )}
          <FlashList
            data={state.candidates}
            keyExtractor={(candidate) => candidate.id}
            renderItem={({ item }) => <CandidateRow candidate={item} onPress={onChoose} />}
            contentContainerStyle={{ paddingBottom: space[40] + insets.bottom }}
            // The footer has fields: a tap on one of its buttons must not only close the keyboard.
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={<Intro />}
            // The list owns the remaining height, so the block goes inside it rather than
            // under it — under it, the two would compete for the same space at 200 % scale.
            ListFooterComponent={footer === undefined ? undefined : <>{footer}</>}
            testID="viewer-choice-list"
          />
        </>
      );
  }
}

const CandidateRow = memo(function CandidateRow({
  candidate,
  onPress,
}: {
  candidate: ViewerCandidateUi;
  onPress: (id: PlayerId) => void;
}) {
  return (
    <ListRow
      accessibilityLabel={candidateLabel(candidate)}
      onPress={() => onPress(candidate.id)}
      // A selected control, not merely a tinted one: the row says so to a screen reader too.
      selected={candidate.isCurrent}
      testID={`viewer-choice-row-${candidate.id}`}
      title={candidate.name}
      leading={
        <ThemedText variant="displayRank" tone="accent">
          {candidate.rankLabel}
        </ThemedText>
      }
      subtitle={
        <ThemedText variant="numericSmall" tone="muted">
          {playerFormStrings.combatPower(candidate.combatPowerExact)}
        </ThemedText>
      }
      trailing={
        candidate.isCurrent ? (
          <View style={styles.tag}>
            <Icon name="check" tone="accent" size={space[16]} />
            <ThemedText variant="labelSmall" tone="primary">
              {playerFormStrings.thisIsYou}
            </ThemedText>
          </View>
        ) : undefined
      }
    />
  );
});

const styles = StyleSheet.create({
  intro: {
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[2],
    paddingBottom: space[10],
    gap: space[8],
  },
  message: { paddingHorizontal: layout.screenGutter, paddingVertical: space[8] },
  caption: { paddingHorizontal: layout.screenGutter, paddingVertical: space[12] },
  tag: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
});
