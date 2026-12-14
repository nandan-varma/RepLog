import '@/global.css';

import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { HeroUINativeProvider, useThemeColor } from 'heroui-native';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useUniwind } from 'uniwind';

import { db } from '@/db';
import { prepareDatabase } from '@/db/seed';
import { CatalogProvider } from '@/lib/catalog';

import migrations from '../../drizzle/migrations';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const migration = useMigrations(db, migrations);
  const [prepared, setPrepared] = useState<true | Error>();

  useEffect(() => {
    if (!migration.success) return;
    prepareDatabase().then(
      () => setPrepared(true),
      (error: Error) => setPrepared(error),
    );
  }, [migration.success]);

  useEffect(() => {
    if (prepared) SplashScreen.hide();
  }, [prepared]);

  if (migration.error) throw migration.error;
  if (prepared instanceof Error) throw prepared;
  if (!prepared) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <HeroUINativeProvider>
        <CatalogProvider>
          <Navigation />
        </CatalogProvider>
      </HeroUINativeProvider>
    </GestureHandlerRootView>
  );
}

function Navigation() {
  const { theme } = useUniwind();
  const [background, foreground, accent] = useThemeColor(['background', 'foreground', 'accent']);
  const base = theme === 'dark' ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider
      value={{ ...base, colors: { ...base.colors, background, card: background, text: foreground, primary: accent } }}
    >
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: background } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="workout" options={{ presentation: 'modal', title: 'Workout' }} />
        <Stack.Screen name="add-exercise" options={{ presentation: 'modal', title: 'Add exercises' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: '' }} />
        <Stack.Screen name="history/[id]" options={{ title: '' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </ThemeProvider>
  );
}