import { Text, View } from 'react-native';

import { haptic } from '@/lib/haptics';

import { Tap } from './ui';

/** Compact − value + control. */
export function Stepper({ value, onChange, min = 1, max = 99, step = 1, suffix }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  const set = (v: number) => {
    if (v < min || v > max) return;
    haptic.tap();
    onChange(v);
  };
  return (
    <View className="h-9 flex-row items-center rounded-full bg-default">
      <Tap label="Decrease" onPress={() => set(value - step)} className="h-9 w-9 items-center justify-center">
        <Text className="text-body font-semibold text-foreground">−</Text>
      </Tap>
      <Text className="min-w-[38px] text-center text-subhead font-semibold text-foreground" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
        {value}
        {suffix}
      </Text>
      <Tap label="Increase" onPress={() => set(value + step)} className="h-9 w-9 items-center justify-center">
        <Text className="text-body font-semibold text-foreground">+</Text>
      </Tap>
    </View>
  );
}