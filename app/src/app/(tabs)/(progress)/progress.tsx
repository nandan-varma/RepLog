import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { WorkoutCard } from '@/components/cards';
import { Bars, TrendChart } from '@/components/charts';
import { Glyph } from '@/components/glyph';
import { Heatmap } from '@/components/heatmap';
import { MuscleMap } from '@/components/muscle-map';
import { Line, Panel, SkeletonScreen, WorkoutRowBone } from '@/components/skeleton';
import { Ticker } from '@/components/ticker';
import { TopFade } from '@/components/top-bar';
import { ActionButton, Empty, Screen, Section, Stat, Tap } from '@/components/ui';
import { useLive } from '@/db/live';
import { listWorkouts } from '@/db/queries';
import { muscleLabel } from '@/data/exercise-names';
import { useBodyWeightSummary } from '@/lib/body-weight';
import { useCatalog } from '@/lib/catalog';
import { useCurrentHour } from '@/lib/current-hour';
import { formatDay, startOfDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { healthSupported } from '@/lib/health';
import { enter } from '@/lib/motion';
import { useSettings } from '@/lib/settings';
import { computeStats } from '@/lib/stats';
import { formatCompact, formatNumber, toDisplay } from '@/lib/units';

const workoutTables = ['workouts', 'workout_exercises', 'sets'];

export default function ProgressScreen() {
  const catalog = useCatalog();
  const { unit, health, demo } = useSettings();
  const showWeight = health && (demo || healthSupported);
  const hour = useCurrentHour();
  const today = startOfDay(new Date(hour)).getTime();
  const stats = useLive(() => computeStats(catalog.get), [catalog, today], workoutTables);
  const recent = useLive(() => listWorkouts(3), [], workoutTables);
  const weight = useBodyWeightSummary(showWeight && !!stats?.totalWorkouts, unit, hour);

  if (!stats || !recent) return <ProgressSkeleton />;
  if (!stats.totalWorkouts) {
    return (
      <Screen>
        <Empty glyph="chart" title="Your progress lives here" body="Finish a workout to see your streak, records and the muscles you train.">
          <ActionButton
            glyph="play"
            label="Start a workout"
            onPress={() => {
              haptic.tap();
              router.navigate('/');
            }}
          />
        </Empty>
      </Screen>
    );
  }

  const topSets = stats.muscles[0]?.sets ?? 1;
  const muscleIntensity = Object.fromEntries(stats.muscles.map((m) => [m.muscle, Math.max(1, Math.ceil((m.sets / topSets) * 3))]));

  return (
    <>
    <Screen contentContainerClassName="pt-1">
      {/* One summary card in three centred columns: each value gets the full column, labels stay short. */}
      <Animated.View entering={enter} className="flex-row rounded-3xl bg-surface py-4" style={{ borderCurve: 'continuous' }}>
        <Total value={String(stats.totalWorkouts)} label="Workouts" />
        <View className="w-px self-stretch bg-border/60" />
        <Total value={formatNumber(Math.round(stats.totalHours * 10) / 10)} label="Hours" />
        <View className="w-px self-stretch bg-border/60" />
        <Total value={formatCompact(toDisplay(stats.totalVolume, unit))} label={`${unit} lifted`} />
      </Animated.View>

      <Section title="Consistency">
        <View className="rounded-3xl bg-surface p-4">
          <Heatmap start={stats.heatmapStart} weeks={17} days={stats.days} today={today} />
        </View>
      </Section>

      <Section title={`Weekly volume · ${unit}`}>
        <View className="rounded-3xl bg-surface p-4">
          <Bars data={stats.weeklyVolume.map((w) => ({ label: w.label, value: toDisplay(w.volume, unit) }))} />
          <Text className="pt-2 text-subhead text-muted">
            This week <Text className="text-accent">{formatCompact(toDisplay(stats.weeklyVolume.at(-1)!.volume, unit))} {unit}</Text>
          </Text>
        </View>
      </Section>

      {stats.muscles.length ? (
        <Section title="Muscles · last 30 days">
          <View className="gap-3 rounded-3xl bg-surface p-4">
            <MuscleMap muscles={muscleIntensity} height={200} />
            <View className="flex-row flex-wrap gap-x-4 gap-y-1">
              {stats.muscles.slice(0, 6).map((m) => (
                <Text key={m.muscle} className="text-subhead text-foreground">
                  <Text className="font-semibold">{muscleLabel(m.muscle)}</Text>
                  <Text className="text-muted"> <Text className="text-accent">{m.sets}</Text> sets</Text>
                </Text>
              ))}
            </View>
          </View>
        </Section>
      ) : null}

      {showWeight ? (
        <Section title="Body weight" action={{ label: 'Log', onPress: () => router.push('/weigh') }}>
          <View className="rounded-3xl bg-surface p-4">
            {weight === undefined ? (
              <View className="gap-1">
                <Line size="footnote" width="30%" />
                <Line size="title2" width="40%" />
              </View>
            ) : weight.latest ? (
              <View className="gap-3">
                <Stat label="Latest" value={formatNumber(toDisplay(weight.latest.kg, unit))} unit={unit} />
                <Text className="text-footnote text-muted">{weight.changeLabel ?? formatDay(weight.latest.date)}</Text>
                {weight.weights.length > 1 ? (
                  <TrendChart values={[...weight.weights].reverse().map((w) => toDisplay(w.kg, unit))} height={100} format={(n) => `${formatNumber(n)} ${unit}`} />
                ) : null}
              </View>
            ) : (
              <Tap onPress={() => router.push('/weigh')} label="Log your first weigh-in" className="min-h-11 flex-row items-center gap-3 py-2">
                <Glyph name="scale" tone="accent" />
                <Text className="text-body text-foreground">Log your first weigh-in</Text>
              </Tap>
            )}
          </View>
        </Section>
      ) : null}

      <Section title="Recent" action={{ label: 'See all', onPress: () => router.push('/history') }}>
        <View className="gap-2">
          {recent.map((w, i) => (
            <WorkoutCard key={w.id} workout={w} unit={unit} index={i} />
          ))}
        </View>
      </Section>
    </Screen>
    <TopFade />
    </>
  );
}

/** Mirrors the page: stat tiles, consistency heatmap, weekly volume, recent workouts. */
function ProgressSkeleton() {
  const section = (title: `${number}%`, body: ReactNode) => (
    <View className="gap-3">
      <View className="px-1">
        <Line size="title3" width={title} />
      </View>
      {body}
    </View>
  );
  return (
    <SkeletonScreen className="-mt-1 gap-6">
      <View className="flex-row gap-3">
        <Panel className="h-[88px] flex-1" />
      </View>
      {section('45%', <Panel className="h-36" />)}
      {section('55%', <Panel className="h-[184px]" />)}
      {section('40%', (
        <View className="gap-2">
          <WorkoutRowBone />
          <WorkoutRowBone />
        </View>
      ))}
    </SkeletonScreen>
  );
}

function Total({ value, label }: { value: string; label: string }) {
  return (
    <View className="min-w-0 flex-1 items-center gap-0.5 px-2">
      <Ticker value={value} rollOnMount className="text-title1 font-bold text-accent" />
      <Text className="text-footnote font-medium text-muted" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
