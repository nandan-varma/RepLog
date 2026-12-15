import { Button } from 'heroui-native';
import { type ReactNode, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glyph, type GlyphName } from '@/components/glyph';
import { Tap } from '@/components/ui';
import { PROGRAMS } from '@/data/programs';
import { installProgram } from '@/db/actions';
import { haptic } from '@/lib/haptics';
import { connectHealth, healthSupported } from '@/lib/health';
import { SPRING } from '@/lib/motion';
import { updateSettings } from '@/lib/settings';

const usesPounds = /-(US|LR|MM)$/.test(Intl.NumberFormat().resolvedOptions().locale);
const enterStep = FadeInRight.springify().damping(SPRING.damping).stiffness(SPRING.stiffness);

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [program, setProgram] = useState<string | null>('full-body');
  const [busy, setBusy] = useState(false);

  const finish = async (health: boolean) => {
    setBusy(true);
    if (program) await installProgram(program);
    if (health) await connectHealth();
    haptic.success();
    // The plan's schedule ("3 days a week", "3–6 days…") sets the weekly ring's goal on Today.
    const days = Number(PROGRAMS.find((p) => p.id === program)?.schedule.match(/\d/)?.[0]);
    await updateSettings({ unit: usesPounds ? 'lb' : 'kg', health, onboarded: true, ...(days ? { weeklyGoal: days } : {}) });
  };

  const steps: { glyph: GlyphName; title: string; body: string; content?: ReactNode; actions: ReactNode }[] = [
    {
      glyph: 'dumbbell',
      title: 'RepLog',
      body: 'Log lifts in one tap, see your progress, get coached. Free, private, yours.',
      content: (
        <View className="gap-4">
          <Feature glyph="bolt" text="Last session pre-fills every set" />
          <Feature glyph="chart" text="Records, trends and muscle maps" />
          <Feature glyph="sparkles" text="A coach that builds plans for you" />
          <Feature glyph="lock" text="No account. Your data stays here." />
        </View>
      ),
      actions: <Primary label="Get started" onPress={() => setStep(1)} />,
    },
    {
      glyph: 'book',
      title: 'Pick a plan',
      body: 'Proven programs to start with. Change or add more anytime.',
      content: (
        <View className="gap-2">
          {PROGRAMS.map((p) => (
            <Choice key={p.id} title={p.name} body={p.schedule} selected={program === p.id} onPress={() => setProgram(p.id)} />
          ))}
          <Choice title="Start from scratch" body="Build your own routines" selected={program === null} onPress={() => setProgram(null)} />
        </View>
      ),
      actions: <Primary label="Continue" onPress={() => (healthSupported ? setStep(2) : finish(false))} disabled={busy} />,
    },
    {
      glyph: 'heart',
      title: 'Apple Health',
      body: 'Keep one record of your training and weight.',
      content: (
        <View className="gap-4">
          <Feature glyph="dumbbell" text="Workouts save to Health" />
          <Feature glyph="scale" text="Body weight comes from Health" />
          <Feature glyph="lock" text="Nothing leaves your phone" />
        </View>
      ),
      actions: (
        <View className="gap-2">
          <Primary label="Connect" onPress={() => finish(true)} disabled={busy} />
          <Button variant="ghost" size="lg" isDisabled={busy} onPress={() => finish(false)}>
            <Button.Label>Not now</Button.Label>
          </Button>
        </View>
      ),
    },
  ];
  const s = steps[step];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 12 }}>
      <Animated.View key={step} entering={enterStep} exiting={FadeOutLeft.duration(140)} className="flex-1">
        <ScrollView showsVerticalScrollIndicator={false} // Centred in the space above the buttons, so short steps don't leave a void in the middle.
          contentContainerClassName="grow justify-center gap-7 px-6 pb-6">
          <View className="h-20 w-20 items-center justify-center rounded-3xl bg-accent">
            <Glyph name={s.glyph} size={38} tone="accent-foreground" bounce={step} />
          </View>
          <View className="gap-2">
            <Text className="text-large-title font-bold tracking-tight text-foreground">{s.title}</Text>
            <Text className="text-body leading-7 text-muted">{s.body}</Text>
          </View>
          {s.content}
        </ScrollView>
      </Animated.View>
      <View className="gap-4 px-6 pt-2">
        <View className="flex-row justify-center gap-1.5">
          {steps.slice(0, healthSupported ? 3 : 2).map((_, i) => (
            <View key={i} className={`h-1.5 rounded-full ${i === step ? 'w-6 bg-accent' : 'w-1.5 bg-default'}`} />
          ))}
        </View>
        {s.actions}
      </View>
    </View>
  );
}

function Primary({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Button size="lg" isDisabled={disabled} onPress={onPress}>
      <Button.Label>{label}</Button.Label>
    </Button>
  );
}

function Feature({ glyph, text }: { glyph: GlyphName; text: string }) {
  return (
    <View className="flex-row items-center gap-4">
      <View className="h-11 w-11 items-center justify-center rounded-2xl bg-accent/12">
        <Glyph name={glyph} tone="accent" />
      </View>
      <Text className="min-w-0 flex-1 text-body font-medium text-foreground">{text}</Text>
    </View>
  );
}

function Choice({ title, body, selected, onPress }: { title: string; body: string; selected: boolean; onPress: () => void }) {
  return (
    <Tap
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className={`flex-row items-center gap-3 rounded-2xl border-2 px-4 py-3 ${selected ? 'border-accent bg-accent/8' : 'border-transparent bg-surface'}`}
    >
      <View className="min-w-0 flex-1">
        <Text className="text-body font-semibold text-foreground" numberOfLines={1}>
          {title}
        </Text>
        <Text className="text-subhead text-muted" numberOfLines={1}>
          {body}
        </Text>
      </View>
      <View className={`h-6 w-6 items-center justify-center rounded-full ${selected ? 'bg-accent' : 'border-2 border-border'}`}>
        {selected ? <Glyph name="check" size={12} tone="accent-foreground" weight="bold" /> : null}
      </View>
    </Tap>
  );
}