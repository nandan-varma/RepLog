import { Link, router } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { begin } from '@/components/cards';
import { Glyph, type GlyphName } from '@/components/glyph';
import { MuscleMap } from '@/components/muscle-map';
import { Ring } from '@/components/ring';
import { Ticker } from '@/components/ticker';
import { Bone, Line, Panel, SkeletonScreen } from '@/components/skeleton';
import { IconButton, TopBar, TopFade } from '@/components/top-bar';
import { ActionPill, Empty, Section, Tap } from '@/components/ui';
import { deleteRoutine, duplicateRoutine, startRoutine, startWorkout } from '@/db/actions';
import { useLive } from '@/db/live';
import { getActiveWorkout, getLastRoutineId, listRoutines, type Routine, type Workout } from '@/db/queries';
import { useNow } from '@/hooks/use-now';
import { muscleLabel } from '@/data/exercise-names';
import { useCatalog } from '@/lib/catalog';
import { capitalize, formatAgo, formatClock, formatDuration } from '@/lib/format';
import { getBodyWeights } from '@/lib/health';
import { enter, enterAt, layout } from '@/lib/motion';
import { useSettings } from '@/lib/settings';
import { useWeightVersion } from '@/lib/weight-events';
import { getToday, type Today } from '@/lib/today';
import { formatCompact, formatNumber, toDisplay } from '@/lib/units';

/** SF Pro Rounded on iOS; Android keeps its system face. */
const ROUNDED = process.env.EXPO_OS === 'ios' ? 'ui-rounded' : undefined;
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' });
const monthDay = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' });

/** The routine after the one you did last in the same program, cycling; else your first routine. */
function nextRoutine(routines: Routine[], lastRoutineId: number | null) {
  const last = routines.find((r) => r.id === lastRoutineId);
  if (!last) return routines[0];
  const group = routines.filter((r) => r.folder === last.folder);
  return group[(group.indexOf(last) + 1) % group.length] ?? routines[0];
}

const estimateMinutes = (routine: Routine, restSeconds: number) =>
  Math.max(10, Math.round((routine.exercises.reduce((n, e) => n + e.sets, 0) * (restSeconds + 45)) / 60 / 5) * 5);

export default function TodayScreen() {
  const catalog = useCatalog();
  const active = useLive(getActiveWorkout, []);
  const routines = useLive(listRoutines, []);
  const lastRoutineId = useLive(getLastRoutineId, []);
  // Re-run hourly too, so the week rolls over at midnight and recovery ages without a database write.
  const hour = Math.floor(useNow(60_000) / 3_600_000);
  const today = useLive(() => getToday(catalog.get, Date.now()), [catalog, hour]);

  if (!routines || !today || active === undefined) return <TodaySkeleton />;
  const next = routines.length ? nextRoutine(routines, lastRoutineId ?? null) : undefined;

  return (
    <>
      <Animated.ScrollView contentInsetAdjustmentBehavior="automatic" showsVerticalScrollIndicator={false} contentContainerClassName="gap-6 px-4 pb-6 pt-1">
        <TopBar actions={<IconButton glyph="settings" label="Settings" href="/settings" />}>
          <Text numberOfLines={1}>
            <Text className="text-title1 font-bold text-accent" style={{ fontFamily: ROUNDED }}>
              {weekday.format(new Date())}
            </Text>
            <Text className="text-body font-semibold text-muted" style={{ fontFamily: ROUNDED }}>
              {'  '}
              {monthDay.format(new Date())}
            </Text>
          </Text>
        </TopBar>

        {active ? <ActiveCard workout={active} /> : next ? <UpNext routine={next} lastDone={today.lastDone.get(next.id)} /> : null}

        <Widgets today={today} />

        {routines.length ? (
          <Section title="Routines" action={{ label: 'Programs', onPress: () => router.push('/programs') }}>
            <View className="overflow-hidden rounded-3xl bg-surface">
              {routines.map((r, i) => (
                <RoutineRow key={r.id} routine={r} index={i} first={i === 0} lastDone={today.lastDone.get(r.id)} canStart={!active} />
              ))}
            </View>
          </Section>
        ) : (
          <Empty glyph="book" title="No routines yet" body="Add a proven program or build your own.">
            <View className="flex-row gap-2 pt-2">
              <Pill glyph="book" label="Programs" onPress={() => router.push('/programs')} />
              <Pill glyph="add" label="New routine" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} />
            </View>
          </Empty>
        )}

        <View className="flex-row gap-2">
          {!active ? <Pill glyph="bolt" label="Empty workout" onPress={() => begin(() => startWorkout('Workout'))} /> : null}
          {routines.length ? <Pill glyph="add" label="New routine" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} /> : null}
        </View>
      </Animated.ScrollView>
      <TopFade />
    </>
  );
}

