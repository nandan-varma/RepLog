import { Stack, useLocalSearchParams } from 'expo-router';
import { and, eq, isNotNull, or } from 'drizzle-orm';
import { useToast } from 'heroui-native';
import { useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList, ExerciseListSkeleton } from '@/components/exercise-list';
import { HeaderActions } from '@/components/header-actions';
import { SearchField } from '@/components/search-field';
import { ActionButton, Empty } from '@/components/ui';
import { db } from '@/db';
import { addExercises, addRoutineExercises, createCustomExercise, replaceExercise } from '@/db/actions';
import { useLive } from '@/db/live';
import { getRecentExerciseIds } from '@/db/queries';
import { sets, workoutExercises } from '@/db/schema';
import { useCatalog } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';
import { isTimed } from '@/lib/measure';
import { enter } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

/** mode=add (target workout id) · mode=routine (target routine id) · mode=replace (target workout exercise id). */
export default function Picker() {
  const { mode, target } = useLocalSearchParams<{ mode: 'add' | 'routine' | 'replace'; target: string }>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const recent = useLive(() => getRecentExerciseIds(), [], ['workouts', 'workout_exercises']);
  const { bottom } = useSafeAreaInsets();
  const { toast } = useToast();
  const saving = useRef(false);
  const [pending, setPending] = useState(false);
  const single = mode === 'replace';
  const { get } = useCatalog();
  // The exercise being replaced, and whether it already has logged values (which a different measure would misread).
  const current = useLive(
    async () => {
      if (mode !== 'replace') return null;
      const id = Number(target);
      const [row] = await db.select({ exerciseId: workoutExercises.exerciseId }).from(workoutExercises).where(eq(workoutExercises.id, id));
      const [logged] = await db
        .select({ id: sets.id })
        .from(sets)
        .where(and(eq(sets.workoutExerciseId, id), or(eq(sets.done, true), isNotNull(sets.reps), isNotNull(sets.seconds))))
        .limit(1);
      return row ? { exerciseId: row.exerciseId, logged: !!logged } : null;
    },
    [mode, target],
    ['workout_exercises', 'sets'],
  );

  const save = async (action: () => Promise<unknown>, label: string, close = true) => {
    if (saving.current) return;
    saving.current = true;
    setPending(true);
    try {
      await action();
      haptic.success();
      toast.show({ variant: 'success', label });
      if (close) dismiss();
    } catch (e) {
      haptic.error();
      toast.show({ variant: 'danger', label: 'Couldn’t save exercises', description: (e as Error).message });
    } finally {
      saving.current = false;
      setPending(false);
    }
  };

  const choose = (id: string) => setSelected((items) => items.includes(id) ? items.filter((item) => item !== id) : [...items, id]);

  const add = () => save(
    () => mode === 'routine'
      ? addRoutineExercises(Number(target), selected)
      : addExercises(Number(target), selected.map((exerciseId) => ({ exerciseId }))),
    selected.length === 1 ? 'Exercise added' : 'Exercises added',
  );

  const replace = (name: string, timed: boolean, getId: () => string | Promise<string>) => {
    if (!current || saving.current) return;
    const previous = get(current.exerciseId);
    const apply = () => save(async () => replaceExercise(Number(target), await getId()), 'Exercise replaced');
    if (!current.logged) return apply();
    if (isTimed(previous) !== timed) {
      haptic.error();
      Alert.alert(
        'Can’t swap these',
        timed
          ? 'This exercise is timed, but the sets here are logged in reps. Pick another rep exercise, or add the timed one separately.'
          : 'This exercise counts reps, but the sets here are logged in seconds. Pick another timed exercise, or add the rep one separately.',
      );
      return;
    }
    Alert.alert(`Replace “${previous.name}”?`, `The existing sets will be kept and recorded under “${name}”.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Replace', onPress: apply },
    ]);
  };

  return (
    <View className="flex-1">
      <Stack.Screen options={{ title: single ? 'Replace exercise' : mode === 'routine' ? 'Add to routine' : 'Add exercises' }} />
      <HeaderActions
        left={[{ label: 'Close', icon: 'xmark', disabled: pending, onPress: dismiss }]}
        right={
          single
            ? undefined
            : [{ label: selected.length ? `Add ${selected.length}` : 'Add', style: 'prominent', disabled: pending || !selected.length, onPress: add }]
        }
      />
      {single && current === null ? (
        <Empty glyph="dumbbell" title="Exercise not found" body="It may have been removed from this workout.">
          <View className="self-stretch"><ActionButton label="Go back" onPress={dismiss} /></View>
        </Empty>
      ) : recent === undefined || (single && current === undefined) ? (
        <ExerciseListSkeleton />
      ) : (
        <Animated.View entering={enter} className="flex-1">
          <View className="flex-row px-4 pb-2 pt-1">
            <SearchField value={query} onChangeText={setQuery} />
          </View>
          {pending ? (
            <Text accessibilityLiveRegion="polite" className="px-4 py-2 text-subhead text-muted">Saving…</Text>
          ) : null}
          <ExerciseList
            query={query}
            recent={recent}
            selected={single ? undefined : selected}
            disabled={pending}
            disabledExerciseId={current?.exerciseId}
            onClearQuery={() => setQuery('')}
            onPress={(exercise) => {
              if (single) {
                replace(exercise.name, isTimed(exercise), () => exercise.id);
              } else {
                haptic.tap();
                choose(exercise.id);
              }
            }}
            onCreate={(name) => single
              ? replace(name, false, () => createCustomExercise({ name }))
              : save(async () => choose(await createCustomExercise({ name })), 'Exercise created', false)}
            bottomInset={bottom + 8}
            insetTop={false}
          />
        </Animated.View>
      )}
    </View>
  );
}