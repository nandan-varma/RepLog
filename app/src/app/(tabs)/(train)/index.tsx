import { router, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { begin, RoutineCard } from '@/components/cards';
import { Glyph } from '@/components/glyph';
import { Empty, Section, Tap } from '@/components/ui';
import { startRoutine, startWorkout } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, getLastRoutineId, listRoutines, listWorkouts, type Routine, type Workout, type WorkoutSummary } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { useCatalog } from '@/lib/catalog';
import { formatClock, greeting, startOfDay } from '@/lib/format';
import { enter, layout } from '@/lib/motion';
import { useSettings } from '@/lib/settings';

const DAY = 86_400_000;

/** The routine after the one you did last in the same program, cycling; else your first routine. */
function nextRoutine(routines: Routine[], lastRoutineId: number | null) {
  const last = routines.find((r) => r.id === lastRoutineId);
  if (!last) return routines[0];
  const group = routines.filter((r) => r.folder === last.folder);
  return group[(group.indexOf(last) + 1) % group.length] ?? routines[0];
}

export default function TrainScreen() {
  const settings = useSettings();
  const active = useLive(getActiveWorkout, []);
  const routines = useLive(listRoutines, []);
  const recent = useLive(() => listWorkouts(60), []);
  const lastRoutineId = useLive(getLastRoutineId, []);

  if (!routines || !recent || active === undefined) return null;

  const folders = new Map<string, Routine[]>();
  for (const r of routines) folders.set(r.folder ?? 'My routines', [...(folders.get(r.folder ?? 'My routines') ?? []), r]);
  const next = routines.length ? nextRoutine(routines, lastRoutineId ?? null) : undefined;

  return (
    <>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon="gearshape" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
      </Stack.Toolbar>
      <Animated.ScrollView
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="gap-7 px-4 pb-36 pt-1"
      >
        <Animated.View entering={enter} className="gap-3">
          <Text className="px-1 text-lg font-medium text-muted" numberOfLines={1}>
            {greeting(settings.name)}
          </Text>
          <WeekStrip workouts={recent} />
        </Animated.View>

        {active ? <ActiveCard workout={active} /> : next ? <UpNext routine={next} /> : null}

        {routines.length ? (
          [...folders].map(([folder, list]) => (
            <Section key={folder} title={folder}>
              <View className="-m-1.5 flex-row flex-wrap">
                {list.map((r, i) => (
                  <RoutineCard key={r.id} routine={r} index={i} />
                ))}
              </View>
            </Section>
          ))
        ) : (
          <Empty glyph="book" title="No routines yet" body="Add a proven program or build your own.">
            <View className="flex-row gap-2 pt-2">
              <Pill glyph="book" label="Programs" onPress={() => router.push('/programs')} />
              <Pill glyph="add" label="New routine" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} />
            </View>
          </Empty>
        )}

        <View className="flex-row gap-2">
          <Pill glyph="add" label="New routine" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} />
          <Pill glyph="book" label="Programs" onPress={() => router.push('/programs')} />
          {!active ? <Pill glyph="bolt" label="Empty workout" onPress={() => begin(() => startWorkout('Workout'))} /> : null}
        </View>
      </Animated.ScrollView>
    </>
  );
}

function Pill({ glyph, label, onPress }: { glyph: 'add' | 'book' | 'bolt'; label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} className="h-11 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-surface px-3">
      <Glyph name={glyph} size={14} tone="accent" weight="semibold" />
      <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
        {label}
      </Text>
    </Tap>
  );
}