/** Mirrors the page: top row, hero card, widgets, routine list, action pills. */
function TodaySkeleton() {
  return (
    <SkeletonScreen className="-mt-1 gap-6">
      <View className="min-h-11 justify-center">
        <Line size="title1" width="60%" />
      </View>
      <Panel className="gap-3 border border-transparent p-4">
        <View className="gap-1">
          <Line size="caption2" width="35%" />
          <Line size="title3" width="60%" />
        </View>
        <Line size="subhead" />
        <Line size="footnote" width="50%" />
        <Bone className="h-11 rounded-full" />
      </Panel>
      <View className="gap-3">
        <View className="flex-row gap-3">
          <Panel className="h-[104px] flex-[1.7]" />
          <Panel className="h-[104px] flex-1" />
        </View>
        <Panel className="h-[104px]" />
      </View>
      <View className="gap-3">
        <View className="px-1">
          <Line size="title3" width="35%" />
        </View>
        <Panel className="gap-3 p-3">
          {[0, 1, 2].map((i) => (
            <View key={i} className="flex-row items-center gap-3">
              <Bone className="h-11 w-11 rounded-full" />
              <View className="flex-1">
                <Line size="body" width="55%" />
                <Line size="footnote" width="75%" />
              </View>
            </View>
          ))}
        </Panel>
      </View>
      <View className="flex-row gap-2">
        <Panel className="h-12 flex-1 rounded-full" />
        <Panel className="h-12 flex-1 rounded-full" />
      </View>
    </SkeletonScreen>
  );
}

function Pill({ glyph, label, onPress }: { glyph: 'add' | 'book' | 'bolt'; label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} label={label} className="h-12 flex-1 flex-row items-center justify-center gap-1.5 rounded-full bg-surface px-3">
      <Glyph name={glyph} size={14} tone="accent" weight="semibold" />
      <Text className="text-subhead font-semibold text-foreground" numberOfLines={1}>
        {label}
      </Text>
    </Tap>
  );
}

// ─── Building blocks ─────────────────────────────────────────────────────────

/** Every Today card: one radius, one padding, so content edges line up down the page. */
function Card({ children, onPress, className, label }: { children: React.ReactNode; onPress?: () => void; className?: string; label?: string }) {
  return (
    <Tap onPress={onPress} disabled={!onPress} label={label} className={`rounded-3xl bg-surface p-4 ${className ?? ''}`}>
      {children}
    </Tap>
  );
}

