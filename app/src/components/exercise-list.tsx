import { LegendList } from '@legendapp/list/react-native';
import { Chip, Menu } from 'heroui-native';
import { type ReactElement, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { Exercise } from 'replog-shared';

import { equipmentLabel, muscleLabel } from '@/data/exercise-names';
import { EQUIPMENT, isBrowsable, MUSCLES, useCatalog } from '@/lib/catalog';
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
  /** False when a pinned bar above the list already clears the status bar. */
  insetTop?: boolean;
  header?: ReactElement;
}

/**
 * Searchable, filterable exercise list; recent picks float to the top when not searching. Without a query it lists
 * exercises with a demo plus the core lifts; searching, or the "All exercises" chip, covers the whole catalog.
 */
export function ExerciseList({ query, selected, recent = [], onPress, onCreate, bottomInset = 0, insetTop = true, header }: Props) {
  const { search, get } = useCatalog();
  const [muscle, setMuscle] = useState<string | null>(null);
  const [equipment, setEquipment] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const results = useMemo(() => {
    const all = search(query, { muscle, equipment });
    const found = query.trim() || showAll ? all : all.filter(isBrowsable);
    if (query.trim() || muscle || equipment || !recent.length) return found;
    const recentSet = new Set(recent);
    return [...recent.map(get), ...found.filter((e) => !recentSet.has(e.id))];
  }, [search, get, query, muscle, equipment, recent, showAll]);

  const q = query.trim();
  const canCreate = onCreate && q.length >= 2 && !results.some((e) => e.name.toLowerCase() === q.toLowerCase());
  // With matches, creating is the fallback at the end; with none, it's the answer, so it leads.
  const createRow = canCreate ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => onCreate(q)}
      className={`mx-4 flex-row items-center gap-3 rounded-2xl p-3 active:opacity-70 ${results.length ? 'mt-2 bg-surface' : 'bg-accent/10'}`}
    >
      <View className={`h-12 w-12 items-center justify-center rounded-xl ${results.length ? 'bg-default' : 'bg-accent'}`}>
        <Glyph name="add" tone={results.length ? 'accent' : 'accent-foreground'} weight="bold" />
      </View>
      <Text className="min-w-0 flex-1 text-body text-foreground" numberOfLines={2}>
        Create <Text className="font-semibold">“{q}”</Text>
      </Text>
    </Pressable>
  ) : null;
  const recentCount = !q && !muscle && !equipment ? recent.length : 0;

  return (
    <LegendList
      data={results}
      extraData={selected}
      keyExtractor={(e) => e.id}
      estimatedItemSize={64}
      recycleItems
      contentInsetAdjustmentBehavior={insetTop ? 'automatic' : 'never'}
      showsVerticalScrollIndicator={false}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: bottomInset }}
      ListHeaderComponent={
        <View className="gap-2 pb-1">
          {header}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 py-1">
            <Chip
              size="md"
              variant={showAll ? 'primary' : 'secondary'}
              color={showAll ? 'accent' : 'default'}
              onPress={() => {
                haptic.tap();
                setShowAll(!showAll);
              }}
            >
              <Chip.Label>All exercises</Chip.Label>
            </Chip>
            <Menu>
              <Menu.Trigger asChild>
                <Chip size="md" variant={equipment ? 'primary' : 'secondary'} color={equipment ? 'accent' : 'default'}>
                  <Glyph name="dumbbell" size={12} tone={equipment ? 'accent-foreground' : 'foreground'} />
                  <Chip.Label>{equipment ? (equipmentLabel(equipment) ?? 'Other') : 'Equipment'}</Chip.Label>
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
                      <Menu.ItemTitle>{equipmentLabel(e) ?? 'Other'}</Menu.ItemTitle>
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
                <Chip.Label>{muscleLabel(m)}</Chip.Label>
              </Chip>
            ))}
          </ScrollView>
          {results.length ? null : createRow}
          {recentCount ? <Text className="px-5 pt-2 text-footnote font-semibold uppercase tracking-wide text-muted">Recent</Text> : null}
        </View>
      }
      ListEmptyComponent={canCreate ? null : <Text className="p-10 text-center text-muted">No exercises match.</Text>}
      ListFooterComponent={results.length ? createRow : null}
      renderItem={({ item, index }) => (
        <>
          {recentCount && index === recentCount ? (
            <Text className="px-5 pb-1 pt-4 text-footnote font-semibold uppercase tracking-wide text-muted">{showAll ? 'All exercises' : 'Exercises'}</Text>
          ) : null}
          <ExerciseRow exercise={item} selected={selected?.includes(item.id)} onPress={() => onPress(item)} />
        </>
      )}
    />
  );
}

function ExerciseRow({ exercise, selected, onPress }: { exercise: Exercise; selected?: boolean; onPress: () => void }) {
  const detail = [exercise.primaryMuscles[0] ? muscleLabel(exercise.primaryMuscles[0]) : null, equipmentLabel(exercise.equipment)].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      className={`h-16 flex-row items-center gap-3 px-4 active:bg-default ${selected ? 'bg-accent/8' : ''}`}
    >
      <ExerciseThumb exercise={exercise} size={48} />
      <View className="min-w-0 flex-1">
        <Text className="text-body font-medium text-foreground" numberOfLines={1}>
          {exercise.name}
        </Text>
        <Text className="text-subhead text-muted" numberOfLines={1}>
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