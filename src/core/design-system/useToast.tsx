/**
 * The way a screen puts a `Toast` where decision 10 of CHECKPOINT_5 wants it: pinned to the bottom of
 * the area the screen gives it, above whatever bar sits outside that area, gone after four seconds.
 * `show` replaces any toast already there; `host` is rendered once, last, inside a positioned view.
 */

import { useCallback, useState, type ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { Toast, type ToastProps } from './Toast';

interface Shown {
  readonly message: string;
  readonly kind: NonNullable<ToastProps['kind']>;
}

export interface UseToast {
  readonly show: (message: string, kind?: Shown['kind']) => void;
  readonly host: ReactElement | null;
}

export function useToast(testID = 'toast'): UseToast {
  const [shown, setShown] = useState<Shown | null>(null);
  const show = useCallback((message: string, kind: Shown['kind'] = 'success') => {
    setShown({ message, kind });
  }, []);
  const dismiss = useCallback(() => setShown(null), []);

  const host =
    shown === null ? null : (
      <View pointerEvents="box-none" style={styles.host}>
        <Toast message={shown.message} kind={shown.kind} onDismiss={dismiss} testID={testID} />
      </View>
    );
  return { show, host };
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
