import { router, Stack } from 'expo-router';
import { Button } from 'heroui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList } from '@/components/exercise-list';
import { addExercises, createCustomExercise } from '@/db/actions';
import { getActiveWorkout } from '@/db/queries';

export default function AddExerciseScreen() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const insets = useSafeAreaInsets();

  const toggle = (id: string) =>
    setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  const add = async (ids: string[]) => {
    const workout = await getActiveWorkout();
    if (!workout) throw new Error('No workout in progress');
    await addExercises(workout.id, ids.map((exerciseId) => ({ exerciseId })));
    router.back();
  };

  const create = async (name: string) => {
    const id = await createCustomExercise(name);
    setSelected((current) => [...current, id]);
    setQuery('');
  };

  return (
    <View className="flex-1">
      <Stack.SearchBar
        placeholder="Search exercises"
        hideWhenScrolling={false}
        onChangeText={(e) => setQuery(e.nativeEvent.text)}
      />
      <ExerciseList
        query={query}
        selected={selected}
        onPress={(e) => toggle(e.id)}
        onCreate={create}
        bottomInset={120}
      />
      {selected.length ? (
        <View className="absolute inset-x-4" style={{ bottom: insets.bottom + 12 }}>
          <Button size="lg" onPress={() => add(selected)}>
            <Button.Label>
              Add {selected.length} {selected.length === 1 ? 'exercise' : 'exercises'}
            </Button.Label>
          </Button>
        </View>
      ) : null}
    </View>
  );
}