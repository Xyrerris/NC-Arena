/**
 * Export and import, as a pair of controls rather than a screen (ADR-0033).
 *
 * It has no frame of its own: `/you/backup` gives it one. The page, and the row that leads to
 * it, need no player to be chosen (ADR-0033, as amended): a phone that has just been wiped has
 * nobody to be, and it is the one that needs the import.
 *
 * Import asks first. It is a replace, and what it replaces is everything the user has typed,
 * so it goes through the same `Dialog` the player's remove control does.
 */

import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { BackupFile } from '@/core/data';
import { Dialog, PageSection, StatusLine, ThemedButton, space } from '@/core/design-system';

import {
  EXPORT_A11Y,
  EXPORT_LABEL,
  IMPORT_CONFIRM_BODY,
  IMPORT_CONFIRM_KEEP,
  IMPORT_CONFIRM_REPLACE,
  IMPORT_A11Y,
  IMPORT_CONFIRM_TITLE,
  IMPORT_LABEL,
} from './rosterBackupUiState';
import { useRosterBackup } from './useRosterBackup';

export interface RosterBackupControlsProps {
  /**
   * Where the file goes and comes from. Omitted everywhere in the app — the hook defaults to
   * the device's share sheet and file picker — and supplied by tests, which is what lets a
   * whole round trip be exercised without an emulator (ADR-0033).
   */
  file?: BackupFile;
}

export function RosterBackupControls({ file }: RosterBackupControlsProps) {
  const { state, stakes, canExport, onEvent } = useRosterBackup({ file });
  const [asking, setAsking] = useState(false);

  const exportRoster = useCallback(() => onEvent({ type: 'export' }), [onEvent]);
  const askImport = useCallback(() => setAsking(true), []);
  const keep = useCallback(() => setAsking(false), []);
  const replace = useCallback(() => {
    setAsking(false);
    onEvent({ type: 'import' });
  }, [onEvent]);

  const busy = state.kind === 'busy';

  return (
    <PageSection first caption={stakes} captionTestID="roster-backup-stakes" testID="roster-backup">
      <View style={styles.actions}>
        <ThemedButton
          label={EXPORT_LABEL}
          variant="secondary"
          onPress={exportRoster}
          busy={busy}
          // Nothing to write, so nothing to press. The sentence above already says why —
          // a disabled control with no explanation beside it is the failure this avoids.
          disabled={!canExport}
          accessibilityLabel={EXPORT_A11Y}
          testID="roster-backup-export"
        />
        <ThemedButton
          label={IMPORT_LABEL}
          variant="secondary"
          onPress={askImport}
          busy={busy}
          accessibilityLabel={IMPORT_A11Y}
          testID="roster-backup-import"
        />
      </View>

      {state.kind === 'done' ? (
        <StatusLine kind="accent" live testID="roster-backup-note">
          {state.message}
        </StatusLine>
      ) : state.kind === 'failed' ? (
        <StatusLine kind="negative" live testID="roster-backup-error">
          {state.message}
        </StatusLine>
      ) : null}

      {asking ? (
        <Dialog
          title={IMPORT_CONFIRM_TITLE}
          message={IMPORT_CONFIRM_BODY}
          cancel={{ label: IMPORT_CONFIRM_KEEP, onPress: keep, testID: 'roster-backup-keep' }}
          confirm={{
            label: IMPORT_CONFIRM_REPLACE,
            onPress: replace,
            destructive: true,
            testID: 'roster-backup-replace',
          }}
          testID="roster-backup-confirm"
        />
      ) : null}
    </PageSection>
  );
}

const styles = StyleSheet.create({
  // Wraps rather than shrinks, like every other two-button row in the app: at 200 % font
  // scale two labels cannot share a line, and a squeezed button is a clipped label.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[8] },
});
