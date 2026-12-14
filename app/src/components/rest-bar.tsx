import * as Haptics from 'expo-haptics';
import { Button, Surface } from 'heroui-native';
import { useEffect } from 'react';
import { Text, View } from 'react-native';

import { setRestEnd } from '@/db/actions';
import { useNow } from '@/hooks/use-now';
import { formatClock } from '@/lib/format';

export function RestBar({ workoutId, endsAt }: { workoutId: number; endsAt: Date }) {
  const now = useNow(250);
  const remaining = Math.ceil((endsAt.getTime() - now) / 1000);
  const finished = remaining <= 0;

  useEffect(() => {
    if (!finished) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setRestEnd(workoutId, null);
  }, [finished, workoutId]);

  if (finished) return null;

  const shift = (seconds: number) => setRestEnd(workoutId, new Date(endsAt.getTime() + seconds * 1000));

  return (
    <View pointerEvents="box-none" className="absolute inset-x-4 bottom-8">
      <Surface className="flex-row items-center gap-2 rounded-full py-2 pl-5 pr-2 shadow-lg">
        <View className="flex-1">
          <Text className="text-xs font-medium uppercase text-muted">Rest</Text>
          <Text className="text-2xl font-bold text-foreground" style={{ fontVariant: ['tabular-nums'] }}>
            {formatClock(remaining)}
          </Text>
        </View>
        <Button size="sm" variant="secondary" onPress={() => shift(-15)} accessibilityLabel="15 seconds less">
          <Button.Label>−15</Button.Label>
        </Button>
        <Button size="sm" variant="secondary" onPress={() => shift(15)} accessibilityLabel="15 seconds more">
          <Button.Label>+15</Button.Label>
        </Button>
        <Button size="sm" onPress={() => setRestEnd(workoutId, null)}>
          <Button.Label>Skip</Button.Label>
        </Button>
      </Surface>
    </View>
  );
}