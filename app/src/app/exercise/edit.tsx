import { eq } from 'drizzle-orm';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, Input, useToast } from 'heroui-native';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { FilterChip } from '@/components/filter-chip';
import { HeaderActions } from '@/components/header-actions';
import { MuscleMap } from '@/components/muscle-map';
import { Bone, SkeletonScreen } from '@/components/skeleton';
import { ActionButton, Empty, Screen, Section, Segmented } from '@/components/ui';

import { db } from '@/db';
import { createCustomExercise, deleteCustomExercise, updateCustomExercise } from '@/db/actions';
import { useLive } from '@/db/live';
import { customExercises, type Measure } from '@/db/schema';
import { equipmentLabel, muscleLabel } from '@/data/exercise-names';
import { EQUIPMENT, MUSCLES } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';
import { enter } from '@/lib/motion';
import { dismiss } from '@/lib/navigation';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

/** Create (no id) or edit (id) a custom exercise; tap the body to pick its muscle. */
export default function EditExercise() {
  const { id, name: suggested } = useLocalSearchParams<{ id?: string; name?: string }>();
  return id ? <ExistingExercise key={id} id={id} /> : <Editor key="new" suggested={suggested} />;
}

type CustomExercise = typeof customExercises.$inferSelect;

function ExistingExercise({ id }: { id: string }) {
  const row = useLive(async () => {
    const [exercise] = await db.select().from(customExercises).where(eq(customExercises.id, id));
    return exercise ?? null;
  }, [id], ['custom_exercises']);

  if (row) return <Editor row={row} />;
  const loading = row === undefined;
  return (
    <>
      <Stack.Screen options={{ title: 'Edit exercise' }} />
      <HeaderActions
        left={[{ label: 'Cancel', icon: 'xmark', onPress: dismiss }]}
        right={[{ label: 'Save', style: 'prominent', disabled: true }]}
      />
      {loading ? (
        <SkeletonScreen>
          <Bone className="h-12 rounded-2xl" />
          <Bone className="h-11 rounded-full" />
          <Bone className="h-56 rounded-3xl" />
        </SkeletonScreen>
      ) : (
        <Screen>
          <Empty glyph="dumbbell" title="Exercise not found" body="This custom exercise may have been deleted.">
            <View className="self-stretch"><ActionButton label="Go back" onPress={dismiss} /></View>
          </Empty>
        </Screen>
      )}
    </>
  );
}

function Editor({ row, suggested }: { row?: CustomExercise; suggested?: string }) {
  const id = row?.id;
  const { toast } = useToast();
  const [name, setName] = useState(row?.name ?? suggested ?? '');
  const [muscle, setMuscle] = useState<string | null>(row?.muscle ?? null);
  const [equipment, setEquipment] = useState<string | null>(row?.equipment ?? null);
  const [measure, setMeasure] = useState<Measure>(row?.measure ?? 'reps');
  const [saving, setSaving] = useState(false);

  const fail = (label: string, error: unknown) => {
    haptic.error();
    toast.show({ variant: 'danger', label, description: (error as Error).message });
  };

  const save = async () => {
    if (saving || !name.trim()) return;
    setSaving(true);
    try {
      const input = { name, muscle, equipment, measure };
      if (id) await updateCustomExercise(id, input);
      else await createCustomExercise(input);
      haptic.success();
      toast.show({ variant: 'success', label: id ? 'Exercise updated' : 'Exercise created' });
      dismiss();
    } catch (e) {
      fail('Couldn’t save exercise', e);
    } finally {
      setSaving(false);
    }
  };

  const remove = () =>
    Alert.alert('Delete exercise?', 'Logged sets keep their history but show as unknown.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          if (!id) return;
          try {
            await deleteCustomExercise(id);
            haptic.success();
            toast.show({ variant: 'success', label: 'Exercise deleted' });
            // Opened straight from a link there's nothing to pop back to.
            if (router.canDismiss()) router.dismissAll();
            else router.replace('/');
          } catch (e) {
            fail('Couldn’t delete exercise', e);
          }
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit exercise' : 'New exercise' }} />
      <HeaderActions
        left={[{ label: 'Cancel', icon: 'xmark', onPress: dismiss }]}
        right={[{ label: 'Save', style: 'prominent', disabled: saving || !name.trim(), onPress: save }]}
      />
      <Screen contentContainerClassName="gap-6 pt-4">
        <Animated.View entering={enter}>
          <Input value={name} onChangeText={setName} accessibilityLabel="Exercise name" placeholder="Exercise name" autoFocus={!id} autoCapitalize="words" className="min-h-11 text-body" />
        </Animated.View>
        <Section title="Track each set by">
          <Segmented value={measure} onChange={(v) => setMeasure(v as Measure)} options={[['reps', 'Reps'], ['time', 'Time']]} />
          <Text className="px-1 text-subhead text-muted">Time suits planks, carries and holds.</Text>
        </Section>
        <Section title="Main muscle">
          <View className="rounded-3xl bg-surface py-3">
            <MuscleMap muscles={muscle ? { [muscle]: 3 } : {}} height={220} onSelect={(m) => { haptic.tap(); setMuscle(m); }} />
          </View>
          <Text className="px-1 text-subhead text-muted">Tap the body or pick below.</Text>
          <View className="flex-row flex-wrap gap-2">
            {MUSCLES.map((m) => (
              <FilterChip key={m} label={muscleLabel(m)} selected={muscle === m} onPress={() => { haptic.tap(); setMuscle(muscle === m ? null : m); }} />
            ))}
          </View>
        </Section>
        <Section title="Equipment">
          <View className="flex-row flex-wrap gap-2">
            {EQUIPMENT.map((e) => (
              <FilterChip key={e} label={equipmentLabel(e) ?? 'Other'} selected={equipment === e} onPress={() => { haptic.tap(); setEquipment(equipment === e ? null : e); }} />
            ))}
          </View>
        </Section>
        {id ? (
          <Button variant="danger-soft" size="lg" accessibilityLabel="Delete exercise" onPress={remove}>
            <Button.Label>Delete exercise</Button.Label>
          </Button>
        ) : null}
      </Screen>
    </>
  );
}