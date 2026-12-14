import { router, Stack } from 'expo-router';
import { Button, Card, Menu } from 'heroui-native';
import { Alert, ScrollView, Text, View } from 'react-native';

import { HeaderButton } from '@/components/header-button';
import { Icon } from '@/components/icon';
import { deleteRoutine, type PlanItem, startWorkout } from '@/db/actions';
import { getActiveWorkout, listRoutines, type Routine } from '@/db/queries';
import { useLive } from '@/db/use-live';
import { useNow } from '@/hooks/use-now';
import { useCatalog } from '@/lib/catalog';
import { formatClock } from '@/lib/format';

async function begin(name: string, plan: PlanItem[] = []) {
  await startWorkout(name, plan);
  router.push('/workout');
}

export default function TrainScreen() {
  const active = useLive(getActiveWorkout, []);
  const routines = useLive(listRoutines, []);
  const now = useNow();

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-6 p-4 pb-32">
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderButton label="Settings" ios="gearshape" android="settings" onPress={() => router.push('/settings')} />
          ),
        }}
      />

      {active ? (
        <Card className="gap-3">
          <Card.Body>
            <Card.Description>Workout in progress</Card.Description>
            <Card.Title className="text-2xl">{active.name}</Card.Title>
            <Text className="text-3xl font-bold text-accent" style={{ fontVariant: ['tabular-nums'] }}>
              {formatClock((now - active.startedAt.getTime()) / 1000)}
            </Text>
          </Card.Body>
          <Button size="lg" onPress={() => router.push('/workout')}>
            <Button.Label>Resume</Button.Label>
          </Button>
        </Card>
      ) : (
        <Button size="lg" onPress={() => begin('Workout')}>
          <Icon ios="plus" android="add" color="white" />
          <Button.Label>Start empty workout</Button.Label>
        </Button>
      )}

      <View className="gap-3">
        <Text className="text-xl font-bold text-foreground">Routines</Text>
        {routines?.map((routine) => <RoutineCard key={routine.id} routine={routine} disabled={!!active} />)}
        {routines?.length === 0 ? (
          <Text className="text-muted">Finish a workout and save it as a routine to see it here.</Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

function RoutineCard({ routine, disabled }: { routine: Routine; disabled: boolean }) {
  const { get } = useCatalog();

  const confirmDelete = () =>
    Alert.alert(`Delete “${routine.name}”?`, 'Your workout history stays.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteRoutine(routine.id) },
    ]);

  return (
    <Card className="gap-3">
      <View className="flex-row items-start gap-2">
        <Card.Body className="flex-1">
          <Card.Title>{routine.name}</Card.Title>
          <Card.Description numberOfLines={2}>
            {routine.exercises.map((e) => get(e.exerciseId).name).join(', ')}
          </Card.Description>
        </Card.Body>
        <Menu>
          <Menu.Trigger accessibilityLabel={`${routine.name} options`} className="p-1">
            <Icon ios="ellipsis" android="more_horiz" />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Overlay />
            <Menu.Content presentation="popover" width={200} placement="bottom" align="end">
              <Menu.Item variant="danger" onPress={confirmDelete}>
                <Menu.ItemTitle>Delete routine</Menu.ItemTitle>
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu>
      </View>
      <Button
        variant="secondary"
        isDisabled={disabled}
        onPress={() => begin(routine.name, routine.exercises)}
      >
        <Button.Label>Start</Button.Label>
      </Button>
    </Card>
  );
}