import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glyph } from '@/components/glyph';
import { Tap } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { useSettings } from '@/lib/settings';
import { formatNumber, fromDisplay, platesPerSide, toDisplay } from '@/lib/units';

/** Competition colours by plate size (kg or lb), for an instantly readable bar. */
const color = (plate: number, unit: 'kg' | 'lb') => {
  const kg = unit === 'kg' ? plate : plate * 0.4536;
  if (kg >= 24) return '#E5484D';
  if (kg >= 19) return '#3E63DD';
  if (kg >= 14) return '#FFC53D';
  if (kg >= 9) return '#30A46C';
  if (kg >= 4.5) return '#EDEDED';
  if (kg >= 2) return '#1F1F1F';
  return '#B4B4B4';
};

export default function Plates() {
  const { kg } = useLocalSearchParams<{ kg?: string }>();
  const settings = useSettings();
  const { unit } = settings;
  const insets = useSafeAreaInsets();
  const step = toDisplay(settings.increment, unit);
  // Derived, not captured at mount: settings load after the first render, and the total can never go below the bar.
  const [picked, setPicked] = useState<number | null>(null);
  const barDisplay = toDisplay(settings.barWeight, unit);
  const total = Math.max(barDisplay, picked ?? toDisplay(Number(kg) || settings.barWeight, unit));
  const { plates, remainder, bar } = platesPerSide(fromDisplay(total, unit), settings.barWeight, settings.plates, unit);
  const maxPlate = Math.max(...plates, 1);

  const change = (delta: number) => {
    haptic.tap();
    setPicked(Math.max(bar, Math.round((total + delta) * 100) / 100));
  };

  return (
    <View className="gap-6 px-5 pt-6" style={{ paddingBottom: insets.bottom + 16 }}>
      <View className="flex-row items-center justify-between">
        <Tap label="Less" onPress={() => change(-step * 2)} className="h-12 w-12 items-center justify-center rounded-full bg-surface">
          <Text className="text-title2 font-semibold text-foreground">−</Text>
        </Tap>
        <View className="items-center">
          <Text className="text-hero font-bold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {formatNumber(total)}
          </Text>
          <Text className="text-subhead font-medium text-muted">{unit} total</Text>
        </View>
        <Tap label="More" onPress={() => change(step * 2)} className="h-12 w-12 items-center justify-center rounded-full bg-surface">
          <Text className="text-title2 font-semibold text-foreground">+</Text>
        </Tap>
      </View>

      <View className="h-36 flex-row items-center justify-center">
        <View className="h-3 w-10 rounded-l-full bg-default" />
        {[...plates].reverse().map((p, i) => (
          <View key={`l${i}`} className="mx-px rounded-md" style={{ width: 14, height: 40 + (p / maxPlate) * 90, backgroundColor: color(p, unit) }} />
        ))}
        <View className="h-4 w-24 rounded-sm bg-muted/60" />
        {plates.map((p, i) => (
          <View key={`r${i}`} className="mx-px rounded-md" style={{ width: 14, height: 40 + (p / maxPlate) * 90, backgroundColor: color(p, unit) }} />
        ))}
        <View className="h-3 w-10 rounded-r-full bg-default" />
      </View>

      <View className="gap-2 rounded-3xl bg-surface p-4">
        <View className="flex-row items-center gap-2">
          <Glyph name="plates" size={16} tone="accent" />
          <Text className="text-body font-semibold text-foreground">Each side</Text>
        </View>
        {/* One line each, always rendered: the sheet sizes to its content once, so this card must never change height. */}
        <Text className="text-body text-foreground" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
          {plates.length ? plates.map(formatNumber).join('  +  ') : 'Just the bar'}
        </Text>
        <Text className="text-subhead text-muted" numberOfLines={1} adjustsFontSizeToFit>
          Bar {formatNumber(bar)} {unit}
          {remainder > 0.01 ? ` · ${formatNumber(remainder * 2)} ${unit} short with your plates` : ''}
        </Text>
      </View>
    </View>
  );
}