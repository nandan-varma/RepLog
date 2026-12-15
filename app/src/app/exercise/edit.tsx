import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button, Chip, Input } from 'heroui-native';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { MuscleMap } from '@/components/muscle-map';
import { HeaderActions } from '@/components/header-actions';
import { Screen, Section, Segmented } from '@/components/ui';
import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { createCustomExercise, deleteCustomExercise, updateCustomExercise } from '@/db/actions';
import { customExercises, type Measure } from '@/db/schema';
import { equipmentLabel, muscleLabel } from '@/data/exercise-names';
import { EQUIPMENT, MUSCLES } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';

/** Create (no id) or edit (id) a custom exercise; tap the body to pick its muscle. */
export default function EditExercise() {
  const { id, name: suggested } = useLocalSearchParams<{ id?: string; name?: string }>();
  const [name, setName] = useState(suggested ?? '');
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);
  const [measure, setMeasure] = useState<Measure>('reps');

  useEffect(() => {
    if (!id) return;
    db.select().from(customExercises).where(eq(customExercises.id, id)).then(([row]) => {
      if (!row) return;
      setName(row.name);
      setMuscle(row.muscle);
      setEquipment(row.equipment);
      setMeasure(row.measure);
    });
  }, [id]);

  const save = async () => {
    if (!name.trim()) return;
    const input = { name, muscle, equipment, measure };
    if (id) await updateCustomExercise(id, input);
    else await createCustomExercise(input);
    haptic.success();
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete exercise?', 'Logged sets keep their history but show as unknown.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteCustomExercise(id!);
          router.dismissAll();
        },
      },
    ]);

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit exercise' : 'New exercise' }} />
      <HeaderActions
        left={[{ label: 'Cancel', icon: 'xmark', onPress: () => router.back() }]}
        right={[{ label: 'Save', style: 'prominent', disabled: !name.trim(), onPress: save }]}
      />
      <Screen contentContainerClassName="gap-6 pt-4">
        <Input value={name} onChangeText={setName} placeholder="Exercise name" autoFocus={!id} autoCapitalize="words" />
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
              <Chip key={m} variant={muscle === m ? 'primary' : 'secondary'} color={muscle === m ? 'accent' : 'default'} onPress={() => setMuscle(muscle === m ? null : m)}>
                <Chip.Label>{muscleLabel(m)}</Chip.Label>
              </Chip>
            ))}
          </View>
        </Section>
        <Section title="Equipment">
          <View className="flex-row flex-wrap gap-2">
            {EQUIPMENT.map((e) => (
              <Chip key={e} variant={equipment === e ? 'primary' : 'secondary'} color={equipment === e ? 'accent' : 'default'} onPress={() => setEquipment(equipment === e ? null : e)}>
                <Chip.Label>{equipmentLabel(e) ?? 'Other'}</Chip.Label>
              </Chip>
            ))}
          </View>
        </Section>
        {id ? (
          <Button variant="danger-soft" onPress={remove}>
            <Button.Label>Delete exercise</Button.Label>
          </Button>
        ) : null}
      </Screen>
    </>
  );
}