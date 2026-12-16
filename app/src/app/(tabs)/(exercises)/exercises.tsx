import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList, ExerciseListSkeleton } from '@/components/exercise-list';
import { SearchField } from '@/components/search-field';
import { IconButton } from '@/components/top-bar';
import { useLive } from '@/db/live';
import { getRecentExerciseIds } from '@/db/queries';
import { enter } from '@/lib/motion';

export default function ExercisesScreen() {
  const [query, setQuery] = useState('');
  const recent = useLive(() => getRecentExerciseIds(), [], ['workouts', 'workout_exercises']);
  const { top, bottom } = useSafeAreaInsets();
  return (
    <Animated.View entering={enter} className="flex-1">
      {/* Search and create stay pinned: they're why you open this tab. */}
      <View className="flex-row items-center gap-2 px-4 pb-2" style={{ paddingTop: top + 4 }}>
        <SearchField value={query} onChangeText={setQuery} />
        <IconButton glyph="add" label="New exercise" tone="accent" onPress={() => router.push('/exercise/edit')} />
      </View>
      {recent === undefined ? <ExerciseListSkeleton /> : (
        <ExerciseList
          query={query}
          recent={recent}
          onClearQuery={() => setQuery('')}
          bottomInset={bottom + 8}
          insetTop={false}
          onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
          onCreate={(name) => router.push({ pathname: '/exercise/edit', params: { name } })}
        />
      )}
    </Animated.View>
  );
}