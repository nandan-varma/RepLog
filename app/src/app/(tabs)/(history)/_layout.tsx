import { Stack } from 'expo-router';

export default function Layout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: true, headerTransparent: process.env.EXPO_OS === 'ios', headerShadowVisible: false }}>
      <Stack.Screen name="history" options={{ title: 'History' }} />
    </Stack>
  );
}
