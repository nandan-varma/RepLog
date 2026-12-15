import Constants from 'expo-constants';
import { openBrowserAsync } from 'expo-web-browser';
import { ListGroup, useThemeColor, useToast } from 'heroui-native';
import { type ReactNode, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';
import { useUniwind } from 'uniwind';

import { DateField } from '@/components/date-field';
import { Glyph, type GlyphName } from '@/components/glyph';
import { GlyphTile, Screen, Section, Segmented } from '@/components/ui';
import { eraseAllData } from '@/db/actions';
import { exportCsv, exportJson, importCsv, importJson } from '@/lib/backup';
import { formatRest } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { connectHealth, healthSupported } from '@/lib/health';
import { scheduleReminders, weekdayName } from '@/lib/rest';
import { ACCENTS, type Accent, type Settings, UNIT_DEFAULTS, updateSettings, useSettings } from '@/lib/settings';
import { formatNumber, toDisplay } from '@/lib/units';

const PRIVACY_URL = `${process.env.EXPO_PUBLIC_API_URL}/privacy`;
const LB = 0.45359237;

export default function SettingsScreen() {
  const s = useSettings();
  const { toast } = useToast();
  const [name, setName] = useState(s.name);
  const save = (patch: Partial<Settings>) => {
    haptic.tap();
    updateSettings(patch);
  };

  const run = (label: string, fn: () => Promise<number | null | void>) => async () => {
    try {
      const n = await fn();
      if (n === null) return;
      toast.show({ variant: 'success', label: typeof n === 'number' ? `Imported ${n} ${n === 1 ? 'workout' : 'workouts'}` : label });
    } catch (e) {
      toast.show({ variant: 'danger', label: 'Something went wrong', description: (e as Error).message });
    }
  };

  const setReminders = async (reminders: Settings['reminders']) => {
    await updateSettings({ reminders });
    await scheduleReminders(reminders);
  };
  const reminderTime = new Date(2000, 0, 1, s.reminders?.hour ?? 18, s.reminders?.minute ?? 0);

  const jumps = s.unit === 'kg' ? [1, 2.5, 5] : [2.5, 5, 10];
  const bars = s.unit === 'kg' ? [15, 20] : [35, 45];
  const allPlates = s.unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25, 0.5] : [45, 35, 25, 10, 5, 2.5, 1.25];
  const toKg = (v: number) => (s.unit === 'kg' ? v : v * LB);
  const owned = new Set(s.plates.map((p) => formatNumber(toDisplay(p, s.unit))));

  const erase = () =>
    Alert.alert('Erase everything?', 'All workouts, routines and settings on this phone will be deleted. Export a backup first if you might want them.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Erase', style: 'destructive', onPress: () => eraseAllData() },
    ]);

  return (
    <Screen contentContainerClassName="gap-8">
      <Section title="You">
        <TextInput
          value={name}
          onChangeText={setName}
          onBlur={() => save({ name: name.trim() })}
          placeholder="Your first name"
          autoCapitalize="words"
          textContentType="givenName"
          returnKeyType="done"
          accessibilityLabel="Your first name"
          className="rounded-2xl bg-surface px-4 text-foreground"
          // Explicit metrics: an inherited line height otherwise sinks single-line text on iOS.
          style={{ height: 48, fontSize: 17, lineHeight: 22, paddingVertical: 0 }}
          placeholderTextColorClassName="accent-muted"
        />
      </Section>

      <Section title="Workouts">
        <Field label="Weights in">
          <Segmented value={s.unit} onChange={(unit) => save({ unit: unit as Settings['unit'] })} options={[['kg', 'Kilograms'], ['lb', 'Pounds']]} />
        </Field>
        <Field label="Workouts a week" hint="Your goal for the weekly ring on Today.">
          <Segmented value={String(s.weeklyGoal)} onChange={(v) => save({ weeklyGoal: Number(v) })} options={[2, 3, 4, 5, 6].map((n) => [String(n), String(n)])} />
        </Field>
        <Field label="Rest timer" hint="Starts when you check off a set.">
          <Segmented value={String(s.restSeconds)} onChange={(v) => save({ restSeconds: Number(v) })} options={[0, 60, 90, 120, 180].map((n) => [String(n), formatRest(n)])} />
        </Field>
        <Field label="Weight jumps" hint="Used when progressing and for warm-ups.">
          <Segmented
            value={formatNumber(toDisplay(s.increment, s.unit))}
            onChange={(v) => save({ increment: toKg(Number(v)) })}
            options={jumps.map((j) => [formatNumber(j), `${formatNumber(j)} ${s.unit}`])}
          />
        </Field>
        <Field label="Barbell">
          <Segmented
            value={formatNumber(Math.round(toDisplay(s.barWeight, s.unit)))}
            onChange={(v) => save({ barWeight: toKg(Number(v)) })}
            options={bars.map((b) => [formatNumber(b), `${b} ${s.unit}`])}
          />
        </Field>
        <Field label="Plates you have">
          <View className="flex-row flex-wrap gap-2">
            {allPlates.map((p) => {
              const on = owned.has(formatNumber(p));
              return (
                <Pressable
                  key={p}
                  onPress={() => save({ plates: on ? s.plates.filter((x) => formatNumber(toDisplay(x, s.unit)) !== formatNumber(p)) : [...s.plates, toKg(p)] })}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  className={`h-11 min-w-[52px] items-center justify-center rounded-full border px-3 ${on ? 'border-accent bg-accent/15' : 'border-transparent bg-surface'}`}
                >
                  <Text className={`font-semibold ${on ? 'text-accent' : 'text-muted'}`}>{formatNumber(p)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Field>
        <Pressable onPress={() => save({ ...UNIT_DEFAULTS[s.unit] })} className="self-start px-1">
          <Text className="text-subhead font-medium text-accent">Reset gym setup</Text>
        </Pressable>
      </Section>

      <Section title="Look">
        <Field label="Theme">
          <Segmented value={s.theme} onChange={(theme) => save({ theme: theme as Settings['theme'] })} options={[['system', 'Auto'], ['light', 'Light'], ['dark', 'Dark']]} />
        </Field>
        <Field label="Accent">
          <View className="flex-row flex-wrap justify-between gap-y-3">
            {(Object.keys(ACCENTS) as Accent[]).map((a) => (
              <Swatch key={a} accent={a} selected={s.accent === a} onPress={() => save({ accent: a })} />
            ))}
          </View>
        </Field>
      </Section>

      <Section title="While training">
        <ListGroup>
          <Toggle glyph="lock" label="Keep screen on" value={s.keepAwake} onChange={(keepAwake) => save({ keepAwake })} />
          <Toggle glyph="bolt" label="Haptics" value={s.haptics} onChange={(haptics) => save({ haptics })} />
          {process.env.EXPO_OS === 'ios' ? (
            <Toggle glyph="timer" label="Rest timer on Lock Screen" value={s.liveActivity} onChange={(liveActivity) => save({ liveActivity })} />
          ) : null}
          {healthSupported ? (
            <Toggle
              glyph="heart"
              label="Apple Health"
              value={s.health}
              onChange={async (health) => {
                if (health) await connectHealth();
                save({ health });
              }}
            />
          ) : null}
        </ListGroup>
      </Section>

      <Section title="Reminders">
        <View className="flex-row justify-between">
          {[2, 3, 4, 5, 6, 7, 1].map((day) => {
            const days = s.reminders?.days ?? [];
            const on = days.includes(day);
            return (
              <Pressable
                key={day}
                onPress={() => {
                  haptic.tap();
                  const next = on ? days.filter((d) => d !== day) : [...days, day];
                  setReminders(next.length ? { days: next, hour: reminderTime.getHours(), minute: reminderTime.getMinutes() } : null);
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={weekdayName(day)}
                className={`h-11 w-11 items-center justify-center rounded-full border ${on ? 'border-accent bg-accent/15' : 'border-transparent bg-surface'}`}
              >
                <Text className={`text-subhead font-semibold ${on ? 'text-accent' : 'text-muted'}`}>{weekdayName(day).slice(0, 2)}</Text>
              </Pressable>
            );
          })}
        </View>
        {s.reminders ? (
          <View className="flex-row items-center justify-between rounded-2xl bg-surface px-4 py-2">
            <Text className="text-body text-foreground">Time</Text>
            <DateField value={reminderTime} mode="time" onChange={(d) => s.reminders && setReminders({ ...s.reminders, hour: d.getHours(), minute: d.getMinutes() })} />
          </View>
        ) : (
          <Text className="px-1 text-subhead text-muted">Pick days to get a nudge to train.</Text>
        )}
      </Section>

      <Section title="Your data">
        <ListGroup>
          <Row glyph="share" label="Export backup" detail="JSON" onPress={run('Backup ready', exportJson)} />
          <Row glyph="list" label="Export spreadsheet" detail="CSV" onPress={run('Spreadsheet ready', exportCsv)} />
          <Row glyph="download" label="Import backup" onPress={run('Imported', importJson)} />
          <Row glyph="swap" label="Import from Strong or Hevy" onPress={run('Imported', importCsv)} />
        </ListGroup>
        <Text className="px-1 text-subhead text-muted">Everything stays on this phone unless you export it.</Text>
      </Section>

      <Section title="About">
        <ListGroup>
          <Row glyph="lock" label="Privacy policy" onPress={() => openBrowserAsync(PRIVACY_URL)} />
          <Row glyph="info" label="Version" detail={Constants.expoConfig?.version} />
          <Row glyph="trash" label="Erase all data" danger onPress={erase} />
        </ListGroup>
      </Section>
    </Screen>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-subhead font-semibold text-muted">{label}</Text>
      {children}
      {hint ? <Text className="px-1 text-footnote text-muted">{hint}</Text> : null}
    </View>
  );
}

function Swatch({ accent, selected, onPress }: { accent: Accent; selected: boolean; onPress: () => void }) {
  const dark = useUniwind().theme === 'dark';
  const color = ACCENTS[accent][dark ? 'dark' : 'light'];
  return (
    <Pressable onPress={onPress} accessibilityLabel={ACCENTS[accent].label} className="items-center gap-1">
      <View className={`h-12 w-12 items-center justify-center rounded-full ${selected ? 'border-[3px] border-foreground' : ''}`} style={{ backgroundColor: color }}>
        {selected ? <Glyph name="check" size={16} color={ACCENTS[accent][dark ? 'onDark' : 'onLight']} weight="bold" /> : null}
      </View>
      <Text className="text-caption2 text-muted">{ACCENTS[accent].label}</Text>
    </Pressable>
  );
}

function Toggle({ glyph, label, value, onChange }: { glyph: GlyphName; label: string; value: boolean; onChange: (v: boolean) => void }) {
  const accent = useThemeColor('accent');
  return (
    <ListGroup.Item>
      <ListGroup.ItemPrefix>
        <GlyphTile name={glyph} />
      </ListGroup.ItemPrefix>
      <ListGroup.ItemContent>
        <ListGroup.ItemTitle>{label}</ListGroup.ItemTitle>
      </ListGroup.ItemContent>
      <ListGroup.ItemSuffix>
        <Switch value={value} onValueChange={onChange} trackColor={{ true: accent }} />
      </ListGroup.ItemSuffix>
    </ListGroup.Item>
  );
}

function Row({ glyph, label, detail, danger, onPress }: { glyph: GlyphName; label: string; detail?: string; danger?: boolean; onPress?: () => void }) {
  return (
    <ListGroup.Item onPress={onPress} disabled={!onPress}>
      <ListGroup.ItemPrefix>
        <GlyphTile name={glyph} tone={danger ? 'danger' : 'accent'} />
      </ListGroup.ItemPrefix>
      <ListGroup.ItemContent>
        <ListGroup.ItemTitle className={danger ? 'text-danger' : undefined}>{label}</ListGroup.ItemTitle>
      </ListGroup.ItemContent>
      {detail ? (
        <ListGroup.ItemSuffix>
          <Text className="text-muted">{detail}</Text>
        </ListGroup.ItemSuffix>
      ) : onPress ? (
        <ListGroup.ItemSuffix />
      ) : null}
    </ListGroup.Item>
  );
}