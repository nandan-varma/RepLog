import { Menu, useToast } from 'heroui-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { completeSet, removeSet, restoreSet, updateSet } from '@/db/actions';
import type { WorkoutSet } from '@/db/queries';
import type { SetKind } from '@/db/schema';
import { haptic } from '@/lib/haptics';
import { SPRING } from '@/lib/motion';
import type { Unit } from '@/lib/settings';
import { formatNumber, formatSet, fromDisplay, toDisplay } from '@/lib/units';

import { Glyph } from './glyph';

const KINDS: { kind: SetKind; label: string; short?: string; color?: string }[] = [
  { kind: 'normal', label: 'Working set' },
  { kind: 'warmup', label: 'Warm-up', short: 'W', color: 'text-warning' },
  { kind: 'drop', label: 'Drop set', short: 'D', color: 'text-accent' },
  { kind: 'failure', label: 'To failure', short: 'F', color: 'text-danger' },
];
const RPES = [6, 7, 8, 9, 10];

const parse = (text: string) => {
  const n = Number(text.replace(',', '.'));
  return text.trim() === '' || Number.isNaN(n) ? null : n;
};
const show = (n: number | null | undefined) => (n == null ? '' : formatNumber(n).replace(/,/g, ''));

export interface Previous {
  weight: number | null;
  reps: number | null;
}

interface SetRowProps {
  set: WorkoutSet;
  number: number;
  previous?: Previous;
  unit: Unit;
  /** Live workouts get a checkbox and rest timer; editing history just edits. */
  live: boolean;
  onPr?: (set: WorkoutSet) => void;
}

