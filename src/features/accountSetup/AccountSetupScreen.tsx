/**
 * The setup gate — the screen that stands in front of the roster until this device is paired
 * to an account (ADR-0035, decision 2; the owner's decision 3 in HANDOFF.md).
 *
 * It is the first thing a new install shows when a backend is configured, and it has two
 * faces. The first asks for a recovery code: filled in, this device joins a roster that
 * already exists; left empty, a new one is minted. The second shows what minting produced,
 * and it is the only time either secret is ever displayed — the server keeps only their
 * hashes, so there is no second chance and no "email it to me".
 *
 * That second face is why the gate does not close itself. The key is stored the instant the
 * account exists, so `needsAccount` goes false while the recovery code is still on screen;
 * a gate that watched it would swap the roster in over the one thing the user must not miss.
 * The way out is the button below the code, and nothing else.
 *
 * A `ScrollView` rather than a `View`, because every word here matters and at 200 % font
 * scale — which is what jest-expo renders at, and what the Phase 6 gate checks — the warning
 * alone is taller than a phone.
 */

import { useEffect } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import {
  PushedScreen,
  PushedScroll,
  StatusLine,
  ThemedButton,
  ThemedField,
  ThemedText,
  layout,
  radius,
  space,
  useTheme,
} from '@/core/design-system';

import {
  API_KEY_LABEL,
  API_KEY_NOTE,
  CODE_HINT,
  CODE_LABEL,
  CONTINUE_LABEL,
  INTRO,
  RECOVERY_CODE_LABEL,
  SECRETS_TITLE,
  SECRETS_WARNING,
  SKIP_HINT,
  SKIP_LABEL,
  TITLE,
} from './accountSetupUiState';
import { useAccountSetup } from './useAccountSetup';

export interface AccountSetupScreenProps {
  /**
   * Called when this device is paired and the user has finished with whatever was on screen.
   * The route decides what that leads to — here it only means "the gate may close".
   */
  onDone: () => void;
}

export function AccountSetupScreen({ onDone }: AccountSetupScreenProps) {
  const { state, code, onChangeCode, actionLabel, onSubmit, onContinue, onSkip } = useAccountSetup({
    onDone,
  });

  // While the secrets are up, Android's back button does nothing. On the gate it would close
  // the app, and on `/account` it would pop the route — either way over the only time the
  // recovery code is ever shown, with the key already stored so nothing brings the screen
  // back. "I have written it down" stays the one way out.
  const showingSecrets = state.kind === 'created';
  useEffect(() => {
    if (!showingSecrets) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, [showingSecrets]);

  // No bar and no pinned action: the gate stands in front of the app (CHECKPOINT_7 §9, Q2), so its
  // one filled button scrolls with the text, at the full width, as the figure draws it.
  return (
    <PushedScreen>
      <PushedScroll testID="account-setup">
        <View style={styles.content}>
          {state.kind === 'created' ? (
            <Secrets
              apiKey={state.apiKey}
              recoveryCode={state.recoveryCode}
              onContinue={onContinue}
            />
          ) : (
            <Ask
              code={code}
              onChangeCode={onChangeCode}
              actionLabel={actionLabel}
              onSubmit={onSubmit}
              onSkip={onSkip}
              busy={state.kind === 'working'}
              error={state.kind === 'asking' ? state.error : null}
            />
          )}
        </View>
      </PushedScroll>
    </PushedScreen>
  );
}

interface AskProps {
  code: string;
  onChangeCode: (next: string) => void;
  actionLabel: string;
  onSubmit: () => void;
  onSkip: () => void;
  busy: boolean;
  error: string | null;
}

function Ask({ code, onChangeCode, actionLabel, onSubmit, onSkip, busy, error }: AskProps) {
  return (
    <>
      <ThemedText variant="displaySmall" tone="primary">
        {TITLE}
      </ThemedText>
      <ThemedText variant="bodyMessage" tone="body">
        {INTRO}
      </ThemedText>

      {/* The code is base64url: `ThemedField` turns capitalising and correcting off, which is what
          this field needs and the name field does not. The hint stays visible, because it explains
          the choice between an empty field and a filled one. */}
      <ThemedField
        label={CODE_LABEL}
        value={code}
        onChangeText={onChangeCode}
        hint={CODE_HINT}
        numeric
        testID="account-setup-code"
      />

      {error === null ? null : (
        <StatusLine kind="negative" testID="account-setup-error">
          {error}
        </StatusLine>
      )}

      {/* While it works the label stays and a spinner sits over it, and the press is blocked. */}
      <ThemedButton
        label={actionLabel}
        onPress={onSubmit}
        busy={busy}
        testID="account-setup-submit"
      />
      <ThemedButton
        label={SKIP_LABEL}
        variant="secondary"
        onPress={onSkip}
        disabled={busy}
        testID="account-setup-skip"
      />
      <ThemedText variant="bodySmall" tone="muted">
        {SKIP_HINT}
      </ThemedText>
    </>
  );
}

interface SecretsProps {
  apiKey: string;
  recoveryCode: string;
  onContinue: () => void;
}

function Secrets({ apiKey, recoveryCode, onContinue }: SecretsProps) {
  return (
    <>
      <ThemedText variant="displaySmall" tone="primary">
        {SECRETS_TITLE}
      </ThemedText>
      <StatusLine kind="negative" testID="account-setup-warning">
        {SECRETS_WARNING}
      </StatusLine>

      <Secret label={RECOVERY_CODE_LABEL} value={recoveryCode} testID="account-setup-recovery" />
      <Secret label={API_KEY_LABEL} value={apiKey} note={API_KEY_NOTE} testID="account-setup-key" />

      <ThemedButton label={CONTINUE_LABEL} onPress={onContinue} testID="account-setup-continue" />
    </>
  );
}

interface SecretProps {
  label: string;
  value: string;
  note?: string;
  testID: string;
}

function Secret({ label, value, note, testID }: SecretProps) {
  const { color } = useTheme();
  return (
    <View style={styles.secret}>
      <ThemedText variant="label" tone="strong">
        {label}
      </ThemedText>
      <View style={[styles.box, { borderColor: color.border, backgroundColor: color.raised }]}>
        <ThemedText
          variant="numericSmall"
          tone="primary"
          // Selectable so the code can be copied rather than transcribed by eye. It is 43
          // base64url characters and a single wrong one is indistinguishable from a wrong
          // code at the other end. It wraps and is never cut.
          selectable
          testID={testID}
        >
          {value}
        </ThemedText>
      </View>
      {note === undefined ? null : (
        <ThemedText variant="bodySmall" tone="muted">
          {note}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[26],
    gap: space[16],
  },
  secret: { gap: space[6] },
  box: {
    padding: space[12],
    borderRadius: radius.sm,
    borderWidth: 1,
  },
});
