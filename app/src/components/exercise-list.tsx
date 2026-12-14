import { Image as ExpoImage } from 'expo-image';
import { Chip } from 'heroui-native';
import { LegendList } from '@legendapp/list/react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { type Exercise, MUSCLE_OPTIONS } from 'replog-shared';
import { withUniwind } from 'uniwind';

import { exerciseImageUrl, useCatalog } from '@/lib/catalog';

import { Icon } from './icon';

const Image = withUniwind(ExpoImage);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface ExerciseListProps {
  query: string;
  selected?: string[];
  onPress: (exercise: Exercise) => void;
  /** Shown when the search has text, to add it as a custom exercise. */
  onCreate?: (name: string) => void;
  bottomInset?: number;
}

export function ExerciseList({ query, selected, onPress, onCreate, bottomInset = 0 }: ExerciseListProps) {
  const { search } = useCatalog();
  const [muscle, setMuscle] = useState<string | null>(null);
  const results = useMemo(() => search(query, muscle), [search, query, muscle]);
  const canCreate = onCreate && query.trim() && !results.some((e) => e.name.toLowerCase() === query.trim().toLowerCase());

  return (
    <LegendList
      data={results}
      keyExtractor={(e) => e.id}
      estimatedItemSize={68}
      recycleItems
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottomInset }}
      ListHeaderComponent={
        <View className="gap-2 pb-2">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 py-2">
            {MUSCLE_OPTIONS.map((m) => (
              <Chip
                key={m}
                size="md"
                variant={muscle === m ? 'primary' : 'secondary'}
                color={muscle === m ? 'accent' : 'default'}
                onPress={() => setMuscle(muscle === m ? null : m)}
              >
                <Chip.Label>{capitalize(m)}</Chip.Label>
              </Chip>
            ))}
          </ScrollView>
          {canCreate ? (
            <Pressable onPress={() => onCreate(query.trim())} className="mx-4 flex-row items-center gap-3 rounded-2xl bg-surface p-3">
              <View className="h-11 w-11 items-center justify-center rounded-xl bg-accent/15">
                <Icon ios="plus" android="add" />
              </View>
              <Text className="flex-1 text-base text-foreground">
                Create “<Text className="font-semibold">{query.trim()}</Text>”
              </Text>
            </Pressable>
          ) : null}
        </View>
      }
      ListEmptyComponent={
        canCreate ? null : <Text className="p-8 text-center text-muted">No exercises match.</Text>
      }
      renderItem={({ item }) => (
        <ExerciseRow exercise={item} selected={selected?.includes(item.id)} onPress={() => onPress(item)} />
      )}
    />
  );
}

function ExerciseRow({ exercise, selected, onPress }: { exercise: Exercise; selected?: boolean; onPress: () => void }) {
  const detail = [exercise.primaryMuscles[0], exercise.equipment].filter(Boolean).map((s) => capitalize(s!)).join(' · ');
  return (
    <Pressable onPress={onPress} className="flex-row items-center gap-3 px-4 py-2 active:opacity-70">
      {exercise.images[0] ? (
        <Image
          source={exerciseImageUrl(exercise.images[0])}
          className="h-13 w-13 rounded-xl bg-default"
          contentFit="cover"
          transition={150}
          recyclingKey={exercise.id}
        />
      ) : (
        <View className="h-13 w-13 items-center justify-center rounded-xl bg-default">
          <Icon ios="figure.strengthtraining.traditional" android="fitness_center" />
        </View>
      )}
      <View className="flex-1">
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {exercise.name}
        </Text>
        {detail ? <Text className="text-sm text-muted">{detail}</Text> : null}
      </View>
      {selected !== undefined ? (
        <View className={`h-7 w-7 items-center justify-center rounded-full ${selected ? 'bg-accent' : 'border border-border'}`}>
          {selected ? <Icon ios="checkmark" android="check" size={14} color="white" /> : null}
        </View>
      ) : null}
    </Pressable>
  );
}