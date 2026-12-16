import { Stack } from 'expo-router';

/** Errors here show a recovery screen in place, not a blank app. */
export { RouteErrorBoundary as ErrorBoundary } from '@/components/error-screen';

/** Tab roots have no header: the tab bar already names the screen, and each screen's top row carries its actions. */
export default function Layout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="exercises" options={{ title: 'Exercises' }} />
    </Stack>
  );
}
