import { router, Stack, useLocalSearchParams } from 'expo-router';
import { and, eq, isNotNull, or } from 'drizzle-orm';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ExerciseList } from '@/components/exercise-list';
import { HeaderActions } from '@/components/header-actions';
import { addExercises, addRoutineExercises, createCustomExercise, replaceExercise } from '@/db/actions';
import { db } from '@/db';
import { useLive } from '@/db/live';
import { getRecentExerciseIds } from '@/db/queries';
import { sets, workoutExercises } from '@/db/schema';
import { useCatalog } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';
import { isTimed } from '@/lib/measure';

/** mode=add (target workout id) · mode=routine (target routine id) · mode=replace (target workout exercise id). */
export default function Picker() {
  const { mode, target } = useLocalSearchParams<{ mode: 'add' | 'routine' | 'replace'; target: string }>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const recent = useLive(() => getRecentExerciseIds(), []);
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
        .where(and(eq(sets.workoutExerciseId, id), or(isNotNull(sets.reps), isNotNull(sets.seconds))))
        .limit(1);
      return row ? { exerciseId: row.exerciseId, logged: !!logged } : null;
    },
    [mode, target],
    ['workout_exercises', 'sets'],
  );

  const commit = async (ids: string[]) => {
    if (mode === 'replace') await replaceExercise(Number(target), ids[0]);
    else if (mode === 'routine') await addRoutineExercises(Number(target), ids);
    else await addExercises(Number(target), ids.map((exerciseId) => ({ exerciseId })));
    haptic.success();
    router.back();
  };

  const toggle = (id: string) => {
    haptic.tap();
    if (single) {
      if (current === undefined) return;
      if (current?.logged && isTimed(get(current.exerciseId)) !== isTimed(get(id))) {
        haptic.error();
        Alert.alert(
          'Can’t swap these',
          isTimed(get(id))
            ? 'This exercise is timed, but the sets here are logged in reps. Pick another rep exercise, or add the timed one separately.'
            : 'This exercise counts reps, but the sets here are logged in seconds. Pick another timed exercise, or add the rep one separately.',
        );
        return;
      }
      return commit([id]);
    }
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const create = async (name: string) => {
    const id = await createCustomExercise({ name });
    toggle(id);
  };

  return (
    <View className="flex-1">
      <Stack.Screen options={{ title: single ? 'Replace exercise' : mode === 'routine' ? 'Add to routine' : 'Add exercises' }} />
      <HeaderActions
        left={[{ label: 'Close', icon: 'xmark', onPress: () => router.back() }]}
        right={
          single
            ? undefined
            : [{ label: selected.length ? `Add ${selected.length}` : 'Add', style: 'prominent', disabled: !selected.length, onPress: () => commit(selected) }]
        }
      />
      <Stack.SearchBar
        placeholder="Search exercises"
        hideWhenScrolling={false}
        // Keep the header, and its Add button, on screen while searching.
        hideNavigationBar={false}
        onChangeText={(e) => setQuery(e.nativeEvent.text)} />
      <ExerciseList
        query={query}
        recent={recent ?? []}
        selected={single ? undefined : selected}
        onPress={(e) => toggle(e.id)}
        onCreate={create}
        bottomInset={16}
      />
    </View>
  );
}