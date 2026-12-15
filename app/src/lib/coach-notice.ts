import { eq } from 'drizzle-orm';
import { Alert } from 'react-native';
import { openBrowserAsync } from 'expo-web-browser';

import { db } from '@/db';
import { kv } from '@/db/schema';

const KEY = 'coach-notice';
const PRIVACY_URL = `${process.env.EXPO_PUBLIC_API_URL}/privacy`;

/**
 * One-time disclosure before the first coach request: what is sent, and where.
 * Resolves true once the user has accepted (now or earlier), false if they cancelled.
 */
export async function ensureCoachNotice(): Promise<boolean> {
  const [row] = await db.select().from(kv).where(eq(kv.key, KEY));
  if (row) return true;
  const accepted = await new Promise<boolean>((resolve) =>
    Alert.alert(
      'Before you chat',
      'Your messages, your name, units and today’s date, and the workout details the coach looks up are sent to our server and processed by Cloudflare Workers AI to write a reply. Apple Health data is never sent. Nothing is kept after the reply.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Privacy policy', onPress: () => (void openBrowserAsync(PRIVACY_URL), resolve(false)) },
        { text: 'Continue', isPreferred: true, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
  if (accepted) await db.insert(kv).values({ key: KEY, value: '1' }).onConflictDoNothing();
  return accepted;
}
