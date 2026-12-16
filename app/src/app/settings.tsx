import Constants from 'expo-constants';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { ListGroup, useThemeColor, useToast } from 'heroui-native';
import { type ReactNode, useEffect, useState } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useUniwind } from 'uniwind';

import { DateField } from '@/components/date-field';
import { Glyph, type GlyphName } from '@/components/glyph';
import { GlyphTile, Screen, Section, Segmented } from '@/components/ui';
import { eraseAllData } from '@/db/actions';
import { exportCsv, exportJson, type ImportResult, importCsv, importJson } from '@/lib/backup';
import { formatRest } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { connectHealth, healthSupported } from '@/lib/health';
import { enterAt } from '@/lib/motion';
import { getNotificationPermission, openNotificationSettings, requestNotificationPermission, useNotificationPermission } from '@/lib/notifications';
import { scheduleReminders, weekdayName } from '@/lib/rest';
import { ACCENTS, type Accent, type Settings, type Unit, UNIT_DEFAULTS, updateSettings, useSettings } from '@/lib/settings';
import { formatNumber } from '@/lib/units';
import { PRIVACY_URL } from '@/lib/env';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

const LB = 0.45359237;

export default function SettingsScreen() {
  const s = useSettings();
  const { toast } = useToast();
  const [notificationPermission, refreshPermission] = useNotificationPermission();
  const [draftName, setDraftName] = useState<string>();
  const fail = (label: string) => (e: unknown) => toast.show({ variant: 'danger', label, description: (e as Error).message });
  const save = (patch: Partial<Settings>) => {
    haptic.tap();
    updateSettings(patch).catch(fail("Couldn't save that setting"));
  };

  const run = (label: string, fn: () => Promise<ImportResult | null | void>) => async () => {
    try {
      const result = await fn();
      if (result === null) return;
      if (!result) return toast.show({ variant: 'success', label });
      const parts = [
        result.duplicateWorkouts ? `${result.duplicateWorkouts} already on this phone` : null,
        result.routines ? `${result.routines} ${result.routines === 1 ? 'routine' : 'routines'} added` : null,
        result.duplicateRoutines ? `${result.duplicateRoutines} identical ${result.duplicateRoutines === 1 ? 'routine' : 'routines'} skipped` : null,
        result.notes === 'kept' ? 'Notes were kept' : result.notes === 'none' ? 'The file had no notes' : null,
      ].filter(Boolean);
      toast.show({
        variant: 'success',
        label: `Imported ${result.workouts} ${result.workouts === 1 ? 'workout' : 'workouts'}`,
        description: parts.join(' · ') || undefined,
      });
    } catch (e) {
      toast.show({ variant: 'danger', label: 'Something went wrong', description: (e as Error).message });
    }
  };

  /** Makes sure the system notification prompt has been shown; if it was denied, points to Settings. */
  const askNotifications = async () => {
    const before = await getNotificationPermission();
    if (before === 'granted') return true;
    if (before === 'undetermined' && (await requestNotificationPermission()) === 'granted') {
      haptic.success();
      refreshPermission();
      return true;
    }
    refreshPermission();
    Alert.alert('Notifications are off', 'Turn on notifications in Settings to get rest timer alerts and training reminders.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => void openNotificationSettings() },
    ]);
    return false;
  };

  const setReminders = async (reminders: Settings['reminders']) => {
    try {
      if (reminders && !(await askNotifications())) return;
      await updateSettings({ reminders });
      await scheduleReminders(reminders);
    } catch (e) {
      fail("Couldn't schedule reminders")(e);
    }
  };

  // Turning notifications on in system Settings while reminders exist schedules them as soon as we return.
  useEffect(() => {
    if (notificationPermission !== 'granted' || !s.reminders) return;
    scheduleReminders(s.reminders).catch(fail("Couldn't schedule reminders"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the system permission changes
  }, [notificationPermission]);

  const enableNotifications = async () => {
    const wasGranted = notificationPermission === 'granted';
    if (await askNotifications()) {
      if (wasGranted) toast.show({ variant: 'success', label: 'Notifications are allowed' });
      else {
        toast.show({ variant: 'success', label: 'Notifications on', description: 'Rest alerts and reminders will now come through.' });
        if (s.reminders) await scheduleReminders(s.reminders).catch(fail("Couldn't schedule reminders"));
      }
    }
  };
  const reminderTime = new Date(2000, 0, 1, s.reminders?.hour ?? 18, s.reminders?.minute ?? 0);

  const jumps = s.unit === 'kg' ? [1, 2.5, 5] : [2.5, 5, 10];
  const bars = s.unit === 'kg' ? [15, 20] : [35, 45];
  const allPlates = s.unit === 'kg' ? [25, 20, 15, 10, 5, 2.5, 1.25, 0.5] : [45, 35, 25, 10, 5, 2.5, 1.25];
  const toKg = (v: number) => (s.unit === 'kg' ? v : v * LB);
  // Option ids are plain numbers (String never localises); only labels go through formatNumber.
  const id = (displayValue: number) => String(Math.round(displayValue * 100) / 100);
  const stored = (kg: number) => id(s.unit === 'kg' ? kg : kg / LB);
  const owned = new Set(s.plates.map(stored));
  const togglePlate = (p: number) =>
    updateSettings((cur) => {
      const kg = cur.unit === 'kg' ? p : p * LB;
      const has = cur.plates.some((x) => Math.abs(x - kg) < 0.001);
      return { plates: has ? cur.plates.filter((x) => Math.abs(x - kg) >= 0.001) : [...cur.plates, kg] };
    });

  /** Strong files carry weights without a unit, so ask rather than assume the current setting. */
  const askUnit = () =>
    new Promise<Unit | null>((resolve) =>
      Alert.alert(
        'Weights in this file',
        'Strong exports weights without a unit. Which unit did you use in Strong?',
        [
          { text: 'Kilograms (kg)', onPress: () => resolve('kg') },
          { text: 'Pounds (lb)', onPress: () => resolve('lb') },
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      ),
    );

  const erase = () =>
    Alert.alert(
      'Erase everything?',
      'All workouts, routines, settings and reminders on this phone will be deleted. Workouts and body weight already saved to Apple Health are not deleted; remove them in the Health app. Export a backup first if you might want your data.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Erase', style: 'destructive', onPress: () => eraseAllData().catch((e: Error) => toast.show({ variant: 'danger', label: 'Couldn’t erase', description: e.message })) },
      ],
    );

  return (
    <Screen contentContainerClassName="gap-8">
      <SettingsSection title="You" index={0}>
        <TextInput
          value={draftName ?? s.name}
          onChangeText={setDraftName}
          onEndEditing={() => {
            const name = draftName?.trim();
            if (name !== undefined && name !== s.name) save({ name });
          }}
          placeholder="Your first name"
          autoCapitalize="words"
          textContentType="givenName"
          returnKeyType="done"
          accessibilityLabel="Your first name"
          className="min-h-12 rounded-2xl bg-surface px-4 py-0 text-body text-foreground"
          placeholderTextColorClassName="accent-muted"
        />
      </SettingsSection>

      <SettingsSection title="Workouts" index={1}>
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
            value={stored(s.increment)}
            onChange={(v) => save({ increment: toKg(Number(v)) })}
            options={jumps.map((j) => [id(j), `${formatNumber(j)} ${s.unit}`])}
          />
        </Field>
        <Field label="Barbell">
          <Segmented
            value={stored(s.barWeight)}
            onChange={(v) => save({ barWeight: toKg(Number(v)) })}
            options={bars.map((b) => [id(b), `${b} ${s.unit}`])}
          />
        </Field>
        <Field label="Plates you have">
          <View className="flex-row flex-wrap gap-2">
            {allPlates.map((p) => {
              const on = owned.has(id(p));
              return (
                <Pressable
                  key={p}
                  onPress={() => {
                    haptic.tap();
                    togglePlate(p).catch(fail("Couldn’t save your plates"));
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${formatNumber(p)} ${s.unit} plate`}
                  className={`h-11 min-w-[52px] items-center justify-center rounded-full border px-3 ${on ? 'border-accent bg-accent/12' : 'border-transparent bg-surface'}`}
                >
                  <Text className={`font-semibold ${on ? 'text-accent' : 'text-muted'}`}>{formatNumber(p)}</Text>
                </Pressable>
              );
            })}
          </View>
        </Field>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reset gym setup"
          onPress={() => Alert.alert('Reset gym setup?', 'Your barbell, plates, and weight jumps will return to the defaults for your unit.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Reset',
              style: 'destructive',
              onPress: run('Gym setup reset', async () => {
                await updateSettings((cur) => ({ ...UNIT_DEFAULTS[cur.unit] }));
                haptic.success();
              }),
            },
          ])}
          className="min-h-11 justify-center self-start px-2"
        >
          <Text className="text-subhead font-medium text-accent">Reset gym setup</Text>
        </Pressable>
      </SettingsSection>

      <SettingsSection title="Look" index={2}>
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
      </SettingsSection>

      <SettingsSection title="While training" index={3}>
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
                if (!health) return save({ health });
                try {
                  // The flag is the user's opt-in; iOS doesn't tell apps whether access was granted.
                  save({ health: await connectHealth() });
                } catch (e) {
                  fail("Couldn't connect to Apple Health")(e);
                }
              }}
            />
          ) : null}
        </ListGroup>
      </SettingsSection>

      <SettingsSection title="Reminders" index={4}>
        <ListGroup>
          <Row
            glyph="bell"
            label="Rest alerts & reminders"
            detail={notificationPermission === 'granted' ? 'Allowed' : notificationPermission === 'denied' ? 'Off' : notificationPermission === 'undetermined' ? 'Turn on' : undefined}
            onPress={enableNotifications}
          />
        </ListGroup>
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
      </SettingsSection>

      <SettingsSection title="Your data" index={5}>
        <ListGroup>
          <Row glyph="share" label="Export backup" detail="JSON" onPress={run('Backup ready', exportJson)} />
          <Row glyph="list" label="Export spreadsheet" detail="CSV" onPress={run('Spreadsheet ready', exportCsv)} />
          <Row glyph="download" label="Import backup" onPress={run('Imported', importJson)} />
          <Row glyph="swap" label="Import from Strong or Hevy" onPress={run('Imported', () => importCsv(askUnit))} />
        </ListGroup>
        <Text className="px-1 text-subhead text-muted">Everything stays on this phone unless you export it.</Text>
      </SettingsSection>

      <SettingsSection title="About" index={6}>
        <ListGroup>
          <Row glyph="lock" label="Privacy policy" onPress={() => openBrowserAsync(PRIVACY_URL)} />
          <Row glyph="book" label="Credits" onPress={() => router.push('/credits')} />
          <Row glyph="info" label="Version" detail={Constants.expoConfig?.version} />
          <Row glyph="trash" label="Erase all data" danger onPress={erase} />
        </ListGroup>
      </SettingsSection>
    </Screen>
  );
}

function SettingsSection({ title, index, children }: { title: string; index: number; children: ReactNode }) {
  return (
    <Animated.View entering={enterAt(index)}>
      <Section title={title}>{children}</Section>
    </Animated.View>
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
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={ACCENTS[accent].label} className="items-center gap-1">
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
        <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: accent }} />
      </ListGroup.ItemSuffix>
    </ListGroup.Item>
  );
}

function Row({ glyph, label, detail, danger, onPress }: { glyph: GlyphName; label: string; detail?: string; danger?: boolean; onPress?: () => void }) {
  return (
    <ListGroup.Item onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? label : undefined}>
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