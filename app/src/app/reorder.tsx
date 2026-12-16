import { useLocalSearchParams } from 'expo-router';
import { useToast } from 'heroui-native';
import { Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Sortable from 'react-native-sortables';

import { ExerciseThumb } from '@/components/exercise-thumb';
import { Glyph } from '@/components/glyph';
import { HeaderActions } from '@/components/header-actions';
import { Bone, Line, Panel, SkeletonScreen } from '@/components/skeleton';
import { ActionButton, Empty, Screen } from '@/components/ui';
import { reorderExercises, reorderRoutineExercises } from '@/db/actions';
import { useLive } from '@/db/live';
import { getRoutine, getWorkout } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';
import { enterAt } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

/** Drag to reorder a workout's (workout=id) or a routine's (routine=id) exercises. */
export default function Reorder() {
  const params = useLocalSearchParams<{ workout?: string; routine?: string }>();
  const { get } = useCatalog();
  const { bottom } = useSafeAreaInsets();
  const { toast } = useToast();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const items = useLive(async () => {
    const list = params.routine
      ? (await getRoutine(Number(params.routine)))?.exercises
      : (await getWorkout(Number(params.workout)))?.exercises;
    return (list ?? []).map(({ id, exerciseId }) => ({ id, exerciseId }));
  }, [params.routine, params.workout], params.routine ? ['routines', 'routine_exercises'] : ['workouts', 'workout_exercises', 'sets']);

  if (!items) return <ReorderSkeleton />;
  if (!items.length) {
    return (
      <Screen>
        <Empty glyph="list" title="No exercises to reorder" body="Add exercises first, then come back to change their order.">
          <View className="self-stretch"><ActionButton label="Go back" onPress={dismiss} /></View>
        </Empty>
      </Screen>
    );
  }

  return (
    <>
      <HeaderActions right={[{ label: 'Done', style: 'done', onPress: dismiss }]} />
      <Animated.ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerClassName="px-4 pt-4"
        contentContainerStyle={process.env.EXPO_OS === 'ios' ? undefined : { paddingBottom: bottom }}
      >
        <Text className="px-1 pb-3 text-subhead text-muted">Hold and drag to change the order.</Text>
        <Sortable.Grid
          columns={1}
          data={items}
          rowGap={8}
          scrollableRef={scroll}
          keyExtractor={(item) => String(item.id)}
          onDragStart={() => haptic.light()}
          onDragEnd={async ({ data }) => {
            const ids = data.map((item) => item.id);
            if (ids.every((id, index) => id === items[index]?.id)) return;
            try {
              await (params.routine ? reorderRoutineExercises(ids) : reorderExercises(ids));
              haptic.success();
              toast.show({ variant: 'success', label: 'Order saved' });
            } catch (e) {
              haptic.error();
              toast.show({ variant: 'danger', label: 'Couldn’t save order', description: (e as Error).message });
            }
          }}
          renderItem={({ item, index }) => {
            const exercise = get(item.exerciseId);
            return (
              <Animated.View entering={enterAt(index)} className="min-h-16 flex-row items-center gap-3 rounded-2xl bg-surface px-3 py-2">
                <ExerciseThumb exercise={exercise} size={40} />
                <Text className="min-w-0 flex-1 text-body font-medium text-foreground">
                  {exercise.name}
                </Text>
                <Glyph name="handle" tone="muted" />
              </Animated.View>
            );
          }}
        />
      </Animated.ScrollView>
    </>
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
