import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { ExerciseList } from '@/components/exercise-list';

export default function ExercisesScreen() {
  const [query, setQuery] = useState('');
  return (
    <>
      <Stack.SearchBar placeholder="Search exercises" onChangeText={(e) => setQuery(e.nativeEvent.text)} />
      <ExerciseList
        query={query}
        bottomInset={120}
        onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
      />
    </>
  );
}