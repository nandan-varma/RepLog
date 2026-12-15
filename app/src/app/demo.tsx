import { Redirect, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { eraseAllData } from '@/db/actions';
import { seedDemoData } from '@/db/seed';

/** replog://demo — dev builds only: wipes local data and fills the app for App Store screenshots. */
export default function Demo() {
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<Error>();

  useEffect(() => {
    if (!__DEV__ || started.current) return;
    started.current = true;
    eraseAllData()
      .then(seedDemoData)
      .then(() => router.replace('/'))
      .catch(setError);
  }, [router]);

  if (error) throw error;
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <View className="flex-1 items-center justify-center bg-background">
      <ActivityIndicator />
    </View>
  );
}
