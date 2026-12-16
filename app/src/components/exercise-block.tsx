import { router } from 'expo-router';
import { Menu } from 'heroui-native';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { addSet, addWarmups, removeExercise, toggleSuperset, updateExercise } from '@/db/actions';
import { getLastSession, type WorkoutExercise, type WorkoutSet } from '@/db/queries';
import { useLive } from '@/db/live';
import { muscleLabel } from '@/data/exercise-names';
import { useCatalog } from '@/lib/catalog';
import { formatRest } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { isTimed, setIsTimed } from '@/lib/measure';
import { enter, enterAt, layout } from '@/lib/motion';
import type { Unit } from '@/lib/settings';
import { formatWeight } from '@/lib/units';

import { ExerciseThumb } from './exercise-thumb';
import { Glyph } from './glyph';
import { SetRow } from './set-row';

const REST_CHOICES = [0, 60, 90, 120, 180, 240];

interface Props {
  exercise: WorkoutExercise;
  live: boolean;
  unit: Unit;
  inSuperset: 'first' | 'middle' | 'last' | null;
  /** The last exercise can't start a superset: there's nothing after it. */
  isLast: boolean;
  onPr?: (exerciseId: string, set: WorkoutSet) => void;
  /** Position in a staggered entrance; leave 0 for a block added on its own. */
  index?: number;
}

