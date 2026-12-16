import { useThemeColor } from 'heroui-native';
import { useSyncExternalStore } from 'react';
import { Keyboard, Pressable, Text } from 'react-native';
import { KeyboardToolbar } from 'react-native-keyboard-controller';

import { Glyph } from './glyph';

/** Which set's weight or reps field has focus, so the keyboard toolbar can check that set off. */
const complete = new Map<number, () => void>();
const listeners = new Set<() => void>();
let focused: number | null = null;

const notify = () => {
  for (const l of listeners) l();
};

export function registerSet(setId: number, onComplete: () => void) {
  const fresh = !complete.has(setId);
  complete.set(setId, onComplete);
  if (fresh) notify();
  return () => {
    if (complete.get(setId) !== onComplete) return;
    complete.delete(setId);
    notify();
  };
}

export function setFocusedSet(setId: number | null) {
  if (focused === setId) return;
  focused = setId;
  notify();
}

/** The focused set, if it can still be logged. */
const snapshot = () => (focused != null && complete.has(focused) ? focused : null);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Previous / Next through the fields, Log set for the focused set, and Done, riding on the keyboard. */
export function SetKeyboardToolbar() {
  const setId = useSyncExternalStore(subscribe, snapshot);
  const [accent, muted, surface] = useThemeColor(['accent', 'muted', 'surface']);
  const theme = { primary: accent, disabled: muted, background: surface, ripple: muted };

  const logSet = () => {
    if (setId == null) return;
    const done = complete.get(setId);
    Keyboard.dismiss();
    done?.();
  };

  return (
    <KeyboardToolbar theme={{ light: theme, dark: theme }}>
      <KeyboardToolbar.Prev />
      <KeyboardToolbar.Next />
      <KeyboardToolbar.Content style={{ alignItems: 'center' }}>
        {setId != null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log set"
            onPress={logSet}
            className="h-11 flex-row items-center gap-1.5 rounded-full bg-success px-4 active:opacity-80"
          >
            <Glyph name="check" size={13} weight="bold" color="white" />
            <Text className="text-subhead font-semibold text-white">Log set</Text>
          </Pressable>
        ) : null}
      </KeyboardToolbar.Content>
      <KeyboardToolbar.Done />
    </KeyboardToolbar>
  );
}
