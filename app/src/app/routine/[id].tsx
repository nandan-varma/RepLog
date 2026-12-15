import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, Menu } from 'heroui-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { begin } from '@/components/cards';
import { ExerciseThumb } from '@/components/exercise-thumb';
import { Glyph } from '@/components/glyph';
import { MuscleMap } from '@/components/muscle-map';
import { Bone, Line, Panel, SkeletonScreen } from '@/components/skeleton';
import { Stepper } from '@/components/stepper';
import { ActionPill, Empty, Screen, Tap } from '@/components/ui';
import { createRoutine, deleteRoutine, duplicateRoutine, removeRoutineExercise, startRoutine, updateRoutine, updateRoutineExercise } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, getRoutine, type Routine } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { formatRest } from '@/lib/format';
import { isTimed } from '@/lib/measure';
import { enterAt, layout } from '@/lib/motion';

export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const creating = useRef(false);

  useEffect(() => {
    if (id !== 'new' || creating.current) return;
    creating.current = true;
    createRoutine({ name: 'New routine', exercises: [] }).then((newId) =>
      router.replace({ pathname: '/routine/[id]', params: { id: newId } }),
    );
  }, [id]);

  // 'new' stays "loading" (undefined) until the replace above lands on the created routine; a missing one is null.
  const routine = useLive(() => (id === 'new' ? Promise.resolve(undefined) : getRoutine(Number(id))), [id]);
  const active = useLive(getActiveWorkout, []);
  if (routine === null) return <Empty glyph="book" title="Routine not found" />;
  if (!routine) {
    return (
      <>
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button icon="ellipsis" accessibilityLabel="More" disabled />
        </Stack.Toolbar>
        <RoutineSkeleton />
      </>
    );
  }
  return <Editor routine={routine} busy={!!active} />;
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

function Editor({ routine, busy }: { routine: Routine; busy: boolean }) {
  const { get } = useCatalog();
  const [name, setName] = useState(routine.name);
  const [notes, setNotes] = useState(routine.notes);
  const muscles: Record<string, number> = {};
  for (const e of routine.exercises) for (const m of get(e.exerciseId).primaryMuscles) muscles[m] = Math.min(3, (muscles[m] ?? 0) + 1);

  const remove = () =>
    Alert.alert(`Delete “${routine.name}”?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteRoutine(routine.id);
          router.back();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          <Stack.Toolbar.MenuAction icon="arrow.up.arrow.down" onPress={() => router.push({ pathname: '/reorder', params: { routine: String(routine.id) } })}>
            Reorder
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="plus.square.on.square" onPress={() => duplicateRoutine(routine.id).then(() => router.back())}>
            Duplicate
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon="trash" destructive onPress={remove}>
            Delete routine
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
      <Screen automaticallyAdjustKeyboardInsets contentContainerClassName="gap-5">
        <View className="gap-1">
          {routine.folder ? <Text className="text-subhead font-semibold uppercase tracking-wide text-accent">{routine.folder}</Text> : null}
          <TextInput
            value={name}
            onChangeText={setName}
            onEndEditing={() => name.trim() && updateRoutine(routine.id, { name: name.trim() })}
            selectTextOnFocus={routine.name === 'New routine'}
            className="text-title1 font-bold text-foreground"
            accessibilityLabel="Routine name"
          />
          <TextInput
            value={notes}
            onChangeText={setNotes}
            onEndEditing={() => updateRoutine(routine.id, { notes: notes.trim() })}
            placeholder="Add a description"
            multiline
            className="text-body text-muted"
            placeholderTextColorClassName="accent-muted"
          />
        </View>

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
                  <Pressable onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.exerciseId } })}>
                    <ExerciseThumb exercise={exercise} size={44} />
                  </Pressable>
                  <Text className="min-w-0 flex-1 text-body font-semibold text-foreground" numberOfLines={2}>
                    {exercise.name}
                  </Text>
                  <Menu>
                    <Menu.Trigger accessibilityLabel="Options" className="h-9 w-9 items-center justify-center rounded-full bg-default">
                      <Glyph name="more" size={16} />
                    </Menu.Trigger>
                    <Menu.Portal>
                      <Menu.Overlay />
                      <Menu.Content presentation="popover" width={220} placement="bottom" align="end">
                        <Menu.Label>Rest after</Menu.Label>
                        {[null, 60, 90, 120, 180].map((s) => (
                          <Menu.Item key={String(s)} isSelected={item.restSeconds === s} onPress={() => updateRoutineExercise(item.id, { restSeconds: s })}>
                            <Menu.ItemIndicator />
                            <Menu.ItemTitle>{s == null ? 'Default' : formatRest(s)}</Menu.ItemTitle>
                          </Menu.Item>
                        ))}
                        <Menu.Item variant="danger" onPress={() => removeRoutineExercise(item.id)}>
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

        {routine.exercises.length ? null : <Empty glyph="list" title="No exercises yet" body="Add the exercises this routine should include." />}

        <View className="gap-2">
          <Button size="lg" variant="secondary" onPress={() => router.push({ pathname: '/picker', params: { mode: 'routine', target: String(routine.id) } })}>
            <Glyph name="add" size={16} weight="bold" />
            <Button.Label>Add exercises</Button.Label>
          </Button>
          {routine.exercises.length ? (
            <Tap disabled={busy} onPress={() => begin(() => startRoutine(routine.id))} className="rounded-full">
              <ActionPill glyph="play" label={busy ? 'A workout is in progress' : 'Start workout'} disabled={busy} />
            </Tap>
          ) : null}
        </View>
      </Screen>
    </>
  );
}