function WeekStrip({ workouts }: { workouts: WorkoutSummary[] }) {
  const today = startOfDay(new Date());
  const monday = new Date(today.getTime() - ((today.getDay() + 6) % 7) * DAY);
  const trained = new Set(workouts.map((w) => startOfDay(w.startedAt).getTime()));
  const weeks = new Set(workouts.map((w) => startOfDay(new Date(w.startedAt.getTime() - ((w.startedAt.getDay() + 6) % 7) * DAY)).getTime()));
  let streak = 0;
  for (let t = weeks.has(monday.getTime()) ? monday.getTime() : monday.getTime() - 7 * DAY; weeks.has(t); t -= 7 * DAY) streak++;

  return (
    <View className="flex-row items-center gap-3 rounded-3xl bg-surface p-3">
      <View className="flex-1 flex-row justify-between">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, i) => {
          const t = monday.getTime() + i * DAY;
          const done = trained.has(t);
          const isToday = t === today.getTime();
          return (
            <View key={i} className="items-center gap-1">
              <Text className={`text-[11px] font-semibold ${isToday ? 'text-accent' : 'text-muted'}`}>{label}</Text>
              <View className={`h-8 w-8 items-center justify-center rounded-full ${done ? 'bg-accent' : isToday ? 'border-2 border-accent' : 'bg-default'}`}>
                {done ? <Glyph name="check" size={13} tone="accent-foreground" weight="bold" /> : null}
              </View>
            </View>
          );
        })}
      </View>
      <View className="w-px self-stretch bg-border" />
      <View className="w-14 items-center">
        <Glyph name="flame" size={22} tone={streak ? 'accent' : 'muted'} />
        <Text className="text-lg font-bold text-foreground">{streak}</Text>
        <Text className="text-[10px] font-semibold uppercase text-muted">{streak === 1 ? 'week' : 'weeks'}</Text>
      </View>
    </View>
  );
}

function ActiveCard({ workout }: { workout: Workout }) {
  const now = useNow();
  const all = workout.exercises.flatMap((e) => e.sets);
  const done = all.filter((s) => s.done).length;
  return (
    <Animated.View entering={enter} layout={layout}>
      <Tap onPress={() => router.push('/workout/active')} className="gap-4 rounded-[28px] bg-accent p-5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-widest text-accent-foreground/80">In progress</Text>
          <Text className="text-xs font-semibold text-accent-foreground/80">
            {done}/{all.length} sets
          </Text>
        </View>
        <View>
          <Text className="text-2xl font-bold text-accent-foreground" numberOfLines={1}>
            {workout.name}
          </Text>
          <Text className="text-5xl font-bold text-accent-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {formatClock((now - workout.startedAt.getTime()) / 1000)}
          </Text>
        </View>
        <View className="h-1.5 overflow-hidden rounded-full bg-accent-foreground/25">
          <View className="h-full rounded-full bg-accent-foreground" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
        </View>
        <View className="h-12 flex-row items-center justify-center gap-2 rounded-full bg-accent-foreground">
          <Glyph name="play" size={14} tone="accent" />
          <Text className="text-base font-bold text-accent">Resume</Text>
        </View>
      </Tap>
    </Animated.View>
  );
}

function UpNext({ routine }: { routine: Routine }) {
  const { get } = useCatalog();
  const { restSeconds } = useSettings();
  const sets = routine.exercises.reduce((n, e) => n + e.sets, 0);
  const minutes = Math.max(10, Math.round((sets * (restSeconds + 45)) / 60 / 5) * 5);
  return (
    <Animated.View entering={enter} layout={layout}>
      <View className="gap-4 rounded-[28px] bg-accent p-5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-widest text-accent-foreground/80">Up next</Text>
          {routine.folder ? (
            <Text className="max-w-[60%] text-xs font-semibold text-accent-foreground/80" numberOfLines={1}>
              {routine.folder}
            </Text>
          ) : null}
        </View>
        <View className="gap-1">
          <Text className="text-3xl font-bold text-accent-foreground" numberOfLines={2}>
            {routine.name}
          </Text>
          <Text className="text-sm font-medium text-accent-foreground/80">
            {routine.exercises.length} exercises · {sets} sets · ~{minutes} min
          </Text>
        </View>
        <Text className="text-[15px] leading-6 text-accent-foreground/90" numberOfLines={3}>
          {routine.exercises.map((e) => get(e.exerciseId).name).join('  ·  ')}
        </Text>
        <Tap onPress={() => begin(() => startRoutine(routine.id))} className="h-12 flex-row items-center justify-center gap-2 rounded-full bg-accent-foreground">
          <Glyph name="play" size={14} tone="accent" />
          <Text className="text-base font-bold text-accent">Start workout</Text>
        </Tap>
      </View>
    </Animated.View>
  );
}