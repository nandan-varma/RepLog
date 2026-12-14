import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

const DAY = 86_400_000;
const LABELS = ['M', '', 'W', '', 'F', '', ''];
const month = new Intl.DateTimeFormat(undefined, { month: 'short' });

interface HeatmapProps {
  start: Date;
  weeks: number;
  days: Map<number, number>;
}

/** GitHub-style training calendar; sized from the screen width so it never shifts layout. */
export function Heatmap({ start, weeks, days }: HeatmapProps) {
  const width = useWindowDimensions().width - 32 - 32 - 16;
  const gap = 3;
  const cell = Math.floor((width - gap * (weeks - 1)) / weeks);
  const max = Math.max(1, ...days.values());
  const [today] = useState(Date.now);

  return (
    <View className="flex-row gap-2">
      <View style={{ gap, marginTop: 16 }}>
        {LABELS.map((l, i) => (
          <Text key={i} className="w-3 text-center text-[9px] text-muted" style={{ height: cell, lineHeight: cell }}>
            {l}
          </Text>
        ))}
      </View>
      <View className="flex-row" style={{ gap }}>
        {Array.from({ length: weeks }, (_, w) => {
          const weekStart = start.getTime() + w * 7 * DAY;
          const first = new Date(weekStart);
          const showMonth = w === 0 || first.getDate() <= 7;
          return (
            <View key={w} style={{ gap }}>
              <Text className="h-3 text-[9px] text-muted" style={{ width: cell * 2 }} numberOfLines={1}>
                {showMonth ? month.format(first) : ''}
              </Text>
              {Array.from({ length: 7 }, (_, d) => {
                const t = weekStart + d * DAY;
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
            </View>
          );
        })}
      </View>
    </View>
  );
}