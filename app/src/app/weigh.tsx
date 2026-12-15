import { router } from 'expo-router';
import { useToast } from 'heroui-native';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/ui';
import { useLive } from '@/db/live';
import { haptic } from '@/lib/haptics';
import { getBodyWeights, saveBodyWeight } from '@/lib/health';
import { useSettings } from '@/lib/settings';
import { notifyWeightSaved, useWeightVersion } from '@/lib/weight-events';
import { formatNumber, fromDisplay, toDisplay } from '@/lib/units';

/** Log body weight straight into Apple Health. */
export default function Weigh() {
  const { unit } = useSettings();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();
  const version = useWeightVersion();
  const latest = useLive(() => getBodyWeights(1), [version]);
  const [text, setText] = useState('');
  const placeholder = latest?.[0] ? formatNumber(toDisplay(latest[0].kg, unit)) : '0';
  const value = Number((text || placeholder).replace(',', '.'));

  const save = async () => {
    try {
      await saveBodyWeight(fromDisplay(value, unit));
      notifyWeightSaved();
      haptic.success();
      toast.show({ variant: 'success', label: 'Saved to Apple Health' });
      router.back();
    } catch (e) {
      toast.show({ variant: 'danger', label: (e as Error).message });
    }
  };

  return (
    <View className="gap-6 px-5 pt-7" style={{ paddingBottom: insets.bottom + 16 }}>
      <Text className="text-center text-body font-semibold text-foreground">Body weight</Text>
      <View className="flex-row items-baseline justify-center gap-2">
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={placeholder}
          keyboardType="decimal-pad"
          autoFocus
          className="min-w-[120px] text-center text-hero font-bold text-foreground"
          placeholderTextColorClassName="accent-muted"
          style={{ fontVariant: ['tabular-nums'] }}
        />
        <Text className="text-title2 font-semibold text-muted">{unit}</Text>
      </View>
      <ActionButton size="lg" label="Save to Health" disabled={!(value > 0)} onPress={save} />
    </View>
  );
}