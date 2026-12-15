import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList } from '@/components/exercise-list';
import { Glyph } from '@/components/glyph';
import { IconButton } from '@/components/top-bar';
import { useLive } from '@/db/live';
import { getRecentExerciseIds } from '@/db/queries';

export default function ExercisesScreen() {
  const [query, setQuery] = useState('');
  const recent = useLive(() => getRecentExerciseIds(), []);
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View className="flex-1">
      {/* Search and create stay pinned: they're why you open this tab. */}
      <View className="flex-row items-center gap-2 px-4 pb-2" style={{ paddingTop: top + 4 }}>
        <View className="h-11 min-w-0 flex-1 flex-row items-center gap-2 rounded-full bg-surface px-4">
          <Glyph name="search" size={15} tone="muted" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search 870+ exercises"
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="Search exercises"
            className="min-w-0 flex-1 text-foreground"
            style={{ height: 44, fontSize: 16, lineHeight: 20, paddingVertical: 0 }}
            placeholderTextColorClassName="accent-muted"
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQuery('')}>
              <Glyph name="close" size={13} tone="muted" weight="bold" />
            </Pressable>
          ) : null}
        </View>
        <IconButton glyph="add" label="New exercise" tone="accent" onPress={() => router.push('/exercise/edit')} />
      </View>
      <ExerciseList
        query={query}
        recent={recent ?? []}
        bottomInset={bottom + 8}
        insetTop={false}
        onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
        onCreate={(name) => router.push({ pathname: '/exercise/edit', params: { name } })}
      />
    </View>
  );
}