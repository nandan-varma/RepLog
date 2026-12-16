import { LegendList } from '@legendapp/list/react-native';
import { Menu } from 'heroui-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { Exercise } from 'replog-shared';

import { equipmentLabel, muscleLabel } from '@/data/exercise-names';
import { EQUIPMENT, isBrowsable, MUSCLES, useCatalog } from '@/lib/catalog';
import { haptic } from '@/lib/haptics';

import { ExerciseThumb } from './exercise-thumb';
import { FilterChip } from './filter-chip';
import { Glyph } from './glyph';
import { Bone, SkeletonScreen } from './skeleton';
import { ActionButton, Empty } from './ui';

interface Props {
  query: string;
  onClearQuery: () => void;
  disabled?: boolean;
  disabledExerciseId?: string;
  selected?: string[];
  recent?: string[];
  onPress: (exercise: Exercise) => void;
  onCreate?: (name: string) => void;
  bottomInset?: number;
  /** False when a pinned bar above the list already clears the status bar. */
  insetTop?: boolean;
}

/**
 * Searchable, filterable exercise list; recent picks float to the top when not searching. Without a query it lists
 * exercises with a demo plus the core lifts; searching, or the "All exercises" chip, covers the whole catalog.
 */
export function ExerciseList({ query, onClearQuery, disabled, disabledExerciseId, selected, recent = [], onPress, onCreate, bottomInset = 0, insetTop = true }: Props) {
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

  const clearFilters = () => {
    onClearQuery();
    setMuscle(null);
    setEquipment(null);
    setShowAll(false);
  };

  const q = query.trim();
  const canCreate = onCreate && q.length >= 2 && !results.some((e) => e.name.toLowerCase() === q.toLowerCase());
  // With matches, creating is the fallback at the end; with none, it's the answer, so it leads.
  const createRow = canCreate ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Create ${q}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => onCreate(q)}
      className={`mx-4 flex-row items-center gap-3 rounded-2xl p-3 active:opacity-70 ${results.length ? 'mt-2 bg-surface' : 'bg-accent/10'}`}
    >
      <View className="h-12 w-12 items-center justify-center rounded-xl border border-accent bg-accent/12">
        <Glyph name="add" tone="accent" weight="bold" />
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
      extraData={{ selected, disabled, disabledExerciseId }}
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
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 px-4 py-1">
            <FilterChip
              label="All exercises"
              selected={showAll}
              onPress={() => {
                haptic.tap();
                setShowAll(!showAll);
              }}
            />
            <Menu>
              <Menu.Trigger asChild>
                <FilterChip label={equipment ? (equipmentLabel(equipment) ?? 'Other') : 'Equipment'} selected={!!equipment}>
                  <Glyph name="dumbbell" size={12} tone={equipment ? 'accent' : 'foreground'} />
                </FilterChip>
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
              <FilterChip
                key={m}
                label={muscleLabel(m)}
                selected={muscle === m}
                onPress={() => {
                  haptic.tap();
                  setMuscle(muscle === m ? null : m);
                }}
              />
            ))}
          </ScrollView>
          {results.length ? null : createRow}
          {recentCount ? <Text className="px-5 pt-2 text-footnote font-semibold uppercase tracking-wide text-muted">Recent</Text> : null}
        </View>
      }
      ListEmptyComponent={canCreate ? null : (
        <Empty glyph="search" title="No exercises match" body="Try another search or clear your filters.">
          <View className="self-stretch"><ActionButton label="Clear filters" onPress={clearFilters} /></View>
        </Empty>
      )}
      ListFooterComponent={results.length ? createRow : null}
      renderItem={({ item, index }) => (
        <>
          {recentCount && index === recentCount ? (
            <Text className="px-5 pb-1 pt-4 text-footnote font-semibold uppercase tracking-wide text-muted">{showAll ? 'All exercises' : 'Exercises'}</Text>
          ) : null}
          <ExerciseRow
            exercise={item}
            selected={selected?.includes(item.id)}
            disabled={disabled || item.id === disabledExerciseId}
            onPress={() => onPress(item)}
          />
        </>
      )}
    />
  );
}

export function ExerciseListSkeleton() {
  return (
    <SkeletonScreen className="gap-2">
      <Bone className="h-11 rounded-full" />
      {[0, 1, 2, 3, 4].map((index) => <Bone key={index} className="h-16 rounded-2xl" />)}
    </SkeletonScreen>
  );
}

function ExerciseRow({ exercise, selected, disabled, onPress }: { exercise: Exercise; selected?: boolean; disabled?: boolean; onPress: () => void }) {
  const detail = [exercise.primaryMuscles[0] ? muscleLabel(exercise.primaryMuscles[0]) : null, equipmentLabel(exercise.equipment)].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[exercise.name, detail].filter(Boolean).join(', ')}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      className={`min-h-16 flex-row items-center gap-3 px-4 py-2 active:bg-default ${disabled ? 'opacity-50' : ''} ${selected ? 'bg-accent/8' : ''}`}
    >
      <ExerciseThumb exercise={exercise} size={48} />
      <View className="min-w-0 flex-1">
        <Text className="text-body font-medium text-foreground">
          {exercise.name}
        </Text>
        <Text className="text-subhead text-muted">
          {detail || 'Custom exercise'}
        </Text>
      </View>
      {selected !== undefined ? (
        <View className={`h-7 w-7 items-center justify-center rounded-full ${selected ? 'border border-accent bg-accent/12' : 'border-2 border-border'}`}>
          {selected ? <Glyph name="check" size={13} tone="accent" weight="bold" /> : null}
        </View>
      ) : (
        <Glyph name="chevronRight" size={14} tone="muted" />
      )}
    </Pressable>
  );
}