import { openBrowserAsync } from 'expo-web-browser';
import { useToast } from 'heroui-native';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Glyph } from '@/components/glyph';
import { MuscleMap } from '@/components/muscle-map';
import { Screen, Tap } from '@/components/ui';
import { PROGRAMS, type Program, type ProgramEntry } from '@/data/programs';
import { installProgram } from '@/db/actions';
import { useLive } from '@/db/live';
import { listRoutines } from '@/db/queries';
import { useCatalog } from '@/lib/catalog';
import { capitalize } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { formatSeconds, isTimed } from '@/lib/measure';
import { enterAt } from '@/lib/motion';

export default function Programs() {
  const routines = useLive(listRoutines, []);
  const installed = new Set(routines?.map((r) => r.folder));
  return (
    <Screen contentContainerClassName="gap-4">
      {PROGRAMS.map((p, i) => (
        <ProgramCard key={p.id} program={p} index={i} installed={installed.has(p.name)} />
      ))}
    </Screen>
  );
}

function ProgramCard({ program, index, installed }: { program: Program; index: number; installed: boolean }) {
  const { get } = useCatalog();
  const { toast } = useToast();
  const muscles: Record<string, number> = {};
  for (const day of program.days) for (const [id] of day.exercises) for (const m of get(id).primaryMuscles) muscles[m] = Math.min(3, (muscles[m] ?? 0) + 1);

  const add = async () => {
    await installProgram(program.id);
    haptic.success();
    toast.show({ variant: 'success', label: `${program.name} added`, description: 'Find it on the Train tab.' });
  };

  return (
    <Animated.View entering={enterAt(index)} className="gap-3 rounded-3xl bg-surface p-4">
      <View className="flex-row gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-title3 font-bold text-foreground">{program.name}</Text>
          <Text className="text-subhead leading-5 text-muted">{program.summary}</Text>
          <View className="flex-row flex-wrap gap-1.5 pt-1">
            <Tag>{program.schedule}</Tag>
            <Tag>{capitalize(program.goal)}</Tag>
            <Tag>{program.level === 'new' ? 'Beginner' : program.level === 'some' ? 'Intermediate' : 'Advanced'}</Tag>
          </View>
        </View>
        <View className="w-24 items-center justify-center rounded-2xl bg-background/60">
          <MuscleMap muscles={muscles} height={70} />
        </View>
      </View>
      {program.days.map((day) => (
        <View key={day.name} className="gap-0.5">
          <Text className="text-subhead font-semibold text-foreground">{day.name}</Text>
          <Text className="text-subhead leading-5 text-muted">{describeDay(day.exercises, get)}</Text>
        </View>
      ))}
      <Text className="text-subhead leading-5 text-muted">
        <Text className="font-semibold text-foreground">Progression: </Text>
        {program.progression}
      </Text>
      <Tap onPress={() => openBrowserAsync(program.source)} className="self-start">
        <Text className="text-footnote font-medium text-accent">Source</Text>
      </Tap>
      {/* Tonal: a page of these stacked shouldn't be a wall of orange. */}
      <Tap
        disabled={installed}
        onPress={add}
        className={`h-11 flex-row items-center justify-center gap-1.5 rounded-full ${installed ? 'bg-default' : 'bg-accent/15'}`}
      >
        <Glyph name={installed ? 'check' : 'add'} size={14} tone={installed ? 'muted' : 'accent'} weight="bold" />
        <Text className={`text-body font-semibold ${installed ? 'text-muted' : 'text-accent'}`}>{installed ? 'Added' : 'Add program'}</Text>
      </Tap>
    </Animated.View>
  );
}

/** "Squat 5×5  ·  Bench 3×5+"; a superset reads "Pushdown 3×10 + Lateral Raise 3×15". */
function describeDay(entries: ProgramEntry[], get: (id: string) => { name: string; id: string; category: string }) {
  const label = ([id, sets, n, options]: ProgramEntry) =>
    `${get(id).name} ${sets}×${isTimed(get(id)) ? formatSeconds(n) : n}${options?.amrap ? '+' : ''}`;
  const parts: string[] = [];
  let group: ProgramEntry[] = [];
  const flush = () => {
    if (group.length) parts.push(group.map(label).join(' + '));
    group = [];
  };
  for (const entry of entries) {
    const id = entry[3]?.superset;
    if (id === undefined || id !== group[0]?.[3]?.superset) flush();
    group.push(entry);
  }
  flush();
  return parts.join('  ·  ');
}

function Tag({ children }: { children: string }) {
  return (
    <View className="rounded-full bg-default px-2.5 py-1">
      <Text className="text-footnote font-medium text-foreground">{children}</Text>
    </View>
  );
}