export function ExerciseBlock({ exercise, live, unit, inSuperset, isLast, onPr, index = 0 }: Props) {
  const info = useCatalog().get(exercise.exerciseId);
  const timed = isTimed(info);
  const { exerciseId } = exercise;
  // Snapshot finished history for the current exercise. Live set edits can't change it.
  const history = useLive(async () => ({
    exerciseId,
    sets: live ? await getLastSession(exerciseId) : [],
  }), [exerciseId, live], []);
  // A set keeps the measure it was logged in, so an exercise reclassified since can show both.
  const measures = new Set(exercise.sets.map((s) => setIsTimed(s, timed)));
  const measureLabel = measures.size > 1 ? 'Reps / Time' : measures.has(true) ? 'Time' : measures.has(false) ? 'Reps' : timed ? 'Time' : 'Reps';
  const [editingNote, setEditingNote] = useState(false);
  const [note, setNote] = useState(exercise.notes);

  const working = live && history?.exerciseId === exerciseId ? history.sets.filter((s) => s.kind !== 'warmup') : [];
  const firstWork = exercise.sets.find((s) => s.kind !== 'warmup');
  const gain = firstWork?.weight && working[0]?.weight ? firstWork.weight - working[0].weight : 0;
  let n = 0;
  const numbers = exercise.sets.map((s) => (s.kind === 'warmup' ? 0 : ++n));
  let w = 0;
  const previousFor = (s: WorkoutSet) => (s.kind === 'warmup' ? undefined : working[w++]);
  /** The nearest working set above with a weight or reps, so the next empty set suggests it. */
  const aboveFor = (i: number) =>
    exercise.sets.slice(0, i).findLast((s) => s.kind !== 'warmup' && (s.weight != null || s.reps != null || s.seconds != null)) ?? undefined;

  const remove = () => {
    const logged = exercise.sets.some((s) => s.done);
    if (!logged) return removeExercise(exercise.id);
    Alert.alert(`Remove ${info.name}?`, 'Its logged sets will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeExercise(exercise.id) },
    ]);
  };

  const run = (fn: () => Promise<unknown>) => () =>
    fn().catch((e: Error) => {
      haptic.error();
      Alert.alert(e.message);
    });

  return (
    <Animated.View entering={enterAt(index)} layout={layout} className="flex-row">
      {inSuperset ? (
        <View className={`mr-2 w-1 rounded-full border border-accent bg-accent/12 ${inSuperset === 'first' ? 'mt-4' : ''} ${inSuperset === 'last' ? 'mb-4' : ''}`} />
      ) : null}
      <View className="min-w-0 flex-1 gap-2 rounded-3xl bg-surface p-3">
        <View className="flex-row items-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${info.name}`}
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exerciseId, overModal: '1' } })}
            className="min-h-11 min-w-0 flex-1 flex-row items-center gap-3"
          >
            <ExerciseThumb exercise={info} size={44} />
            <View className="min-w-0 flex-1">
              <Text className="text-body font-semibold text-foreground" numberOfLines={2}>
                {info.name}
              </Text>
              <View className="flex-row items-center gap-1.5">
                {inSuperset === 'first' ? <Text className="text-footnote font-semibold text-accent">SUPERSET ·</Text> : null}
                <Text className="shrink text-footnote text-muted" numberOfLines={1}>
                  {info.primaryMuscles[0] ? muscleLabel(info.primaryMuscles[0]) : 'Custom'}
                  {exercise.restSeconds != null ? ` · Rest ${formatRest(exercise.restSeconds)}` : ''}
                </Text>
                {live && gain > 0 ? (
                  <View className="flex-row items-center gap-0.5 rounded-full bg-success/15 px-1.5 py-0.5">
                    <Glyph name="up" size={9} tone="success" weight="bold" />
                    <Text className="text-caption2 font-bold text-success">{formatWeight(gain, unit)}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </Pressable>
          <Menu>
            <Menu.Trigger accessibilityLabel={`Options for ${info.name}`} className="h-11 w-11 items-center justify-center">
              <View className="h-9 w-9 items-center justify-center rounded-full bg-default">
                <Glyph name="more" size={16} />
              </View>
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Overlay />
              <Menu.Content presentation="popover" width={240} placement="bottom" align="end">
                <Menu.Item onPress={() => setEditingNote(true)}>
                  <Glyph name="note" size={16} />
                  <Menu.ItemTitle>{exercise.notes ? 'Edit note' : 'Add note'}</Menu.ItemTitle>
                </Menu.Item>
                {live && firstWork?.weight ? (
                  <Menu.Item onPress={run(() => addWarmups(exercise.id))}>
                    <Glyph name="warmup" size={16} />
                    <Menu.ItemTitle>Add warm-up sets</Menu.ItemTitle>
                  </Menu.Item>
                ) : null}
                {firstWork?.weight ? (
                  <Menu.Item onPress={() => router.push({ pathname: '/plates', params: { kg: String(firstWork.weight) } })}>
                    <Glyph name="plates" size={16} />
                    <Menu.ItemTitle>Plate calculator</Menu.ItemTitle>
                  </Menu.Item>
                ) : null}
                {exercise.superset != null || !isLast ? (
                  <Menu.Item onPress={run(() => toggleSuperset(exercise.id))}>
                    <Glyph name={exercise.superset != null ? 'unlink' : 'link'} size={16} />
                    <Menu.ItemTitle>{exercise.superset != null ? 'Remove from superset' : 'Superset with next'}</Menu.ItemTitle>
                  </Menu.Item>
                ) : null}
                <Menu.Item onPress={() => router.push({ pathname: '/picker', params: { mode: 'replace', target: String(exercise.id) } })}>
                  <Glyph name="swap" size={16} />
                  <Menu.ItemTitle>Replace exercise</Menu.ItemTitle>
                </Menu.Item>
                <Menu.Item onPress={() => router.push({ pathname: '/reorder', params: { workout: String(exercise.workoutId) } })}>
                  <Glyph name="reorder" size={16} />
                  <Menu.ItemTitle>Reorder exercises</Menu.ItemTitle>
                </Menu.Item>
                {live ? (
                  <>
                    <Menu.Label>Rest after this exercise</Menu.Label>
                    <View className="flex-row flex-wrap gap-1.5 px-2 pb-2">
                      {[null, ...REST_CHOICES].map((s) => (
                        <Pressable
                          key={String(s)}
                          accessibilityRole="button"
                          accessibilityLabel={s == null ? 'Default rest' : `Rest: ${formatRest(s)}`}
                          accessibilityState={{ selected: exercise.restSeconds === s }}
                          onPress={() => {
                            haptic.tap();
                            updateExercise(exercise.id, { restSeconds: s });
                          }}
                          className={`min-h-11 min-w-11 items-center justify-center rounded-full border px-2.5 ${exercise.restSeconds === s ? 'border-accent bg-accent/12' : 'border-transparent bg-default'}`}
                        >
                          <Text className={`text-footnote font-semibold ${s == null && exercise.restSeconds !== s ? 'text-foreground' : 'text-accent'}`}>
                            {s == null ? 'Default' : formatRest(s)}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                ) : null}
                <Menu.Item variant="danger" onPress={remove}>
                  <Glyph name="trash" size={16} tone="danger" />
                  <Menu.ItemTitle>Remove exercise</Menu.ItemTitle>
                </Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu>
        </View>

        {editingNote || exercise.notes ? (
          <TextInput
            value={note}
            onChangeText={setNote}
            onEndEditing={() => {
              updateExercise(exercise.id, { notes: note.trim() });
              setEditingNote(false);
            }}
            autoFocus={editingNote && !exercise.notes}
            accessibilityLabel={`Notes for ${info.name}`}
            placeholder="Note: seat height, grip, cues…"
            multiline
            className="rounded-xl bg-default px-3 py-2 text-subhead text-foreground"
            placeholderTextColorClassName="accent-muted"
          />
        ) : null}

        <View className="flex-row items-center gap-2 px-1 pt-1">
          <Text className="w-9 text-center text-caption2 font-semibold uppercase text-muted">Set</Text>
          {live ? <Text className="flex-[1.3] text-center text-caption2 font-semibold uppercase text-muted">Previous</Text> : null}
          <Text className="flex-1 text-center text-caption2 font-semibold uppercase text-muted">{unit}</Text>
          <Text className="flex-1 text-center text-caption2 font-semibold uppercase text-muted">{measureLabel}</Text>
          <View className="w-11 items-center"><Glyph name="check" size={12} tone="muted" /></View>
        </View>

        <View className="gap-1">
          {exercise.sets.map((set, i) => (
            <Animated.View key={set.id} entering={enter} layout={layout}>
              <SetRow
                set={set}
                number={numbers[i]}
                previous={live ? previousFor(set) : undefined}
                above={live && set.kind !== 'warmup' ? aboveFor(i) : undefined}
                unit={unit}
                timed={timed}
                live={live}
                onPr={(s) => onPr?.(exercise.exerciseId, s)}
              />
            </Animated.View>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add set for ${info.name}`}
          onPress={() => {
            haptic.tap();
            addSet(exercise.id);
          }}
          className="h-11 flex-row items-center justify-center gap-1.5 rounded-xl active:bg-default"
        >
          <Glyph name="add" size={14} tone="accent" weight="bold" />
          <Text className="text-subhead font-semibold text-accent">Add set</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}
