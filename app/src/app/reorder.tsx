import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import Sortable from 'react-native-sortables';

import { ExerciseThumb } from '@/components/exercise-thumb';
import { Glyph } from '@/components/glyph';
import { Bone, Line, Panel, SkeletonScreen } from '@/components/skeleton';
import { reorderExercises, reorderRoutineExercises } from '@/db/actions';
import { useLive } from '@/db/live';
import { getRoutine, getWorkout } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';

/** Drag to reorder a workout's (workout=id) or a routine's (routine=id) exercises. */
export default function Reorder() {
  const params = useLocalSearchParams<{ workout?: string; routine?: string }>();
  const { get } = useCatalog();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const items = useLive(async () => {
    const list = params.routine
      ? (await getRoutine(Number(params.routine)))?.exercises
      : (await getWorkout(Number(params.workout)))?.exercises;
    return (list ?? []).map(({ id, exerciseId }) => ({ id, exerciseId }));
  }, [params.routine, params.workout]);

  if (!items) return <ReorderSkeleton />;

  return (
    <Animated.ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerClassName="px-4 pb-10 pt-4">
      <Text className="px-1 pb-3 text-subhead text-muted">Hold and drag to change the order.</Text>
      <Sortable.Grid
        columns={1}
        data={items}
        rowGap={8}
        scrollableRef={scroll}
        keyExtractor={(item) => String(item.id)}
        onDragStart={() => haptic.light()}
        onDragEnd={({ data }) => {
          haptic.tap();
          const ids = data.map((i) => i.id);
          return params.routine ? reorderRoutineExercises(ids) : reorderExercises(ids);
        }}
        renderItem={({ item }) => {
          const exercise = get(item.exerciseId);
          return (
            <View className="h-16 flex-row items-center gap-3 rounded-2xl bg-surface px-3">
              <ExerciseThumb exercise={exercise} size={40} />
              <Text className="min-w-0 flex-1 text-body font-medium text-foreground" numberOfLines={1}>
                {exercise.name}
              </Text>
              <Glyph name="handle" tone="muted" />
            </View>
          );
        }}
      />
    </Animated.ScrollView>
  );
}
function ReorderSkeleton() {
  return (
    <SkeletonScreen className="gap-2 pt-2">
      {[0, 1, 2, 3].map((i) => (
        <Panel key={i} className="h-16 flex-row items-center gap-3 rounded-2xl px-3">
          <Bone className="h-10 w-10 rounded-xl" />
          <View className="flex-1">
            <Line size="body" width="60%" />
          </View>
        </Panel>
      ))}
    </SkeletonScreen>
  );
}
