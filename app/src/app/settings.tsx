import Constants from 'expo-constants';
import { openBrowserAsync } from 'expo-web-browser';
import { ListGroup, Tabs, useToast } from 'heroui-native';
import { ScrollView, Text, View } from 'react-native';

import { setSetting } from '@/db/actions';
import { useSettings } from '@/hooks/use-settings';
import { exportBackup, importBackup } from '@/lib/backup';

const REST_OPTIONS = [0, 60, 90, 120, 180];
const PRIVACY_URL = `${process.env.EXPO_PUBLIC_API_URL}/privacy`;

export default function SettingsScreen() {
  const { unit, restSeconds } = useSettings();
  const { toast } = useToast();

  const runImport = async () => {
    try {
      const added = await importBackup();
      if (added === null) return;
      toast.show({ variant: 'success', label: `Imported ${added} ${added === 1 ? 'workout' : 'workouts'}` });
    } catch (error) {
      toast.show({ variant: 'danger', label: 'Import failed', description: (error as Error).message });
    }
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerClassName="gap-6 p-4 pb-16">
      <Section title="Weight unit">
        <Tabs value={unit} onValueChange={(v) => setSetting('unit', v === 'lb' ? 'lb' : 'kg')}>
          <Tabs.List>
            <Tabs.Indicator />
            <Tabs.Trigger value="kg">
              <Tabs.Label>Kilograms</Tabs.Label>
            </Tabs.Trigger>
            <Tabs.Trigger value="lb">
              <Tabs.Label>Pounds</Tabs.Label>
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      </Section>

      <Section title="Rest timer" hint="Starts automatically when you check off a set.">
        <Tabs value={String(restSeconds)} onValueChange={(v) => setSetting('restSeconds', Number(v))}>
          <Tabs.List>
            <Tabs.Indicator />
            {REST_OPTIONS.map((s) => (
              <Tabs.Trigger key={s} value={String(s)}>
                <Tabs.Label>{s === 0 ? 'Off' : s < 120 ? `${s}s` : `${s / 60}m`}</Tabs.Label>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
      </Section>

      <Section title="Your data" hint="Everything stays on this phone. Export a backup to move it or keep it safe.">
        <ListGroup>
          <ListGroup.Item onPress={exportBackup}>
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle>Export backup</ListGroup.ItemTitle>
            </ListGroup.ItemContent>
            <ListGroup.ItemSuffix />
          </ListGroup.Item>
          <ListGroup.Item onPress={runImport}>
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle>Import backup</ListGroup.ItemTitle>
            </ListGroup.ItemContent>
            <ListGroup.ItemSuffix />
          </ListGroup.Item>
        </ListGroup>
      </Section>

      <Section title="About">
        <ListGroup>
          <ListGroup.Item onPress={() => openBrowserAsync(PRIVACY_URL)}>
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle>Privacy policy</ListGroup.ItemTitle>
            </ListGroup.ItemContent>
            <ListGroup.ItemSuffix />
          </ListGroup.Item>
          <ListGroup.Item disabled>
            <ListGroup.ItemContent>
              <ListGroup.ItemTitle>Version</ListGroup.ItemTitle>
            </ListGroup.ItemContent>
            <ListGroup.ItemSuffix>
              <Text className="text-muted">{Constants.expoConfig?.version}</Text>
            </ListGroup.ItemSuffix>
          </ListGroup.Item>
        </ListGroup>
      </Section>
    </ScrollView>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 text-sm font-semibold uppercase text-muted">{title}</Text>
      {children}
      {hint ? <Text className="px-1 text-sm text-muted">{hint}</Text> : null}
    </View>
  );
}