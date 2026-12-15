import { useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { addDays } from '@/lib/format';

const LABELS = ['M', '', 'W', '', 'F', '', ''];
const month = new Intl.DateTimeFormat(undefined, { month: 'short' });

interface HeatmapProps {
  start: Date;
  weeks: number;
  days: Map<number, number>;
}

/** GitHub-style training calendar; sized from the screen width so it never shifts layout. */
export function Heatmap({ start, weeks, days }: HeatmapProps) {
  // The grid measures itself, so it fills exactly the space beside the day labels on any screen.
  const [width, setWidth] = useState(0);
  const gap = 3;
  const cell = Math.max(0, (width - gap * (weeks - 1)) / weeks);
  const max = Math.max(1, ...days.values());
  const [today] = useState(Date.now);

  return (
    <View className="flex-row gap-2">
      <View style={{ gap, marginTop: 16 }}>
        {LABELS.map((l, i) => (
          <Text key={i} className="w-3 text-center text-caption2 text-muted" style={{ height: cell, lineHeight: cell }}>
            {l}
          </Text>
        ))}
      </View>
      <View className="min-w-0 flex-1 flex-row" style={{ gap }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {Array.from({ length: weeks }, (_, w) => {
          const first = addDays(start, w * 7);
          const showMonth = w === 0 || first.getDate() <= 7;
          return (
            // Columns fade in left to right, so the calendar fills in like time passing.
            <Animated.View key={w} entering={FadeIn.delay(w * 22).duration(260)} style={{ gap, width: cell }}>
              {/* Absolute, so a month name can overhang the next column without widening this one. */}
              <View className="h-3">
                {showMonth ? (
                  <Text className="absolute left-0 top-0 text-caption2 text-muted" style={{ width: 40 }} numberOfLines={1}>
                    {month.format(first)}
                  </Text>
                ) : null}
              </View>
              {Array.from({ length: 7 }, (_, d) => {
                const t = addDays(first, d).getTime();
                const v = days.get(t) ?? 0;
                const level = v ? Math.ceil((v / max) * 3) : 0;
                const bg = ['bg-default', 'bg-accent/40', 'bg-accent/70', 'bg-accent'][level];
                return (
                  <View
                    key={d}
                    className={`rounded-[4px] ${t > today ? 'opacity-0' : bg}`}
                    style={{ width: cell, height: cell }}
                  />
                );
              })}
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}