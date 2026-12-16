import { Menu, useToast } from 'heroui-native';
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, Text, TextInput, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { completeSet, removeSet, restoreSet, updateSet } from '@/db/actions';
import type { WorkoutSet } from '@/db/queries';
import type { SetKind } from '@/db/schema';
import { haptic } from '@/lib/haptics';
import { setIsTimed } from '@/lib/measure';
import { SPRING } from '@/lib/motion';
import type { Unit } from '@/lib/settings';
import { formatSet, fromDisplay, toDisplay } from '@/lib/units';

import { Glyph } from './glyph';
import { registerSet, setFocusedSet } from './set-keyboard';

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
/** Editable text: no grouping and a dot decimal, so it parses back exactly in every locale. */
const show = (n: number | null | undefined) => (n == null ? '' : String(Math.round(n * 100) / 100));

/** selectTextOnFocus only covers taps; focus from the keyboard toolbar's Next needs an explicit select so typing replaces. */
const selectAll = (input: RefObject<ComponentRef<typeof TextInput> | null>, text: string) =>
  requestAnimationFrame(() => input.current?.setSelection(0, text.length));

export interface Previous {
  weight: number | null;
  reps: number | null;
  seconds: number | null;
}

interface SetRowProps {
  set: WorkoutSet;
  number: number;
  /** The same set last session, shown in the Previous column. */
  previous?: Previous;
  /** The nearest set above in this workout, so an empty set suggests what you just lifted. */
  above?: Previous;
  unit: Unit;
  /** Whether the exercise is timed; a set already holding only reps or only seconds keeps showing that. */
  timed: boolean;
  /** Live workouts get the Previous column, keyboard toolbar and styling; history only edits (and can still check sets off). */
  live: boolean;
  onPr?: (set: WorkoutSet) => void;
}

