import { router } from 'expo-router';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { WorkoutCard } from '@/components/cards';
import { Bars, TrendChart } from '@/components/charts';
import { Glyph } from '@/components/glyph';
import { Heatmap } from '@/components/heatmap';
import { MuscleMap } from '@/components/muscle-map';
import { TopFade } from '@/components/top-bar';
import { Empty, Screen, Section, Stat, Tap } from '@/components/ui';
import { useLive } from '@/db/live';
import { listWorkouts } from '@/db/queries';
import { muscleLabel } from '@/data/exercise-names';
import { useCatalog } from '@/lib/catalog';
import { formatDay } from '@/lib/format';
import { getBodyWeights, healthSupported } from '@/lib/health';
import { enter } from '@/lib/motion';
import { useSettings } from '@/lib/settings';
import { computeStats } from '@/lib/stats';
import { formatCompact, formatNumber, toDisplay } from '@/lib/units';

export default function ProgressScreen() {
  const catalog = useCatalog();
  const { unit, health } = useSettings();
  const stats = useLive(() => computeStats(catalog.get), [catalog]);
  const recent = useLive(() => listWorkouts(3), []);
  const weights = useLive(() => (health ? getBodyWeights(60) : Promise.resolve([])), [health]);

  if (!stats || !recent) return null;
  if (!stats.totalWorkouts) {
    return (
      <Screen>
        <Empty glyph="chart" title="Your progress lives here" body="Finish a workout to see your streak, records and the muscles you train." />
      </Screen>
    );
  }

  const topSets = stats.muscles[0]?.sets ?? 1;
  const muscleIntensity = Object.fromEntries(stats.muscles.map((m) => [m.muscle, Math.max(1, Math.ceil((m.sets / topSets) * 3))]));

  return (
    <>
    <Screen contentContainerClassName="pt-1">
      <Animated.View entering={enter} className="flex-row gap-3">
        <Tile glyph="dumbbell" label="Workouts" value={String(stats.totalWorkouts)} />
        <Tile glyph="clock" label="Hours" value={formatNumber(Math.round(stats.totalHours * 10) / 10)} />
        <Tile glyph="chart" label={`Volume ${unit}`} value={formatCompact(toDisplay(stats.totalVolume, unit))} />
      </Animated.View>

      <Section title="Consistency">
        <View className="rounded-3xl bg-surface p-4">
          <Heatmap start={stats.heatmapStart} weeks={17} days={stats.days} />
        </View>
      </Section>

      <Section title={`Weekly volume · ${unit}`}>
        <View className="rounded-3xl bg-surface p-4">
          <Bars data={stats.weeklyVolume.map((w) => ({ label: w.label, value: toDisplay(w.volume, unit) }))} />
          <Text className="pt-2 text-subhead text-muted">
            This week {formatCompact(toDisplay(stats.weeklyVolume.at(-1)!.volume, unit))} {unit}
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
                  <Text className="text-muted"> {m.sets} sets</Text>
                </Text>
              ))}
            </View>
          </View>
        </Section>
      ) : null}

      {healthSupported && health ? (
        <Section title="Body weight" action={{ label: 'Log', onPress: () => router.push('/weigh') }}>
          <View className="rounded-3xl bg-surface p-4">
            {weights?.length ? (
              <View className="gap-3">
                <View className="flex-row items-baseline gap-2">
                  <Text className="text-title1 font-bold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatNumber(toDisplay(weights[0].kg, unit))}
                  </Text>
                  <Text className="text-body text-muted">
                    {unit} · {formatDay(weights[0].date)}
                  </Text>
                </View>
                {weights.length > 1 ? (
                  <TrendChart values={[...weights].reverse().map((w) => toDisplay(w.kg, unit))} height={100} format={(n) => `${formatNumber(n)} ${unit}`} />
                ) : null}
              </View>
            ) : (
              <Tap onPress={() => router.push('/weigh')} className="flex-row items-center gap-3">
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

function Tile({ glyph, label, value }: { glyph: 'clock' | 'chart' | 'dumbbell'; label: string; value: string }) {
  return (
    <View className="flex-1 rounded-3xl bg-surface p-4">
      <Stat glyph={glyph} label={label} value={value} />
    </View>
  );
}