/** A card's small label: glyph and words in the accent, quiet enough to let the number lead. */
function Caption({ children, glyph }: { children: string; glyph: GlyphName }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Glyph name={glyph} size={12} tone="accent" weight="semibold" />
      <Text className="text-caption2 font-semibold uppercase tracking-wide text-accent" numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

/** A big number with its unit on the same baseline. */
function Value({ value, unit, tone = 'text-foreground', size = 'text-title2' }: { value: string; unit?: string; tone?: string; size?: string }) {
  return (
    <Text numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
      <Text className={`${size} font-bold ${tone}`}>{value}</Text>
      {unit ? <Text className="text-subhead font-semibold text-muted"> {unit}</Text> : null}
    </Text>
  );
}

// ─── Hero ────────────────────────────────────────────────────────────────────

function ActiveCard({ workout }: { workout: Workout }) {
  const now = useNow();
  const all = workout.exercises.flatMap((e) => e.sets);
  const done = all.filter((s) => s.done).length;
  return (
    <Animated.View entering={enter} layout={layout}>
      <Tap onPress={() => router.push('/workout/active')} className="gap-3 rounded-3xl border border-accent/50 bg-surface p-4">
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Caption glyph="bolt">In progress</Caption>
            <Text className="text-title3 font-bold text-foreground" numberOfLines={1}>
              {workout.name}
            </Text>
          </View>
          <Ticker value={formatClock((now - workout.startedAt.getTime()) / 1000)} className="text-title1 font-bold text-accent" />
        </View>
        <View className="flex-row items-center gap-3">
          <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-default">
            <View className="h-full rounded-full bg-accent" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
          </View>
          <Text className="text-footnote font-semibold text-muted" style={{ fontVariant: ['tabular-nums'] }}>
            {done}/{all.length} sets
          </Text>
        </View>
        <ActionPill glyph="play" label="Resume" />
      </Tap>
    </Animated.View>
  );
}

function UpNext({ routine, lastDone }: { routine: Routine; lastDone?: Date }) {
  const { get } = useCatalog();
  const { restSeconds } = useSettings();
  const sets = routine.exercises.reduce((n, e) => n + e.sets, 0);
  return (
    <Animated.View entering={enter} layout={layout}>
      <View className="gap-3 rounded-3xl border border-accent/50 bg-surface p-4">
        <View className="flex-row items-center justify-between gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Caption glyph="play">{routine.folder ? `Up next · ${routine.folder}` : 'Up next'}</Caption>
            <Text className="text-title3 font-bold text-foreground" numberOfLines={1}>
              {routine.name}
            </Text>
          </View>
          <Value value={`~${estimateMinutes(routine, restSeconds)}`} unit="min" tone="text-accent" />
        </View>
        <Text className="text-subhead text-foreground/80" numberOfLines={2}>
          {routine.exercises.map((e) => get(e.exerciseId).name).join(' · ')}
        </Text>
        <Text className="text-footnote text-muted">
          {routine.exercises.length} exercises · {sets} sets{lastDone ? ` · last done ${formatAgo(lastDone)}` : ''}
        </Text>
        <Tap onPress={() => begin(() => startRoutine(routine.id))} className="rounded-full">
          <ActionPill glyph="play" label="Start workout" />
        </Tap>
      </View>
    </Animated.View>
  );
}

// ─── Widgets ─────────────────────────────────────────────────────────────────

/** Latest Health weigh-in and the change over about four weeks. */
async function latestWeight() {
  const weights = await getBodyWeights(60);
  const monthAgo = weights.find((w) => w.date.getTime() <= Date.now() - 28 * 86_400_000);
  return { latest: weights[0], change: weights[0] && monthAgo ? weights[0].kg - monthAgo.kg : null };
}

function Widgets({ today }: { today: Today }) {
  const { weeklyGoal, unit, health } = useSettings();
  const weightVersion = useWeightVersion();
  const weight = useLive(() => (health ? latestWeight() : Promise.resolve(null)), [health, weightVersion]);
  const todayIndex = (new Date().getDay() + 6) % 7;
  const latest = weight?.latest;
  const change = weight?.change ?? null;

  return (
    <Animated.View entering={enterAt(1)} className="gap-3">
      <View className="flex-row gap-3">
        <Card className="flex-[1.7] gap-3" onPress={() => router.push('/history')} label="This week">
          <Caption glyph="calendar">This week</Caption>
          <View className="flex-row items-center gap-3">
            <Ring progress={today.workoutsThisWeek / weeklyGoal} size={48} stroke={6}>
              <Text className="text-footnote font-bold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                {today.workoutsThisWeek}/{weeklyGoal}
              </Text>
            </Ring>
            <View className="min-w-0 flex-1 flex-row justify-between">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <View key={i} className="items-center gap-1">
                  <View className={`h-2 w-2 rounded-full ${today.week[i] ? 'bg-accent' : i === todayIndex ? 'border border-accent' : 'bg-default'}`} />
                  <Text className={`text-caption2 font-semibold ${i === todayIndex ? 'text-accent' : 'text-muted'}`}>{d}</Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
        {/* Value pinned to the bottom, level with the week dots beside it, so the card has no dead space. */}
        <Card className="flex-1 justify-between gap-1" onPress={() => router.navigate('/progress')} label="Streak">
          <Caption glyph="flame">Streak</Caption>
          {today.streakWeeks ? (
            <Value value={String(today.streakWeeks)} unit={today.streakWeeks === 1 ? 'week' : 'weeks'} tone="text-accent" size="text-large-title" />
          ) : (
            <Text className="text-footnote text-muted">Train this week to start one.</Text>
          )}
        </Card>
      </View>

      {today.recovering.length || today.ready.length ? (
        <Card className="flex-row items-center gap-4">
          <MuscleMap muscles={Object.fromEntries(today.recovering.map((m) => [m.muscle, m.hours < 24 ? 3 : 2]))} height={72} />
          <View className="min-w-0 flex-1 gap-1.5">
            <Caption glyph="heart">Recovery</Caption>
            {today.recovering.length ? (
              <Text className="text-subhead text-muted" numberOfLines={2}>
                <Text className="font-semibold text-foreground">Recovering </Text>
                {today.recovering.map((m) => muscleLabel(m.muscle)).join(', ')}
              </Text>
            ) : null}
            <Text className="text-subhead text-muted" numberOfLines={2}>
              <Text className="font-semibold text-success">Ready </Text>
              {today.ready.length ? today.ready.slice(0, 4).map(muscleLabel).join(', ') : 'Everything else'}
            </Text>
          </View>
        </Card>
      ) : null}

      <View className="flex-row gap-3">
        {health ? (
          <Card className="flex-1 gap-1.5" onPress={() => router.push('/weigh')} label="Body weight">
            <Caption glyph="scale">Body weight</Caption>
            {latest ? (
              <>
                <Value value={formatNumber(toDisplay(latest.kg, unit))} unit={unit} />
                <Text className="text-footnote text-muted" numberOfLines={1}>
                  {change != null ? `${change > 0 ? '+' : change < 0 ? '−' : '±'}${formatNumber(Math.abs(toDisplay(change, unit)))} ${unit} in 4 weeks` : formatAgo(latest.date)}
                </Text>
              </>
            ) : (
              <Text className="text-subhead font-semibold text-accent">Log weight</Text>
            )}
          </Card>
        ) : null}
        <Card className="flex-1 gap-1.5" onPress={today.last ? () => router.push({ pathname: '/workout/[id]', params: { id: today.last!.id } }) : undefined} label="Last workout">
          <Caption glyph="dumbbell">Last workout</Caption>
          {today.last ? (
            <>
              <Text className="text-body font-semibold text-foreground" numberOfLines={1}>
                {today.last.name}
              </Text>
              <Text className="text-footnote text-muted" numberOfLines={2}>
                {capitalize(formatAgo(today.last.startedAt))} · {formatDuration(today.last.endedAt!.getTime() - today.last.startedAt.getTime())}
                {today.last.volume ? ` · ${formatCompact(toDisplay(today.last.volume, unit))} ${unit}` : ''}
              </Text>
            </>
          ) : (
            <Text className="text-footnote text-muted">Your first workout shows up here.</Text>
          )}
        </Card>
      </View>
    </Animated.View>
  );
}
// ─── Routines ────────────────────────────────────────────────────────────────

function RoutineRow({ routine, index, first, lastDone, canStart }: { routine: Routine; index: number; first: boolean; lastDone?: Date; canStart: boolean }) {
  const sets = routine.exercises.reduce((n, e) => n + e.sets, 0);
  const confirmDelete = () =>
    Alert.alert(`Delete “${routine.name}”?`, 'Workouts you logged with it stay in your history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteRoutine(routine.id) },
    ]);
  return (
    <Animated.View entering={enterAt(index)} layout={layout}>
      {first ? null : <View className="ml-16 h-px bg-border" />}
      <Link href={{ pathname: '/routine/[id]', params: { id: routine.id } }} asChild>
        <Link.Trigger withAppleZoom>
          <Tap className="flex-row items-center gap-3 py-3 pl-3 pr-4">
            <Tap
              label={`Start ${routine.name}`}
              disabled={!canStart}
              onPress={() => begin(() => startRoutine(routine.id))}
              className={`h-11 w-11 items-center justify-center rounded-full bg-accent/12 ${canStart ? '' : 'opacity-40'}`}
            >
              <Glyph name="play" size={14} tone="accent" />
            </Tap>
            <View className="min-w-0 flex-1">
              <Text className="text-body font-semibold text-foreground" numberOfLines={1}>
                {routine.name}
              </Text>
              <Text className="text-footnote text-muted" numberOfLines={1}>
                {routine.exercises.length} exercises · {sets} sets{lastDone ? ` · ${formatAgo(lastDone)}` : ''}
              </Text>
            </View>
            <Glyph name="chevronRight" size={13} tone="muted" />
          </Tap>
        </Link.Trigger>
        <Link.Menu>
          <Link.MenuAction title="Start workout" icon="play.fill" disabled={!canStart} onPress={() => begin(() => startRoutine(routine.id))} />
          <Link.MenuAction title="Duplicate" icon="plus.square.on.square" onPress={() => duplicateRoutine(routine.id)} />
          <Link.MenuAction title="Delete" icon="trash" destructive onPress={confirmDelete} />
        </Link.Menu>
      </Link>
    </Animated.View>
  );
}