import { LegendList } from '@legendapp/list/react-native';
import { Chip, Menu } from 'heroui-native';
import { type ReactElement, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { Exercise } from 'replog-shared';

import { EQUIPMENT, MUSCLES, useCatalog } from '@/lib/catalog';
import { capitalize } from '@/lib/format';
import { haptic } from '@/lib/haptics';

import { ExerciseThumb } from './exercise-thumb';
import { Glyph } from './glyph';

interface Props {
  query: string;
  selected?: string[];
  recent?: string[];
  onPress: (exercise: Exercise) => void;
  onCreate?: (name: string) => void;
  bottomInset?: number;
  header?: ReactElement;
}

/** Searchable, filterable exercise list; recent picks float to the top when not searching. */
export function ExerciseList({ query, selected, recent = [], onPress, onCreate, bottomInset = 0, header }: Props) {
  const { search, get } = useCatalog();
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);

  const results = useMemo(() => {
    const found = search(query, { muscle, equipment });
    if (query.trim() || muscle || equipment || !recent.length) return found;
    const recentSet = new Set(recent);
    return [...recent.map(get), ...found.filter((e) => !recentSet.has(e.id))];
  }, [search, get, query, muscle, equipment, recent]);

  const q = query.trim();
  const canCreate = onCreate && q && !results.some((e) => e.name.toLowerCase() === q.toLowerCase());
  const recentCount = !q && !muscle && !equipment ? recent.length : 0;

  return (
    <LegendList
      data={results}
      keyExtractor={(e) => e.id}
      estimatedItemSize={64}
      recycleItems
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottomInset }}
      ListHeaderComponent={
        <View className="gap-2 pb-1">
          {header}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 py-1">
            <Menu>
              <Menu.Trigger asChild>
                <Chip size="md" variant={equipment ? 'primary' : 'secondary'} color={equipment ? 'accent' : 'default'}>
                  <Glyph name="dumbbell" size={12} tone={equipment ? 'accent-foreground' : 'foreground'} />
                  <Chip.Label>{equipment ? capitalize(equipment) : 'Equipment'}</Chip.Label>
                </Chip>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Overlay />
                <Menu.Content presentation="popover" width={200} placement="bottom" align="start">
                  <Menu.Item isSelected={!equipment} onPress={() => setEquipment(null)}>
                    <Menu.ItemIndicator />
                    <Menu.ItemTitle>Any equipment</Menu.ItemTitle>
                  </Menu.Item>
                  {EQUIPMENT.map((e) => (
                    <Menu.Item key={e} isSelected={equipment === e} onPress={() => setEquipment(e)}>
                      <Menu.ItemIndicator />
                      <Menu.ItemTitle>{capitalize(e)}</Menu.ItemTitle>
                    </Menu.Item>
                  ))}
                </Menu.Content>
              </Menu.Portal>
            </Menu>
            {MUSCLES.map((m) => (
              <Chip
                key={m}
                size="md"
                variant={muscle === m ? 'primary' : 'secondary'}
                color={muscle === m ? 'accent' : 'default'}
                onPress={() => {
                  haptic.tap();
                  setMuscle(muscle === m ? null : m);
                }}
              >
                <Chip.Label>{capitalize(m)}</Chip.Label>
              </Chip>
            ))}
          </ScrollView>
          {canCreate ? (
            <Pressable onPress={() => onCreate(q)} className="mx-4 flex-row items-center gap-3 rounded-2xl bg-accent/10 p-3">
              <View className="h-12 w-12 items-center justify-center rounded-xl bg-accent">
                <Glyph name="add" tone="accent-foreground" weight="bold" />
              </View>
              <Text className="min-w-0 flex-1 text-base text-foreground" numberOfLines={2}>
                Create <Text className="font-semibold">“{q}”</Text>
              </Text>
            </Pressable>
          ) : null}
          {recentCount ? <Text className="px-5 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">Recent</Text> : null}
        </View>
      }
      ListEmptyComponent={canCreate ? null : <Text className="p-10 text-center text-muted">No exercises match.</Text>}
      renderItem={({ item, index }) => (
        <>
          {recentCount && index === recentCount ? (
            <Text className="px-5 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted">All exercises</Text>
          ) : null}
          <ExerciseRow exercise={item} selected={selected?.includes(item.id)} onPress={() => onPress(item)} />
        </>
      )}
    />
  );
}

function ExerciseRow({ exercise, selected, onPress }: { exercise: Exercise; selected?: boolean; onPress: () => void }) {
  const detail = [exercise.primaryMuscles[0], exercise.equipment].filter((s): s is string => !!s).map(capitalize).join(' · ');
  return (
    <Pressable onPress={onPress} className="h-16 flex-row items-center gap-3 px-4 active:opacity-60">
      <ExerciseThumb exercise={exercise} size={48} />
      <View className="min-w-0 flex-1">
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {exercise.name}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={1}>
          {detail || 'Custom exercise'}
        </Text>
      </View>
      {selected !== undefined ? (
        <View className={`h-7 w-7 items-center justify-center rounded-full ${selected ? 'bg-accent' : 'border-2 border-border'}`}>
          {selected ? <Glyph name="check" size={13} tone="accent-foreground" weight="bold" /> : null}
        </View>
      ) : (
        <Glyph name="chevronRight" size={14} tone="muted" />
      )}
    </Pressable>
  );
}