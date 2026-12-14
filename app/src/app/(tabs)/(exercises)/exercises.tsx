import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { ExerciseList } from '@/components/exercise-list';
import { useLive } from '@/db/live';
import { getRecentExerciseIds } from '@/db/queries';

export default function ExercisesScreen() {
  const [query, setQuery] = useState('');
  const recent = useLive(() => getRecentExerciseIds(), []);
  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="plus" accessibilityLabel="New exercise" onPress={() => router.push('/exercise/edit')} />
      </Stack.Toolbar>
      <Stack.SearchBar placeholder="Search 870+ exercises" onChangeText={(e) => setQuery(e.nativeEvent.text)} />
      <ExerciseList
        query={query}
        recent={recent ?? []}
        bottomInset={140}
        onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
        onCreate={(name) => router.push({ pathname: '/exercise/edit', params: { name } })}
      />
    </>
  );
}