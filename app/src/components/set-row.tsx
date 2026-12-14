import * as Haptics from 'expo-haptics';
import { Menu } from 'heroui-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import { completeSet, removeSet, updateSet } from '@/db/actions';
import type { Unit, WorkoutSet } from '@/db/queries';
import type { SetKind } from '@/db/schema';
import { fromDisplay, toDisplay } from '@/lib/units';

import { Icon } from './icon';

const KIND_LABELS: Record<SetKind, string> = { normal: 'Normal', warmup: 'Warm-up', drop: 'Drop set', failure: 'Failure' };
const KIND_SHORT: Partial<Record<SetKind, string>> = { warmup: 'W', drop: 'D', failure: 'F' };
const KIND_COLOR: Partial<Record<SetKind, string>> = { warmup: 'text-warning', drop: 'text-accent', failure: 'text-danger' };

const parseNumber = (text: string) => {
  const n = Number(text.replace(',', '.'));
  return text.trim() === '' || Number.isNaN(n) ? null : n;
};

interface SetRowProps {
  set: WorkoutSet;
  number: number;
  workoutId: number;
  unit: Unit;
}

export function SetRow({ set, number, workoutId, unit }: SetRowProps) {
  const [weight, setWeight] = useState(set.weight == null ? '' : String(toDisplay(set.weight, unit)));
  const [reps, setReps] = useState(set.reps == null ? '' : String(set.reps));

  const saveWeight = () => {
    const value = parseNumber(weight);
    return updateSet(set.id, { weight: value == null ? null : fromDisplay(value, unit) });
  };
  const saveReps = () => {
    const value = parseNumber(reps);
    return updateSet(set.id, { reps: value == null ? null : Math.round(value) });
  };

  const toggleDone = async () => {
    if (!set.done && !parseNumber(reps)) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    await Promise.all([saveWeight(), saveReps()]);
    await completeSet(set.id, workoutId, !set.done);
    if (!set.done) await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const label = KIND_SHORT[set.kind] ?? String(number);

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={40}
      renderRightActions={() => (
        <Pressable
          accessibilityLabel="Delete set"
          onPress={() => removeSet(set.id)}
          className="w-20 items-center justify-center rounded-xl bg-danger"
        >
          <Icon ios="trash" android="delete" color="white" />
        </Pressable>
      )}
    >
      <View className={`flex-row items-center gap-2 rounded-xl px-1 py-1 ${set.done ? 'bg-success/15' : 'bg-surface'}`}>
        <Menu>
          <Menu.Trigger accessibilityLabel={`Set ${label}, change type`} className="w-10 items-center py-2">
            <Text className={`text-base font-semibold ${KIND_COLOR[set.kind] ?? 'text-muted'}`}>{label}</Text>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Overlay />
            <Menu.Content presentation="popover" width={180} placement="bottom" align="start">
              {(Object.keys(KIND_LABELS) as SetKind[]).map((kind) => (
                <Menu.Item key={kind} isSelected={set.kind === kind} onPress={() => updateSet(set.id, { kind })}>
                  <Menu.ItemTitle>{KIND_LABELS[kind]}</Menu.ItemTitle>
                </Menu.Item>
              ))}
              <Menu.Item variant="danger" onPress={() => removeSet(set.id)}>
                <Menu.ItemTitle>Delete set</Menu.ItemTitle>
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu>

        <TextInput
          value={weight}
          onChangeText={setWeight}
          onEndEditing={saveWeight}
          placeholder="–"
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel={`Weight in ${unit}`}
          className="flex-1 rounded-lg bg-default py-2 text-center text-lg font-semibold text-foreground"
          placeholderTextColorClassName="accent-muted"
        />
        <TextInput
          value={reps}
          onChangeText={setReps}
          onEndEditing={saveReps}
          placeholder="–"
          keyboardType="number-pad"
          selectTextOnFocus
          accessibilityLabel="Reps"
          className="flex-1 rounded-lg bg-default py-2 text-center text-lg font-semibold text-foreground"
          placeholderTextColorClassName="accent-muted"
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: set.done }}
          accessibilityLabel="Complete set"
          onPress={toggleDone}
          hitSlop={6}
          className={`h-10 w-12 items-center justify-center rounded-lg ${set.done ? 'bg-success' : 'bg-default'}`}
        >
          <Icon ios="checkmark" android="check" size={18} color={set.done ? 'white' : undefined} />
        </Pressable>
      </View>
    </ReanimatedSwipeable>
  );
}