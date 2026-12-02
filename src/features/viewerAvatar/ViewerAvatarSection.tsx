/**
 * The block on `/me` where the user says which Nine Chronicles avatar they play (ADR-0044).
 *
 * It carries no scaffold: `/you/avatar` frames it. While nobody is "you" it says so and offers
 * the choice, because the avatar belongs to the viewer and there is nobody to attach it to.
 */

import { StyleSheet, View } from 'react-native';

import {
  ArenaButton,
  ArenaText,
  FormField,
  SortChip,
  ThemedButton,
  ThemedText,
  color,
  layout,
  radius,
  space,
} from '@/core/design-system';

import {
  ADDRESS_HINT,
  ADDRESS_LABEL,
  ADDRESS_PLACEHOLDER,
  CANCEL_LABEL,
  CHECKING_NOTE,
  CHOOSE_VIEWER_LABEL,
  CONFIRM_LABEL,
  CONFIRM_QUESTION,
  NO_VIEWER_ERROR,
  NO_VIEWER_HINT,
  PLANET_CHOICES,
  PLANET_LABEL,
  SAVED_NOTE,
  SAVE_LABEL,
  SAVE_UNCHECKED_LABEL,
  SECTION_HINT,
  SECTION_TITLE,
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
  if (!form.hasViewer) {
    return (
      <View style={styles.nobody} testID="viewer-avatar-nobody">
        <ThemedText variant="bodySmall" tone="muted">
          {NO_VIEWER_HINT}
        </ThemedText>
        <ThemedText variant="bodyMessage" tone="body">
          {NO_VIEWER_ERROR}
        </ThemedText>
        <ThemedButton
          label={CHOOSE_VIEWER_LABEL}
          onPress={onChooseViewer}
          testID="viewer-avatar-choose"
        />
      </View>
    );
  }

  return (
    <View style={styles.block} testID="viewer-avatar">
      <ArenaText variant="labelSmall" tone="accent" style={styles.eyebrow}>
        {SECTION_TITLE}
      </ArenaText>
      <ArenaText variant="bodyCaption" tone="subtle">
        {SECTION_HINT}
      </ArenaText>

      {form.avatar !== null ? (
        <ArenaText variant="bodyMedium" testID="viewer-avatar-current">
          {describeAvatar(form.avatar)}
        </ArenaText>
      ) : null}

      <View style={styles.planets}>
        {PLANET_CHOICES.map((planet) => (
          <SortChip
            key={planet}
            label={PLANET_LABEL[planet]}
            selected={form.planet === planet}
            onPress={() => form.onPlanet(planet)}
            testID={`viewer-avatar-planet-${planet}`}
          />
        ))}
      </View>

      <FormField
        label={ADDRESS_LABEL}
        value={form.address}
        onChangeText={form.onAddress}
        error={form.addressError}
        hint={ADDRESS_HINT}
        placeholder={ADDRESS_PLACEHOLDER}
        testID="viewer-avatar-address"
      />

      <ArenaButton
        label={SAVE_LABEL}
        variant="secondary"
        busy={form.state.kind === 'checking'}
        onPress={form.onSave}
        testID="viewer-avatar-save"
      />

      {form.state.kind === 'checking' ? (
        <ArenaText variant="bodyCaption" tone="subtle" testID="viewer-avatar-checking">
          {CHECKING_NOTE}
        </ArenaText>
      ) : null}

      {form.state.kind === 'confirm' ? (
        <View style={styles.confirm} testID="viewer-avatar-confirm">
          <ArenaText variant="bodyCaption" tone="subtle">
            {CONFIRM_QUESTION}
          </ArenaText>
          <ArenaText variant="bodyMedium" testID="viewer-avatar-identity">
            {describeIdentity(form.state.identity)}
          </ArenaText>
          <ArenaButton
            label={CONFIRM_LABEL}
            onPress={form.onConfirm}
            testID="viewer-avatar-confirm-yes"
          />
          <ArenaButton
            label={CANCEL_LABEL}
            variant="secondary"
            onPress={form.onCancel}
            testID="viewer-avatar-confirm-no"
          />
        </View>
      ) : null}

      {form.state.kind === 'unchecked' ? (
        <View style={styles.confirm}>
          <ArenaText variant="bodyCaption" tone="subtle" testID="viewer-avatar-unchecked">
            {form.state.message}
          </ArenaText>
          <ArenaButton
            label={SAVE_UNCHECKED_LABEL}
            variant="secondary"
            onPress={form.onSaveUnchecked}
            testID="viewer-avatar-save-unchecked"
          />
        </View>
      ) : null}

      {form.state.kind === 'saved' ? (
        <ArenaText variant="bodyCaption" tone="accent" testID="viewer-avatar-note">
          {SAVED_NOTE}
        </ArenaText>
      ) : form.state.kind === 'failed' || form.state.kind === 'notFound' ? (
        <ArenaText variant="bodyCaption" tone="negative" testID="viewer-avatar-error">
          {form.state.message}
        </ArenaText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    marginHorizontal: layout.screenGutter,
    marginTop: space[16],
    padding: space[16],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.decorative.divider,
    backgroundColor: color.decorative.fill,
    gap: space[8],
  },
  eyebrow: { textTransform: 'uppercase' },
  confirm: { gap: space[8] },
  nobody: {
    alignItems: 'flex-start',
    paddingHorizontal: layout.screenGutter,
    paddingTop: space[16],
    gap: space[12],
  },
  // Wraps rather than shrinks, like every other row of controls: at 200 % font scale three
  // labels cannot share a line, and a squeezed chip is a clipped label.
  planets: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
