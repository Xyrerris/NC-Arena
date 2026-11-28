/**
 * Add a player, or edit one this device added (ADR-0020).
 *
 * The screen is one scroll view rather than a `FlashList`, and that is deliberate: the field count
 * is fixed, and a recycler that reuses a focused `TextInput` drops the keyboard mid-word — the same
 * reason `RosterScreen` keeps its search field out of the list header.
 *
 * Save is pinned above the keyboard and the bottom edge (CHECKPOINT_7, Q2). The one exception is
 * `/me`, while it carries a footer with fields of its own: a pinned "Save my stats" would sit on
 * the keyboard of somebody typing into one of those, so there it stays in the content.
 */

import { useRouter } from 'expo-router';
import { Fragment, useCallback, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  AppBar,
  Dialog,
  EmptyState,
  LoadingState,
  Notice,
  PinnedBar,
  PushedScreen,
  PushedScroll,
  STACK_FONT_SCALE,
  ThemedButton,
  ThemedField,
  ThemedText,
  layout,
  space,
} from '@/core/design-system';
import type { Player, PlayerDraftField } from '@/core/model';
import type { StatScanner } from '@/core/ocr';

import {
  PLAYER_FORM_FIELDS,
  SCAN_HINT,
  SCAN_LABEL,
  VIEWER_EYEBROW,
  submitLabel,
  type PlayerFormMode,
  type PlayerFormUiState,
  type StatScanUiState,
} from './playerFormUiState';
import { playerFormStrings } from './strings';
import { usePlayerForm } from './usePlayerForm';

export interface PlayerFormScreenProps {
  mode: PlayerFormMode;
  /**
   * Reopens the "who are you" list. Supplied only in `viewer` mode, by `ViewerScreen` —
   * the form itself holds no opinion about identity (ADR-0022).
   */
  onChangeViewer?: () => void;
  /**
   * Where "fill from screenshot" reads from. Omitted everywhere in the app — the hook
   * defaults to the device's picker and ML Kit — and supplied by tests, which is what lets
   * a scan be exercised without an emulator or a photo library (ADR-0024).
   */
  scanner?: StatScanner;
  /**
   * A block rendered at the end of every state this screen has. Supplied only in `viewer`
   * mode, by `/me`, and it carries the roster backup controls (ADR-0033) — the form itself
   * holds no opinion about files, exactly as it holds none about identity.
   */
  footer?: ReactNode;
}

