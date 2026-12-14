import { router } from 'expo-router';
import { Button, Card, Menu } from 'heroui-native';
import { Pressable, Text, View } from 'react-native';

import { addSet, removeExercise } from '@/db/actions';
import { getLastSets, type Unit, type WorkoutExercise } from '@/db/queries';
import { useLive } from '@/db/use-live';
import { useCatalog } from '@/lib/catalog';
import { formatSet } from '@/lib/units';

import { Icon } from './icon';
import { SetRow } from './set-row';

interface ExerciseCardProps {
  exercise: WorkoutExercise;
  workoutId: number;
  unit: Unit;
}

export function ExerciseCard({ exercise, workoutId, unit }: ExerciseCardProps) {
  const { get } = useCatalog();
  const info = get(exercise.exerciseId);
  const last = useLive(() => getLastSets(exercise.exerciseId), [exercise.exerciseId]);

  let working = 0;
  const numbers = exercise.sets.map((s) => (s.kind === 'warmup' ? 0 : ++working));

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-2">
        <Pressable
          className="flex-1"
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.exerciseId } })}
        >
          <Text className="text-lg font-semibold text-accent">{info.name}</Text>
          {last?.length ? (
            <Text className="text-sm text-muted" numberOfLines={1}>
              Last: {last.map((s) => formatSet(s.weight, s.reps, unit)).join(' · ')}
            </Text>
          ) : (
            <Text className="text-sm text-muted">First time — nice.</Text>
          )}
        </Pressable>
        <Menu>
          <Menu.Trigger accessibilityLabel="Exercise options" className="p-1">
            <Icon ios="ellipsis" android="more_horiz" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Overlay />
            <Menu.Content presentation="popover" width={200} placement="bottom" align="end">
              <Menu.Item variant="danger" onPress={() => removeExercise(exercise.id)}>
                <Menu.ItemTitle>Remove exercise</Menu.ItemTitle>
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu>
      </View>

      <View className="flex-row gap-2 px-1">
        <Text className="w-10 text-center text-xs font-medium uppercase text-muted">Set</Text>
        <Text className="flex-1 text-center text-xs font-medium uppercase text-muted">{unit}</Text>
        <Text className="flex-1 text-center text-xs font-medium uppercase text-muted">Reps</Text>
        <View className="w-12" />
      </View>

      <View className="gap-1.5">
        {exercise.sets.map((set, i) => (
          <SetRow key={`${set.id}-${unit}`} set={set} number={numbers[i]} workoutId={workoutId} unit={unit} />
        ))}
      </View>

      <Button variant="ghost" size="sm" onPress={() => addSet(exercise.id)}>
        <Button.Label>Add set</Button.Label>
      </Button>
    </Card>
  );
}