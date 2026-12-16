import { router, useLocalSearchParams } from 'expo-router';
import { Menu, useToast } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { begin } from '@/components/cards';
import { ExerciseThumb } from '@/components/exercise-thumb';
import { Glyph } from '@/components/glyph';
import { HeaderActions } from '@/components/header-actions';
import { MuscleMap } from '@/components/muscle-map';
import { Bone, Line, Panel, SkeletonScreen } from '@/components/skeleton';
import { Stepper } from '@/components/stepper';
import { ActionButton, Empty, Screen } from '@/components/ui';
import { createRoutine, deleteRoutine, duplicateRoutine, removeRoutineExercise, startRoutine, updateRoutine, updateRoutineExercise } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, getRoutine, type Routine } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { formatRest } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { isTimed } from '@/lib/measure';
import { enter, enterAt, layout } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const creating = useRef(false);
  const [createError, setCreateError] = useState<Error>();

  useEffect(() => {
    if (id !== 'new' || creating.current) return;
    creating.current = true;
    createRoutine({ name: 'New routine', exercises: [] })
      .then((newId) => router.replace({ pathname: '/routine/[id]', params: { id: newId } }))
      .catch(setCreateError);
  }, [id]);

  // 'new' stays "loading" (undefined) until the replace above lands on the created routine; a missing one is null.
  const routine = useLive(() => (id === 'new' ? Promise.resolve(undefined) : getRoutine(Number(id))), [id], ['routines', 'routine_exercises']);
  const active = useLive(getActiveWorkout, [], ['workouts', 'workout_exercises', 'sets']);
  // Thrown in render so the route's error screen shows instead of an endless skeleton.
  if (createError) throw createError;
  if (routine === null) {
    return (
      <Screen>
        <Empty glyph="book" title="Routine not found" body="This routine may have been deleted.">
          <View className="self-stretch"><ActionButton label="Go back" onPress={dismiss} /></View>
        </Empty>
      </Screen>
    );
  }
  if (!routine) {
    return (
      <>
        <HeaderActions right={[{ label: 'More', items: [], disabled: true }]} />
        <RoutineSkeleton />
      </>
    );
  }
  return <Editor key={routine.id} routine={routine} availability={active === undefined ? 'loading' : active ? 'busy' : 'ready'} />;
}

/** Mirrors the editor: name and description, muscle map, exercise cards. */
function RoutineSkeleton() {
  return (
    <SkeletonScreen>
      <View className="gap-1">
        <Line size="title1" width="60%" />
        <Line size="body" width="40%" />
      </View>
      <Panel className="h-28" />
      <View className="gap-2">
        {[0, 1, 2].map((i) => (
          <Panel key={i} className="gap-3 p-3">
            <View className="flex-row items-center gap-3">
              <Bone className="h-11 w-11 rounded-xl" />
              <View className="flex-1">
                <Line size="body" width="55%" />
              </View>
            </View>
            <View className="h-9 flex-row items-center justify-between">
              <Bone className="h-8 w-28 rounded-full" />
              <Bone className="h-8 w-28 rounded-full" />
            </View>
          </Panel>
        ))}
      </View>
    </SkeletonScreen>
  );
}