export function PlayerFormScreen({ mode, onChangeViewer, scanner, footer }: PlayerFormScreenProps) {
  const router = useRouter();

  const leave = useCallback(() => {
    // Same rule the detail screen's back control follows: a deep link has no history behind it,
    // so `back()` would leave the app from a control labelled Cancel.
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  const onSaved = useCallback(
    (player: Player) => {
      // A new player opens on their own page — the roster is a long list and the row just
      // added is at the bottom of it. An edit returns where it came from.
      if (mode.kind === 'create') {
        router.replace({ pathname: '/player/[id]', params: { id: player.id } });
        return;
      }
      leave();
    },
    [leave, mode.kind, router],
  );

  // Not `leave()`: the screen behind an edit is that player's detail page, and returning to
  // it after a delete lands on the not-found state for a row the user just removed.
  const onDeleted = useCallback(() => router.replace('/'), [router]);

  const { state, onEvent } = usePlayerForm({ mode, onSaved, onDeleted, scanner });

  const change = useCallback(
    (field: PlayerDraftField, value: string) => onEvent({ type: 'change', field, value }),
    [onEvent],
  );
  const submit = useCallback(() => onEvent({ type: 'submit' }), [onEvent]);
  const scan = useCallback(() => onEvent({ type: 'scan' }), [onEvent]);

  const [confirming, setConfirming] = useState(false);

  return (
    <PushedScreen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {/*
          "Not you?" is in the bar, so it is reachable from every state this screen has —
          including the one where the chosen player has been deleted and there is no form.
        */}
        <AppBar
          leading={
            <ThemedButton
              label={playerFormStrings.cancel}
              variant="quiet"
              onPress={leave}
              accessibilityLabel={playerFormStrings.cancelA11y}
              testID="form-cancel"
            />
          }
          trailing={
            mode.kind === 'viewer' && onChangeViewer !== undefined ? (
              <ThemedButton
                label={playerFormStrings.notYou}
                variant="quiet"
                onPress={onChangeViewer}
                accessibilityLabel={playerFormStrings.notYouA11y}
                testID="form-change-viewer"
              />
            ) : undefined
          }
        />

        <FormBody
          state={state}
          onChange={change}
          onScan={scan}
          onSubmit={submit}
          onDelete={() => setConfirming(true)}
          onLeave={leave}
          footer={footer}
        />
      </KeyboardAvoidingView>

      {confirming ? (
        <Dialog
          testID="form-delete-dialog"
          title={playerFormStrings.confirmRemoveTitle}
          message={playerFormStrings.confirmRemoveBody}
          cancel={{
            label: playerFormStrings.confirmKeep,
            onPress: () => setConfirming(false),
            testID: 'form-delete-keep',
          }}
          confirm={{
            label: playerFormStrings.confirmRemove,
            destructive: true,
            onPress: () => {
              setConfirming(false);
              onEvent({ type: 'delete' });
            },
            testID: 'form-delete-confirm',
          }}
        />
      ) : null}
    </PushedScreen>
  );
}

interface FormBodyProps {
  state: PlayerFormUiState;
  onChange: (field: PlayerDraftField, value: string) => void;
  onScan: () => void;
  onSubmit: () => void;
  onDelete: () => void;
  onLeave: () => void;
  footer?: ReactNode;
}

function FormBody({ state, onChange, onScan, onSubmit, onDelete, onLeave, footer }: FormBodyProps) {
  const { fontScale } = useWindowDimensions();

  switch (state.kind) {
    case 'loading':
      return (
        <PushedScroll testID="form-loading">
          <LoadingState accessibilityLabel={playerFormStrings.loading} />
          <View style={styles.content}>
            <ThemedText variant="bodySmall" tone="muted" align="center">
              {playerFormStrings.loading}
            </ThemedText>
          </View>
          {footer}
        </PushedScroll>
      );

    case 'unavailable':
      return (
        <PushedScroll testID="form-unavailable">
          <EmptyState
            inline
            icon="users"
            title={playerFormStrings.unavailableTitle}
            message={state.message}
            action={{ label: playerFormStrings.backToRoster, onPress: onLeave }}
          />
          {footer}
        </PushedScroll>
      );

    case 'ready': {
      const pinned = footer === undefined;
      const save = (
        <>
          {/*
            With the button, because it describes what *this button* is about to do — and the
            user can still change the name or the code, which is what makes saying it
            beforehand worth anything (ADR-0031).
          */}
          {state.importNotice === null ? null : (
            <Notice
              text={state.importNotice.message}
              tone="accent"
              live
              testID="form-import-notice"
            />
          )}
          <ThemedButton
            label={submitLabel(state.mode, state.importNotice)}
            onPress={onSubmit}
            busy={state.isSaving}
            testID="form-submit"
          />
        </>
      );

      return (
        <>
          <PushedScroll pinned={pinned} testID="player-form">
            <View style={styles.content}>
              <View style={styles.titleBlock}>
                {/*
                  Whose stats these are, above the name they belong to. The screen is reached
                  from a control that says "update my stats", so the name on its own would leave
                  the user with no way to notice the app has the wrong player as their avatar.
                */}
                {state.mode.kind === 'viewer' ? (
                  <ThemedText variant="labelSmall" tone="strong">
                    {VIEWER_EYEBROW}
                  </ThemedText>
                ) : null}
                <ThemedText variant="displaySmall" tone="primary" accessibilityRole="header">
                  {state.title}
                </ThemedText>
              </View>

              {/*
                Above the fields rather than beside Save, because it fills them: a control that
                rewrites nine inputs belongs where the user can see what it changed.
              */}
              <ScanBlock state={state.scan} onScan={onScan} />

              {state.message === null ? null : (
                <Notice text={state.message} tone="negative" live testID="form-message" />
              )}

              {PLAYER_FORM_FIELDS.map((spec, index) => (
                <Fragment key={spec.field}>
                  {spec.section === undefined ? null : (
                    <ThemedText
                      variant="label"
                      tone="muted"
                      accessibilityRole="header"
                      style={styles.section}
                    >
                      {spec.section}
                    </ThemedText>
                  )}
                  <ThemedField
                    label={spec.label}
                    value={state.values[spec.field]}
                    onChangeText={(next) => onChange(spec.field, next)}
                    error={state.errors[spec.field] ?? null}
                    hint={spec.hint}
                    hintOnFocus={spec.hintOnFocus}
                    // `numeric` rather than `number-pad`: a stat is a whole number, and this is
                    // the keyboard every Android device actually has.
                    keyboardType={spec.numeric ? 'numeric' : 'default'}
                    autoCapitalize={spec.numeric ? 'none' : 'words'}
                    maxLength={spec.maxLength}
                    numeric={spec.numeric}
                    autoFocus={index === 0 && state.mode.kind === 'create'}
                    placeholder={spec.numeric ? '0' : undefined}
                    testID={`form-field-${spec.field}`}
                  />
                </Fragment>
              ))}

              {/* In the content, the button takes the width by the same rule as in the bar. */}
              {pinned ? null : (
                <View style={[styles.save, fontScale < STACK_FONT_SCALE && styles.hugging]}>
                  {save}
                </View>
              )}

              {state.canDelete ? (
                <View style={styles.remove}>
                  <ThemedButton
                    label={playerFormStrings.removePlayer}
                    variant="danger"
                    onPress={onDelete}
                    accessibilityLabel={playerFormStrings.removePlayerA11y}
                    testID="form-delete"
                  />
                </View>
              ) : null}
            </View>
            {/* Outside the gutter: the blocks in it pad themselves. */}
            {footer}
          </PushedScroll>
          {pinned ? <PinnedBar testID="form-pinned">{save}</PinnedBar> : null}
        </>
      );
    }
  }
}

/**
 * The screenshot import (ADR-0024).
 *
 * What the control does, deleting included, stays written under it before and after the press
 * (ADR-0026). The result is a sentence: a partial scan and a complete one look identical in the
 * form, so the only way the user learns that SPD was missed is being told what still needs typing.
 */
function ScanBlock({ state, onScan }: { state: StatScanUiState; onScan: () => void }) {
  return (
    <View style={styles.scan} testID="form-scan">
      <ThemedButton
        label={SCAN_LABEL}
        variant="secondary"
        icon="image"
        onPress={onScan}
        busy={state.kind === 'scanning'}
        accessibilityLabel={playerFormStrings.scanA11y}
        testID="form-scan-button"
      />
      <ThemedText variant="bodySmall" tone="muted">
        {SCAN_HINT}
      </ThemedText>
      {state.kind === 'applied' ? (
        <Notice text={state.note} tone="accent" live testID="form-scan-note" />
      ) : state.kind === 'failed' ? (
        <Notice text={state.message} tone="negative" live testID="form-scan-error" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: layout.screenGutter, gap: space[14] },
  titleBlock: { gap: space[4], paddingTop: space[2] },
  scan: { gap: space[6] },
  section: { paddingTop: space[8] },
  save: { gap: space[8], paddingTop: space[6] },
  hugging: { alignItems: 'flex-start' },
  // A text action pads itself: pulled back so its words line up with the fields.
  remove: { alignItems: 'flex-start', marginLeft: -space[12] },
});
