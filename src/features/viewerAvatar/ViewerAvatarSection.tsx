/**
 * The body of `/you/avatar`, where the user says which Nine Chronicles avatar they play (ADR-0044).
 *
 * It carries no scaffold and no heading: the page's title says what it is. While nobody is "you" it says so and offers
 * the choice, because the avatar belongs to the viewer and there is nobody to attach it to.
 */

import { StyleSheet, View } from 'react-native';

import { useIsPaired } from '@/core/data';
import {
  FilterChip,
  PageSection,
  Sheet,
  SheetActions,
  StatusLine,
  ThemedButton,
  ThemedField,
  ThemedText,
  space,
} from '@/core/design-system';

import {
  ADDRESS_HINT,
  ADDRESS_LABEL,
  ADDRESS_PLACEHOLDER,
  CANCEL_LABEL,
  CHECKING_NOTE,
  CHECKING_TITLE,
  CHOOSE_VIEWER_LABEL,
  CONFIRM_LABEL,
  CONFIRM_QUESTION,
  NO_VIEWER_ERROR,
  NO_VIEWER_HINT,
  PLANET_CHOICES,
  PLANET_LABEL,
  SAVED_LOCAL_NOTE,
  SAVED_NOTE,
  SAVE_LABEL,
  SAVE_UNCHECKED_LABEL,
  SECTION_HINT,
  SHEET_CLOSE_LABEL,
  UNCHECKED_CANCEL_LABEL,
  UNCHECKED_TITLE,
  describeAvatar,
  describeIdentity,
} from './viewerAvatarUiState';
import { useViewerAvatarForm } from './useViewerAvatarForm';

export interface ViewerAvatarSectionProps {
  /** Opens "who are you". The route supplies it: choosing is not this feature's. */
  onChooseViewer: () => void;
}

export function ViewerAvatarSection({ onChooseViewer }: ViewerAvatarSectionProps) {
  const form = useViewerAvatarForm();
  const paired = useIsPaired();
  if (!form.hasViewer) {
    return (
      <PageSection first caption={NO_VIEWER_HINT} testID="viewer-avatar-nobody">
        <ThemedText variant="bodyMessage" tone="strong">
          {NO_VIEWER_ERROR}
        </ThemedText>
        <View style={styles.action}>
          <ThemedButton
            label={CHOOSE_VIEWER_LABEL}
            onPress={onChooseViewer}
            testID="viewer-avatar-choose"
          />
        </View>
      </PageSection>
    );
  }

  const { state } = form;
  return (
    <PageSection first caption={SECTION_HINT} testID="viewer-avatar">
      {form.avatar !== null ? (
        <ThemedText variant="bodyMedium" tone="strong" testID="viewer-avatar-current">
          {describeAvatar(form.avatar)}
        </ThemedText>
      ) : null}

      <View style={styles.planets}>
        {PLANET_CHOICES.map((planet) => (
          <FilterChip
            key={planet}
            label={PLANET_LABEL[planet]}
            selected={form.planet === planet}
            onPress={() => form.onPlanet(planet)}
            testID={`viewer-avatar-planet-${planet}`}
          />
        ))}
      </View>

      <ThemedField
        label={ADDRESS_LABEL}
        value={form.address}
        onChangeText={form.onAddress}
        error={form.addressError}
        hint={ADDRESS_HINT}
        placeholder={ADDRESS_PLACEHOLDER}
        numeric
        testID="viewer-avatar-address"
      />

      {/* The page's one filled action. The lookup's question and answers open in a sheet, whose
          own pinned action is the one filled button while it is up. */}
      <View style={styles.action}>
        <ThemedButton
          label={SAVE_LABEL}
          busy={state.kind === 'checking'}
          onPress={form.onSave}
          testID="viewer-avatar-save"
        />
      </View>

      {state.kind === 'checking' ||
      state.kind === 'confirm' ||
      state.kind === 'unchecked' ||
      state.kind === 'notFound' ? (
        // One sheet for the whole lookup, so it does not remount between the question and its answer.
        // Every way out (scrim, back, Close, Change, Cancel) drops the lookup and keeps the field.
        <Sheet
          title={
            state.kind === 'confirm'
              ? CONFIRM_QUESTION
              : state.kind === 'unchecked'
                ? UNCHECKED_TITLE
                : CHECKING_TITLE
          }
          onClose={form.onCancel}
          testID={state.kind === 'confirm' ? 'viewer-avatar-confirm' : 'viewer-avatar-sheet'}
          {...(state.kind === 'confirm'
            ? {
                footer: (
                  <SheetActions
                    primary={
                      <ThemedButton
                        label={CONFIRM_LABEL}
                        onPress={form.onConfirm}
                        testID="viewer-avatar-confirm-yes"
                      />
                    }
                    way={
                      <ThemedButton
                        label={CANCEL_LABEL}
                        variant="quiet"
                        onPress={form.onCancel}
                        testID="viewer-avatar-confirm-no"
                      />
                    }
                  />
                ),
              }
            : state.kind === 'unchecked'
              ? {
                  // No filled action: nothing here is the recommended path.
                  footer: (
                    <SheetActions
                      stretch={false}
                      primary={
                        <ThemedButton
                          label={SAVE_UNCHECKED_LABEL}
                          variant="secondary"
                          onPress={form.onSaveUnchecked}
                          testID="viewer-avatar-save-unchecked"
                        />
                      }
                      way={
                        <ThemedButton
                          label={UNCHECKED_CANCEL_LABEL}
                          variant="quiet"
                          onPress={form.onCancel}
                          testID="viewer-avatar-unchecked-cancel"
                        />
                      }
                    />
                  ),
                }
              : {
                  close: { label: SHEET_CLOSE_LABEL, testID: 'viewer-avatar-sheet-close' },
                })}
        >
          {state.kind === 'checking' ? (
            <StatusLine live testID="viewer-avatar-checking">
              {CHECKING_NOTE}
            </StatusLine>
          ) : state.kind === 'confirm' ? (
            <ThemedText variant="bodyMedium" tone="strong" testID="viewer-avatar-identity">
              {describeIdentity(state.identity)}
            </ThemedText>
          ) : state.kind === 'unchecked' ? (
            <StatusLine testID="viewer-avatar-unchecked">{state.message}</StatusLine>
          ) : (
            <StatusLine kind="negative" live testID="viewer-avatar-error">
              {state.message}
            </StatusLine>
          )}
        </Sheet>
      ) : null}

      {state.kind === 'saved' ? (
        <StatusLine kind="accent" live testID="viewer-avatar-note">
          {paired ? SAVED_NOTE : SAVED_LOCAL_NOTE}
        </StatusLine>
      ) : state.kind === 'failed' ? (
        <StatusLine kind="negative" live testID="viewer-avatar-error">
          {state.message}
        </StatusLine>
      ) : null}
    </PageSection>
  );
}

const styles = StyleSheet.create({
  confirm: { gap: space[8] },
  // Wraps rather than shrinks, like every other row of controls: at 200 % font scale two
  // labels cannot share a line, and a squeezed chip is a clipped label.
  planets: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[8] },
  // Hugs its label instead of stretching across the page (as the form's Save does).
  action: { alignItems: 'flex-start' },
});
