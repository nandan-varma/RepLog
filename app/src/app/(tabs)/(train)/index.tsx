import { router } from 'expo-router';
import { useToast } from 'heroui-native';
import { Text, View } from 'react-native';

import { begin } from '@/components/cards';
import { ActiveCard, UpNext } from '@/components/today/hero';
import { Routines, nextRoutine } from '@/components/today/routines';
import { TodaySkeleton } from '@/components/today/today-skeleton';
import { Widgets } from '@/components/today/widgets';
import { IconButton, TopBar, TopFade } from '@/components/top-bar';
import { ActionButton, Screen } from '@/components/ui';
import { startRoutine, startWorkout } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, getLastRoutineId, listRoutines } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { useCurrentHour } from '@/lib/current-hour';
import { haptic } from '@/lib/haptics';
import { getToday } from '@/lib/today';

const ROUNDED = process.env.EXPO_OS === 'ios' ? 'ui-rounded' : undefined;
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const monthDay = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' });
const workoutTables = ['workouts', 'workout_exercises', 'sets'];

export default function TodayScreen() {
  const catalog = useCatalog();
  const { toast } = useToast();
  const active = useLive(getActiveWorkout, [], workoutTables);
  const routines = useLive(listRoutines, [], ['routines', 'routine_exercises']);
  const lastRoutineId = useLive(getLastRoutineId, [], ['workouts']);
  const hour = useCurrentHour();
  const today = useLive(() => getToday(catalog.get, Date.now()), [catalog, hour], workoutTables);

  if (!routines || !today || active === undefined || lastRoutineId === undefined) return <TodaySkeleton />;
  const next = nextRoutine(routines, lastRoutineId);
  const date = new Date(hour);
  const onStartRoutine = (id: number) => {
    if (!active) {
      void begin(() => startRoutine(id));
      return;
    }

    haptic.error();
    toast.show({
      variant: 'warning',
      label: 'Finish your current workout first',
      actionLabel: 'Open workout',
      onActionPress: ({ hide }) => {
        hide();
        router.push('/workout/active');
      },
    });
  };

  return (
    <>
      <Screen contentContainerClassName="pt-1">
        <TopBar actions={<IconButton glyph="settings" label="Settings" href="/settings" />}>
          <Text>
            <Text className="text-title1 font-bold text-accent" style={{ fontFamily: ROUNDED }}>{weekday.format(date)}</Text>
            <Text className="text-body font-semibold text-muted" style={{ fontFamily: ROUNDED }}>{'  '}{monthDay.format(date)}</Text>
          </Text>
        </TopBar>

        {active ? (
          <ActiveCard workout={active} />
        ) : next ? (
          <UpNext routine={next} lastDone={today.lastDone.get(next.id)} onStart={() => onStartRoutine(next.id)} />
        ) : null}

        <Widgets today={today} date={date} />
        <Routines routines={routines} lastDone={today.lastDone} canStart={!active} onStart={onStartRoutine} />

        <View className="flex-row gap-2">
          {!active ? (
            <View className="flex-1">
              <ActionButton glyph="bolt" label="Empty workout" onPress={() => begin(() => startWorkout('Workout'))} />
            </View>
          ) : null}
          {routines.length ? (
            <View className="flex-1">
              <ActionButton glyph="add" label="New routine" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} />
            </View>
          ) : null}
        </View>
      </Screen>
      <TopFade />
    </>
  );
}