export function SetRow({ set, number, previous, above, unit, timed: exerciseTimed, live, onPr }: SetRowProps) {
  const timed = setIsTimed(set, exerciseTimed);
  const { toast } = useToast();
  // A draft exists only while a field is being edited; otherwise the row shows what's saved.
  const [weightDraft, setWeightDraft] = useState<string | null>(null);
  const [repsDraft, setRepsDraft] = useState<string | null>(null);
  const weightInput = useRef<ComponentRef<typeof TextInput>>(null);
  const repsInput = useRef<ComponentRef<typeof TextInput>>(null);
  const shake = useSharedValue(0);
  const press = useSharedValue(1);
  const repsStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: press.get() }] }));

  const kind = KINDS.find((k) => k.kind === set.kind)!;
  const savedWeight = show(set.weight == null ? null : toDisplay(set.weight, unit));
  const savedMeasure = (timed ? set.seconds : set.reps) == null ? '' : String(timed ? set.seconds : set.reps);
  const weight = weightDraft ?? savedWeight;
  const reps = repsDraft ?? savedMeasure;
  const hintWeight = above?.weight ?? previous?.weight;
  const hintMeasure = timed
    ? (set.targetSeconds ?? above?.seconds ?? previous?.seconds)
    : (set.targetReps ?? above?.reps ?? previous?.reps);
  const prevWeight = hintWeight != null ? show(toDisplay(hintWeight, unit)) : '';
  const prevMeasure = hintMeasure != null ? String(hintMeasure) : '';

  /** What checking off would log: typed text, else the saved value, else the suggestion. Stored kg is kept as-is. */
  const values = () => {
    const typedW = weightDraft?.trim() ? parse(weightDraft) : null;
    const typedM = repsDraft?.trim() ? parse(repsDraft) : null;
    const weight = typedW != null ? fromDisplay(typedW, unit) : (set.weight ?? hintWeight ?? null);
    const measure = typedM != null ? Math.round(typedM) : ((timed ? set.seconds : set.reps) ?? hintMeasure ?? null);
    return { weight, measure, patch: timed ? { weight, seconds: measure } : { weight, reps: measure } };
  };

  const toggle = async () => {
    const v = values();
    if (!set.done && !v.measure) {
      haptic.error();
      const message = timed ? 'Enter the seconds to complete this set' : 'Enter the reps to complete this set';
      toast.show({ variant: 'warning', label: message });
      AccessibilityInfo.announceForAccessibility(message);
      shake.set(withSequence(withTiming(-6, { duration: 50 }), withTiming(6, { duration: 50 }), withTiming(-4, { duration: 50 }), withTiming(0, { duration: 50 })));
      return;
    }
    press.set(withSequence(withTiming(0.82, { duration: 70 }), withSpring(1, SPRING)));
    if (!set.done && (v.weight !== set.weight || v.measure !== (timed ? set.seconds : set.reps))) await updateSet(set.id, v.patch);
    setWeightDraft(null);
    setRepsDraft(null);
    haptic.medium();
    const { pr } = await completeSet(set.id, !set.done);
    if (pr) {
      haptic.success();
      onPr?.({ ...set, ...v.patch });
    }
  };

  // The keyboard's Log set only ever completes; a done set offers nothing to log.
  useEffect(() => (live && !set.done ? registerSet(set.id, toggle) : undefined));

  // Leaving a field untouched never writes, so focus-and-blur can't round or drift a saved value.
  const saveWeight = () => {
    if (weightDraft == null) return;
    setWeightDraft(null);
    if (weightDraft === savedWeight) return;
    const n = parse(weightDraft);
    updateSet(set.id, { weight: n == null ? null : fromDisplay(n, unit) });
  };
  const saveMeasure = () => {
    if (repsDraft == null) return;
    setRepsDraft(null);
    if (repsDraft === savedMeasure) return;
    const n = parse(repsDraft);
    const value = n == null ? null : Math.round(n);
    updateSet(set.id, timed ? { seconds: value } : { reps: value });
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
    setWeightDraft(null);
    setRepsDraft(null);
    updateSet(set.id, timed ? { weight: previous.weight, seconds: previous.seconds } : { weight: previous.weight, reps: previous.reps });
  };

  const done = set.done && live;
  const field = (focused: boolean) =>
    `min-h-10 rounded-lg border-2 text-center text-body font-semibold tabular-nums text-accent ${focused ? 'border-accent bg-background' : done ? 'border-transparent bg-transparent' : 'border-transparent bg-default'}`;

  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={48}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable accessibilityRole="button" accessibilityLabel="Delete set" onPress={remove} className="ml-2 w-16 items-center justify-center rounded-xl bg-danger">
          <Glyph name="trash" color="white" size={18} />
        </Pressable>
      )}
    >
      {/* Opaque so the delete action behind it never shows through. */}
      <View className="rounded-xl bg-surface">
        <View className={`min-h-12 flex-row items-center gap-2 rounded-xl px-1 ${done ? 'bg-success/15' : ''}`}>
          <Menu>
            <Menu.Trigger accessibilityLabel={`Set ${kind.short ?? number}, change type`} className="min-h-11 min-w-9 items-center justify-center" hitSlop={{ left: 4, right: 4 }}>
              <Text className={`text-body font-bold ${kind.color ?? 'text-accent'}`}>{kind.short ?? number}</Text>
              {set.rpe ? <Text className="text-caption2 font-semibold text-accent">@{set.rpe}</Text> : null}
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Overlay />
              <Menu.Content presentation="popover" width={240} placement="bottom" align="start">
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
                      accessibilityRole="button"
                      accessibilityLabel={`RPE ${r}`}
                      accessibilityState={{ selected: set.rpe === r }}
                      onPress={() => {
                        haptic.tap();
                        updateSet(set.id, { rpe: set.rpe === r ? null : r });
                      }}
                      className="h-11 w-11 items-center justify-center"
                    >
                      <View className={`h-9 w-9 items-center justify-center rounded-full border ${set.rpe === r ? 'border-accent bg-accent/12' : 'border-transparent bg-default'}`}>
                        <Text className="text-subhead font-semibold text-accent">{r}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
                <Menu.Item variant="danger" onPress={remove}>
                  <Menu.ItemTitle>Delete set</Menu.ItemTitle>
                </Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu>

          {live ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use previous"
              accessibilityState={{ disabled: !previous }}
              onPress={copyPrevious}
              disabled={!previous}
              className="min-h-11 min-w-0 flex-[1.3] justify-center"
            >
              <Text className="text-center text-subhead tabular-nums text-muted" numberOfLines={1}>
                {previous ? formatSet(previous.weight, previous.reps, unit, setIsTimed(previous, exerciseTimed) ? previous.seconds : null) : '—'}
              </Text>
            </Pressable>
          ) : null}

          <TextInput
            ref={weightInput}
            value={weight}
            onFocus={() => {
              setWeightDraft(weight);
              selectAll(weightInput, weight);
              if (live) setFocusedSet(set.id);
            }}
            // Blur, not onEndEditing: moving focus from the keyboard toolbar doesn't always end editing.
            onBlur={() => {
              saveWeight();
              setFocusedSet(null);
            }}
            onChangeText={setWeightDraft}
            placeholder={prevWeight || '–'}
            keyboardType="decimal-pad"
            selectTextOnFocus
            accessibilityLabel={`Weight in ${unit}`}
            className={`min-w-0 flex-1 ${field(weightDraft != null)}`}
            placeholderTextColorClassName="accent-muted"
          />
          <Animated.View className="min-w-0 flex-1" style={repsStyle}>
            <TextInput
              ref={repsInput}
              value={reps}
              onFocus={() => {
                setRepsDraft(reps);
                selectAll(repsInput, reps);
                if (live) setFocusedSet(set.id);
              }}
              onBlur={() => {
                saveMeasure();
                setFocusedSet(null);
              }}
              onChangeText={setRepsDraft}
              placeholder={prevMeasure || '–'}
              keyboardType="number-pad"
              selectTextOnFocus
              accessibilityLabel={timed ? 'Seconds' : 'Reps'}
              className={field(repsDraft != null)}
              placeholderTextColorClassName="accent-muted"
            />
          </Animated.View>

          <Animated.View style={checkStyle}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: set.done }}
                accessibilityLabel={set.kind === 'warmup' ? 'Complete warm-up set' : `Complete set ${number}`}
                onPress={toggle}
                hitSlop={6}
                className={`min-h-10 w-11 items-center justify-center rounded-lg ${set.done ? 'bg-success' : 'bg-default'}`}
              >
                <Glyph name="check" size={18} weight="bold" color={set.done ? 'white' : undefined} tone="muted" bounce={set.done || undefined} />
              </Pressable>
          </Animated.View>
        </View>
      </View>
    </ReanimatedSwipeable>
  );
}