export function SetRow({ set, number, previous, unit, live, onPr }: SetRowProps) {
  const { toast } = useToast();
  const [weight, setWeight] = useState(set.weight == null ? '' : show(toDisplay(set.weight, unit)));
  const [reps, setReps] = useState(set.reps == null ? '' : String(set.reps));
  const shake = useSharedValue(0);
  const press = useSharedValue(1);
  const repsStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));

  const kind = KINDS.find((k) => k.kind === set.kind)!;
  const prevWeight = previous?.weight != null ? show(toDisplay(previous.weight, unit)) : '';
  const prevReps = set.targetReps != null ? String(set.targetReps) : previous?.reps != null ? String(previous.reps) : '';

  const values = () => {
    const w = parse(weight || prevWeight);
    const r = parse(reps || prevReps);
    return { weight: w == null ? null : fromDisplay(w, unit), reps: r == null ? null : Math.round(r) };
  };

  const toggle = async () => {
    const v = values();
    if (!set.done && !v.reps) {
      haptic.error();
      shake.set(withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 50 }), withTiming(-4, { duration: 50 }), withTiming(0, { duration: 50 })));
      return;
    }
    press.set(withSequence(withTiming(0.82, { duration: 70 }), withSpring(1, SPRING)));
    if (!set.done) {
      setWeight(v.weight == null ? '' : show(toDisplay(v.weight, unit)));
      setReps(String(v.reps));
      await updateSet(set.id, v);
    }
    haptic.medium();
    const { pr } = await completeSet(set.id, !set.done);
    if (pr) {
      haptic.success();
      onPr?.({ ...set, ...v });
    }
  };

  const remove = async () => {
    haptic.light();
    const row = await removeSet(set.id);
    toast.show({
      label: 'Set deleted',
      actionLabel: 'Undo',
      onActionPress: ({ hide }) => {
        restoreSet(row);
        hide();
      },
    });
  };

  const copyPrevious = () => {
    if (!previous) return;
    haptic.tap();
    setWeight(prevWeight);
    setReps(previous.reps == null ? '' : String(previous.reps));
    updateSet(set.id, { weight: previous.weight, reps: previous.reps });
  };

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={48}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable accessibilityLabel="Delete set" onPress={remove} className="ml-2 w-16 items-center justify-center rounded-xl bg-danger">
          <Glyph name="trash" color="white" size={18} />
        </Pressable>
      )}
    >
      <View className={`h-12 flex-row items-center gap-2 rounded-xl px-1 ${set.done && live ? 'bg-success/12' : ''}`}>
        <Menu>
          <Menu.Trigger accessibilityLabel={`Set ${kind.short ?? number}, change type`} className="h-10 w-9 items-center justify-center">
            <Text className={`text-base font-bold ${kind.color ?? 'text-foreground'}`}>{kind.short ?? number}</Text>
            {set.rpe ? <Text className="text-[10px] font-semibold text-muted">@{set.rpe}</Text> : null}
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Overlay />
            <Menu.Content presentation="popover" width={210} placement="bottom" align="start">
              <Menu.Label>Set type</Menu.Label>
              {KINDS.map((k) => (
                <Menu.Item key={k.kind} isSelected={set.kind === k.kind} onPress={() => updateSet(set.id, { kind: k.kind })}>
                  <Menu.ItemIndicator />
                  <Menu.ItemTitle>{k.label}</Menu.ItemTitle>
                </Menu.Item>
              ))}
              <Menu.Label>Effort (RPE)</Menu.Label>
              <View className="flex-row justify-between px-2 pb-2">
                {RPES.map((r) => (
                  <Pressable
                    key={r}
                    onPress={() => updateSet(set.id, { rpe: set.rpe === r ? null : r })}
                    className={`h-9 w-9 items-center justify-center rounded-full ${set.rpe === r ? 'bg-accent' : 'bg-default'}`}
                  >
                    <Text className={`font-semibold ${set.rpe === r ? 'text-accent-foreground' : 'text-foreground'}`}>{r}</Text>
                  </Pressable>
                ))}
              </View>
              <Menu.Item variant="danger" onPress={remove}>
                <Menu.ItemTitle>Delete set</Menu.ItemTitle>
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu>

        <Pressable onPress={copyPrevious} disabled={!previous} className="min-w-0 flex-[1.3]" accessibilityLabel="Use previous">
          <Text className="text-center text-sm text-muted" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
            {previous ? formatSet(previous.weight, previous.reps, unit) : '—'}
          </Text>
        </Pressable>

        <TextInput
          value={weight}
          onChangeText={setWeight}
          onEndEditing={() => updateSet(set.id, { weight: parse(weight) == null ? null : fromDisplay(parse(weight)!, unit) })}
          placeholder={prevWeight || '–'}
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel={`Weight in ${unit}`}
          className="h-10 min-w-0 flex-1 rounded-lg bg-default text-center text-lg font-semibold text-foreground"
          placeholderTextColorClassName="accent-muted"
          style={{ fontVariant: ['tabular-nums'] }}
        />
        <Animated.View className="min-w-0 flex-1" style={repsStyle}>
          <TextInput
            value={reps}
            onChangeText={setReps}
            onEndEditing={() => updateSet(set.id, { reps: parse(reps) == null ? null : Math.round(parse(reps)!) })}
            placeholder={prevReps || '–'}
            keyboardType="number-pad"
            selectTextOnFocus
            accessibilityLabel="Reps"
            className="h-10 rounded-lg bg-default text-center text-lg font-semibold text-foreground"
            placeholderTextColorClassName="accent-muted"
            style={{ fontVariant: ['tabular-nums'] }}
          />
        </Animated.View>

        {live ? (
          <Animated.View style={checkStyle}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: set.done }}
              accessibilityLabel="Complete set"
              onPress={toggle}
              hitSlop={6}
              className={`h-10 w-11 items-center justify-center rounded-lg ${set.done ? 'bg-success' : 'bg-default'}`}
            >
              <Glyph name="check" size={18} weight="bold" color={set.done ? 'white' : undefined} tone="muted" bounce={set.done || undefined} />
            </Pressable>
          </Animated.View>
        ) : null}
      </View>
    </ReanimatedSwipeable>
  );
}