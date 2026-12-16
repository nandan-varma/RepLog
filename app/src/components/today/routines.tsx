import { Link, router } from 'expo-router';
import { PressableFeedback, useToast } from 'heroui-native';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Glyph } from '@/components/glyph';
import { ActionButton, Empty, Section } from '@/components/ui';
import { deleteRoutine, duplicateRoutine } from '@/db/actions';
import type { Routine } from '@/db/queries';
import { formatAgo } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { enterAt, layout } from '@/lib/motion';

export function nextRoutine(routines: Routine[], lastRoutineId: number | null) {
  const last = routines.find((r) => r.id === lastRoutineId);
  if (!last) return routines[0];
  const group = routines.filter((r) => r.folder === last.folder);
  return group[(group.indexOf(last) + 1) % group.length] ?? routines[0];
}

export function Routines({ routines, lastDone, canStart, onStart }: {
  routines: Routine[];
  lastDone: Map<number, Date>;
  canStart: boolean;
  onStart: (id: number) => void;
}) {
  if (!routines.length) {
    return (
      <Empty glyph="book" title="No routines yet" body="Add a proven program or build your own.">
        <View className="w-full flex-row gap-2 pt-2">
          <View className="flex-1"><ActionButton glyph="book" label="Programs" onPress={() => router.push('/programs')} /></View>
          <View className="flex-1"><ActionButton glyph="add" label="New routine" onPress={() => router.push({ pathname: '/routine/[id]', params: { id: 'new' } })} /></View>
        </View>
      </Empty>
    );
  }

  return (
    <Section title="Routines" action={{ label: 'Programs', onPress: () => router.push('/programs') }}>
      <View className="overflow-hidden rounded-3xl bg-surface">
        {routines.map((routine, index) => (
          <RoutineRow key={routine.id} routine={routine} index={index} lastDone={lastDone.get(routine.id)} canStart={canStart} onStart={() => onStart(routine.id)} />
        ))}
      </View>
    </Section>
  );
}

function RoutineRow({ routine, index, lastDone, canStart, onStart }: {
  routine: Routine;
  index: number;
  lastDone?: Date;
  canStart: boolean;
  onStart: () => void;
}) {
  const sets = routine.exercises.reduce((n, e) => n + e.sets, 0);
  const { toast } = useToast();
  const update = async (action: () => Promise<unknown>, label: string) => {
    try {
      await action();
      haptic.success();
      toast.show({ variant: 'success', label });
    } catch (error) {
      haptic.error();
      toast.show({ variant: 'danger', label: 'Could not update routine', description: (error as Error).message });
    }
  };

  const confirmDelete = () =>
    Alert.alert(`Delete “${routine.name}”?`, 'Workouts you logged with it stay in your history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => update(() => deleteRoutine(routine.id), 'Routine deleted') },
    ]);

  return (
    <Animated.View entering={enterAt(index)} layout={layout}>
      {index > 0 ? <View className="ml-16 h-px bg-border" /> : null}
      <View className="flex-row items-center gap-3 pl-3">
        <PressableFeedback
          accessibilityRole="button"
          accessibilityLabel={`Start ${routine.name}`}
          accessibilityHint={canStart ? undefined : 'Finish your current workout first'}
          onPress={onStart}
          className="h-11 w-11 items-center justify-center rounded-full border border-accent bg-accent/12"
        >
          <Glyph name="play" size={14} tone="accent" />
        </PressableFeedback>
        <Link href={{ pathname: '/routine/[id]', params: { id: routine.id } }} asChild>
          <Link.Trigger withAppleZoom>
            <PressableFeedback accessibilityRole="link" accessibilityLabel={`Open ${routine.name}`} className="min-h-11 min-w-0 flex-1 flex-row items-center gap-3 py-3 pr-4">
              <View className="min-w-0 flex-1">
                <Text className="text-body font-semibold text-foreground">{routine.name}</Text>
                <Text className="text-footnote text-muted">
                  {routine.exercises.length} exercises · {sets} sets{lastDone ? ` · ${formatAgo(lastDone)}` : ''}
                </Text>
              </View>
              <Glyph name="chevronRight" size={13} tone="muted" />
            </PressableFeedback>
          </Link.Trigger>
          <Link.Menu>
            <Link.MenuAction title="Start workout" icon="play.fill" onPress={onStart} />
            <Link.MenuAction title="Duplicate" icon="plus.square.on.square" onPress={() => update(() => duplicateRoutine(routine.id), 'Routine duplicated')} />
            <Link.MenuAction title="Delete" icon="trash" destructive onPress={confirmDelete} />
          </Link.Menu>
        </Link>
      </View>
    </Animated.View>
  );
}
