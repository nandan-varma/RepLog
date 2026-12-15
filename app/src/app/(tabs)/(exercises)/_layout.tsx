import { Stack } from 'expo-router';

/** Tab roots have no header: the tab bar already names the screen, and each screen's top row carries its actions. */
export default function Layout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="exercises" options={{ title: 'Exercises' }} />
    </Stack>
  );
}