function Editor({ routine, availability }: { routine: Routine; availability: 'loading' | 'busy' | 'ready' }) {
  const { get } = useCatalog();
  const { toast } = useToast();
  const [name, setName] = useState(routine.name);
  const [notes, setNotes] = useState(routine.notes);
  const muscles: Record<string, number> = {};
  for (const e of routine.exercises) for (const m of get(e.exerciseId).primaryMuscles) muscles[m] = Math.min(3, (muscles[m] ?? 0) + 1);

  const run = (label: string, action: () => Promise<unknown>, done?: () => void) => async () => {
    try {
      await action();
      haptic.success();
      toast.show({ variant: 'success', label });
      done?.();
    } catch (e) {
      haptic.error();
      toast.show({ variant: 'danger', label: 'Couldn’t update routine', description: (e as Error).message });
    }
  };

  const addExercises = () => router.push({ pathname: '/picker', params: { mode: 'routine', target: String(routine.id) } });
  const remove = () =>
    Alert.alert(`Delete “${routine.name}”?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: run('Routine deleted', () => deleteRoutine(routine.id), dismiss),
      },
    ]);

  return (
    <>
      <HeaderActions right={[{
        label: 'More',
        items: [
          { label: 'Reorder', icon: 'arrow.up.arrow.down', onPress: () => router.push({ pathname: '/reorder', params: { routine: String(routine.id) } }) },
          { label: 'Duplicate', icon: 'plus.square.on.square', onPress: run('Routine duplicated', () => duplicateRoutine(routine.id), dismiss) },
          { label: 'Delete routine', icon: 'trash', destructive: true, onPress: remove },
        ],
      }]} />
      <Screen automaticallyAdjustKeyboardInsets contentContainerClassName="gap-5">
        <Animated.View entering={enter} className="gap-1">
          {routine.folder ? <Text className="text-subhead font-semibold uppercase tracking-wide text-accent">{routine.folder}</Text> : null}
          <TextInput
            value={name}
            onChangeText={setName}
            onEndEditing={() => {
              const next = name.trim();
              setName(next || routine.name);
              if (next && next !== routine.name) void run('Routine renamed', () => updateRoutine(routine.id, { name: next }))();
            }}
            selectTextOnFocus={routine.name === 'New routine'}
            className="min-h-11 text-title1 font-bold text-foreground"
            accessibilityLabel="Routine name"
          />
          <TextInput
            value={notes}
            onChangeText={setNotes}
            onEndEditing={() => {
              const next = notes.trim();
              setNotes(next);
              if (next !== routine.notes) void run('Description saved', () => updateRoutine(routine.id, { notes: next }))();
            }}
            accessibilityLabel="Routine description"
            placeholder="Add a description"
            multiline
            className="min-h-11 text-body text-muted"
            placeholderTextColorClassName="accent-muted"
          />
        </Animated.View>

        {routine.exercises.length ? (
          <View className="rounded-3xl bg-surface py-2">
            <MuscleMap muscles={muscles} height={96} />
          </View>
        ) : null}

        <View className="gap-2">
          {routine.exercises.map((item, i) => {
            const exercise = get(item.exerciseId);
            return (
              <Animated.View key={item.id} entering={enterAt(i)} layout={layout} className="gap-3 rounded-3xl bg-surface p-3">
                <View className="flex-row items-center gap-3">
                  <Pressable accessibilityRole="button" accessibilityLabel={`View ${exercise.name}`} onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.exerciseId } })}>
                    <ExerciseThumb exercise={exercise} size={44} />
                  </Pressable>
                  <Text className="min-w-0 flex-1 text-body font-semibold text-foreground" numberOfLines={2}>
                    {exercise.name}
                  </Text>
                  <Menu>
                    <Menu.Trigger accessibilityRole="button" accessibilityLabel={`Options for ${exercise.name}`} className="h-11 w-11 items-center justify-center rounded-full bg-default">
                      <Glyph name="more" size={16} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Overlay />
                      <Menu.Content presentation="popover" width={220} placement="bottom" align="end">
                        <Menu.Label>Rest after</Menu.Label>
                        {[null, 60, 90, 120, 180].map((s) => (
                          <Menu.Item key={String(s)} isSelected={item.restSeconds === s} onPress={run('Rest time updated', () => updateRoutineExercise(item.id, { restSeconds: s }))}>
                            <Menu.ItemIndicator />
                            <Menu.ItemTitle>{s == null ? 'Default' : formatRest(s)}</Menu.ItemTitle>
                          </Menu.Item>
                        ))}
                        <Menu.Item variant="danger" onPress={() => Alert.alert(`Remove “${exercise.name}”?`, 'This removes it from the routine. Past workouts keep their sets.', [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Remove', style: 'destructive', onPress: run('Exercise removed', () => removeRoutineExercise(item.id)) },
                        ])}>
                          <Menu.ItemTitle>Remove</Menu.ItemTitle>
                        </Menu.Item>
                      </Menu.Content>
                    </Menu.Portal>
                  </Menu>
                </View>
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-footnote font-semibold uppercase text-muted">Sets</Text>
                    <Stepper value={item.sets} max={12} onChange={(sets) => updateRoutineExercise(item.id, { sets })} />
                  </View>
                  <View className="flex-row items-center gap-2">
                    {isTimed(exercise) ? (
                      <>
                        <Text className="text-footnote font-semibold uppercase text-muted">Seconds</Text>
                        <Stepper value={item.seconds ?? 30} min={5} max={600} step={5} onChange={(seconds) => updateRoutineExercise(item.id, { seconds })} />
                      </>
                    ) : (
                      <>
                        <Text className="text-footnote font-semibold uppercase text-muted">Reps</Text>
                        <Stepper value={item.reps ?? 10} max={100} onChange={(reps) => updateRoutineExercise(item.id, { reps })} />
                      </>
                    )}
                  </View>
                </View>
                {item.restSeconds != null ? (
                  <Text className="text-footnote text-muted">Rest {formatRest(item.restSeconds)}</Text>
                ) : null}
              </Animated.View>
            );
          })}
        </View>

        {routine.exercises.length ? (
          <View className="gap-2">
            <ActionButton glyph="add" label="Add exercises" onPress={addExercises} />
            <ActionButton glyph="play" label={availability === 'busy' ? 'A workout is in progress' : 'Start workout'} disabled={availability !== 'ready'} onPress={() => begin(() => startRoutine(routine.id))} />
          </View>
        ) : (
          <Empty glyph="list" title="No exercises yet" body="Add the exercises this routine should include.">
            <View className="self-stretch"><ActionButton glyph="add" label="Add exercises" onPress={addExercises} /></View>
          </Empty>
        )}
      </Screen>
    </>
  );
}