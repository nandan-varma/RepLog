import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ExerciseList } from '@/components/exercise-list';
import { addExercises, addRoutineExercises, createCustomExercise, replaceExercise } from '@/db/actions';
import { useLive } from '@/db/live';
import { getRecentExerciseIds } from '@/db/queries';
import { haptic } from '@/lib/haptics';

/** mode=add (target workout id) · mode=routine (target routine id) · mode=replace (target workout exercise id). */
export default function Picker() {
  const { mode, target } = useLocalSearchParams<{ mode: 'add' | 'routine' | 'replace'; target: string }>();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const recent = useLive(() => getRecentExerciseIds(), []);
  const single = mode === 'replace';

  const commit = async (ids: string[]) => {
    if (mode === 'replace') await replaceExercise(Number(target), ids[0]);
    else if (mode === 'routine') await addRoutineExercises(Number(target), ids);
    else await addExercises(Number(target), ids.map((exerciseId) => ({ exerciseId })));
    haptic.success();
    router.back();
  };

  const toggle = (id: string) => {
    haptic.tap();
    if (single) return commit([id]);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const create = async (name: string) => {
    const id = await createCustomExercise({ name });
    toggle(id);
  };

  return (
    <View className="flex-1">
      <Stack.Screen options={{ title: single ? 'Replace exercise' : mode === 'routine' ? 'Add to routine' : 'Add exercises' }} />
      <Stack.Toolbar placement="left">
        <Stack.Toolbar.Button icon="xmark" accessibilityLabel="Close" onPress={() => router.back()} />
      </Stack.Toolbar>
      {single ? null : (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button variant="prominent" disabled={!selected.length} onPress={() => commit(selected)}>
            {selected.length ? `Add ${selected.length}` : 'Add'}
          </Stack.Toolbar.Button>
        </Stack.Toolbar>
      )}
      <Stack.SearchBar
        placeholder="Search 870+ exercises"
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