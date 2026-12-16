import { reloadAppAsync } from 'expo';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

/**
 * Shown instead of a blank app when a screen throws. Uses only React Native and theme classes so it
 * still renders when the error came from a provider above it (the root boundary sits outside HeroUI).
 */
export function ErrorScreen({ error, retry, title = 'Something went wrong' }: { error: Error; retry?: () => void; title?: string }) {
  const [details, setDetails] = useState(false);
  const detail = error.message || String(error);

  useEffect(() => {
    // The native splash is held until settings load; an early failure must not leave it up forever.
    SplashScreen.hide();
    console.error(error);
  }, [error]);

  return (
    <View className="flex-1 bg-background px-6 pb-8 pt-20">
      <View className="flex-1 justify-center gap-7">
        <View className="h-16 w-16 items-center justify-center rounded-3xl border border-accent/40 bg-accent/12" style={{ borderCurve: 'continuous' }}>
          <Text accessibilityElementsHidden className="text-title1 font-bold text-accent">
            !
          </Text>
        </View>
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-large-title font-bold tracking-tight text-foreground">
            {title}
          </Text>
          <Text className="text-body leading-7 text-muted">
            Your data is safe on this phone. Nothing was lost. Try again, or restart RepLog if the problem keeps happening.
          </Text>
        </View>
        <View className="gap-3">
          {retry ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Try again"
              onPress={retry}
              className="min-h-13 items-center justify-center rounded-full border border-accent bg-accent/12 px-5 active:opacity-70"
            >
              <Text className="text-body font-semibold text-accent">Try again</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Restart RepLog"
            onPress={() => void reloadAppAsync()}
            className={`min-h-13 items-center justify-center rounded-full px-5 active:opacity-70 ${retry ? 'bg-surface' : 'border border-accent bg-accent/12'}`}
          >
            <Text className={`text-body font-semibold ${retry ? 'text-foreground' : 'text-accent'}`}>Restart RepLog</Text>
          </Pressable>
        </View>
        <View className="items-center gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={details ? 'Hide error details' : 'Show error details'}
            onPress={() => setDetails((open) => !open)}
            className="min-h-11 justify-center px-3"
          >
            <Text className="text-footnote font-medium text-muted">{details ? 'Hide details' : 'Details'}</Text>
          </Pressable>
          {details ? (
            <ScrollView className="max-h-36 w-full rounded-2xl bg-surface" contentContainerClassName="p-4">
              <Text selectable className="text-footnote leading-5 text-muted">
                {detail}
              </Text>
            </ScrollView>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** Route-level boundary: export it from a layout as `ErrorBoundary`. */
export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorScreen error={error} retry={retry} />;
}
