import '@/global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { HeroUINativeProvider, useThemeColor } from 'heroui-native';
import { useEffect, useLayoutEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { Uniwind, useUniwind } from 'uniwind';

import { db } from '@/db';
import { useLive } from '@/db/live';
import { CatalogProvider } from '@/lib/catalog';
import { setHapticsEnabled } from '@/lib/haptics';
import { ACCENTS, getSettings, type Settings, SettingsContext } from '@/lib/settings';

import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const migration = useMigrations(db, migrations);
  if (migration.error) throw migration.error;
  if (!migration.success) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <HeroUINativeProvider config={{ toast: { defaultProps: { placement: 'top' } } }}>
          <CatalogProvider>
            <App />
          </CatalogProvider>
        </HeroUINativeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

function useAppearance(settings: Settings | undefined) {
  useLayoutEffect(() => {
    if (!settings) return;
    Uniwind.setTheme(settings.theme);
    const accent = ACCENTS[settings.accent];
    Uniwind.updateCSSVariables('light', { '--accent': accent.light, '--accent-foreground': accent.onLight });
    Uniwind.updateCSSVariables('dark', { '--accent': accent.dark, '--accent-foreground': accent.onDark });
    setHapticsEnabled(settings.haptics);
  }, [settings]);
}

function App() {
  const settings = useLive(getSettings, [], ['kv']);
  useAppearance(settings);
  useEffect(() => {
    if (settings) SplashScreen.hide();
  }, [settings]);
  if (!settings) return null;
  return (
    <SettingsContext value={settings}>
      <Navigation onboarded={settings.onboarded} />
    </SettingsContext>
  );
}

function Navigation({ onboarded }: { onboarded: boolean }) {
  const { theme } = useUniwind();
  const [background, foreground, accent, surface] = useThemeColor(['background', 'foreground', 'accent', 'surface']);
  const base = theme === 'dark' ? DarkTheme : DefaultTheme;
  const ios = process.env.EXPO_OS === 'ios';

  return (
    <ThemeProvider value={{ ...base, colors: { ...base.colors, background, card: background, text: foreground, primary: accent, border: surface } }}>
      <Stack
        screenOptions={{
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
          headerTransparent: ios,
          contentStyle: { backgroundColor: background },
        }}
      >
        {/* Unguarded so the dev-only demo seeder works mid-onboarding and survives its own erase. */}
        <Stack.Screen name="demo" options={{ headerShown: false }} />
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
          <Stack.Screen
            name="workout/[id]"
            // A past workout's title is its date, set by the screen once it loads; empty until then, never the route name.
            options={({ route }) => ({ title: (route.params as { id?: string } | undefined)?.id === 'active' ? 'Workout' : '', presentation: 'modal', headerTransparent: false })}
          />
          <Stack.Screen name="picker" options={{ presentation: 'modal', title: 'Add exercises', headerTransparent: false }} />
          <Stack.Screen
            name="reorder"
            options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true, title: 'Reorder', headerTransparent: false }}
          />
          <Stack.Screen
            name="plates"
            options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, headerShown: false }}
          />
          <Stack.Screen
            name="weigh"
            options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, headerShown: false }}
          />
          <Stack.Screen
            name="exercise/[id]"
            // Opened from a live workout it stacks as a sheet over the workout; elsewhere it's a normal push.
            options={({ route }) => ({ title: '', presentation: (route.params as { overModal?: string })?.overModal ? 'modal' : 'card' })}
          />
          <Stack.Screen name="exercise/edit" options={{ presentation: 'modal', title: 'Exercise', headerTransparent: false }} />
          <Stack.Screen name="routine/[id]" options={{ title: '' }} />
          <Stack.Screen name="programs" options={{ title: 'Programs' }} />
          <Stack.Screen name="history" options={{ title: 'History' }} />
          <Stack.Screen
            name="chats"
            options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true, title: 'Chats', headerTransparent: false }}
          />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="credits" options={{ title: 'Credits' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}