import { useToast } from 'heroui-native';
import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bone } from '@/components/skeleton';
import { ActionButton, Tap } from '@/components/ui';
import { useLive } from '@/db/live';
import { haptic } from '@/lib/haptics';
import { getBodyWeights, healthSupported, saveBodyWeight } from '@/lib/health';
import { enter } from '@/lib/motion';
import { updateSettings, useSettings } from '@/lib/settings';
import { notifyWeightSaved, useWeightVersion } from '@/lib/weight-events';
import { formatNumber, fromDisplay, toDisplay } from '@/lib/units';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

/** Log body weight straight into Apple Health. */
export default function Weigh() {
  const { unit, health } = useSettings();
  const { toast } = useToast();
  const insets = useSafeAreaInsets();
  const version = useWeightVersion();
  // Demo data and an enabled Health connection are the only times body weight exists; otherwise start blank without touching HealthKit.
  const latest = useLive(() => (health && healthSupported ? getBodyWeights(1) : Promise.resolve([])), [version, health], ['kv']);
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const placeholder = latest?.[0] ? formatNumber(toDisplay(latest[0].kg, unit)) : '0';
  const value = Number((text || placeholder).replace(',', '.'));

  const save = async () => {
    setSaving(true);
    try {
      await saveBodyWeight(fromDisplay(value, unit));
      if (!health) await updateSettings({ health: true });
      notifyWeightSaved();
      haptic.success();
      toast.show({ variant: 'success', label: 'Saved to Apple Health' });
      dismiss();
    } catch (e) {
      haptic.error();
      toast.show({ variant: 'danger', label: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Animated.View entering={enter} className="gap-4 px-5 pt-7" style={{ paddingBottom: insets.bottom + 16 }}>
      <Text className="text-center text-body font-semibold text-foreground">Body weight</Text>
      <View className="min-h-12 flex-row items-center justify-center gap-2">
        {latest === undefined ? (
          <Bone className="h-8 w-24 rounded-lg" />
        ) : (
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            keyboardType="decimal-pad"
            accessibilityLabel={`Body weight in ${unit === 'kg' ? 'kilograms' : 'pounds'}`}
            className="min-h-12 min-w-28 py-0 text-center text-title1 font-bold text-foreground"
            placeholderTextColorClassName="accent-muted"
            style={{ fontVariant: ['tabular-nums'] }}
          />
        )}
        <Text className="text-title2 font-semibold text-muted">{unit}</Text>
      </View>
      <View className="flex-row items-center gap-2">
        <Tap label="Cancel body weight entry" disabled={saving} onPress={dismiss} className="min-h-11 justify-center rounded-full bg-surface px-4">
          <Text className="text-body font-semibold text-foreground">Cancel</Text>
        </Tap>
        <View className="flex-1">
          <ActionButton size="lg" label={saving ? 'Saving…' : 'Save to Health'} disabled={saving || latest === undefined || !Number.isFinite(value) || !(value > 0)} onPress={save} />
        </View>
      </View>
    </Animated.View>
  );
}