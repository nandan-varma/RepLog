import * as HealthKit from '@kingstinct/react-native-healthkit';
import { AuthorizationRequestStatus, AuthorizationStatus } from '@kingstinct/react-native-healthkit';
import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { kv } from '@/db/schema';

import { getSettings } from './settings';

/** Apple Health is the source of truth for body weight and where finished workouts are saved. iOS only. */
export const healthSupported = process.env.EXPO_OS === 'ios' && HealthKit.isHealthDataAvailable();

const BODY_MASS = 'HKQuantityTypeIdentifierBodyMass';

/** Demo mode keeps body weight in kv as [epoch ms, kg] pairs, oldest first. Every HealthKit call below checks it. */
export const DEMO_WEIGHTS_KEY = 'demo:weights';
type DemoWeights = [number, number][];

const isDemo = async () => (await getSettings()).demo;

async function readDemoWeights(): Promise<DemoWeights> {
  const [row] = await db.select().from(kv).where(eq(kv.key, DEMO_WEIGHTS_KEY));
  return row ? (JSON.parse(row.value) as DemoWeights) : [];
}

export async function connectHealth() {
  if (await isDemo()) return true;
  if (!healthSupported) return false;
  return HealthKit.requestAuthorization({
    toShare: ['HKWorkoutTypeIdentifier', BODY_MASS],
    toRead: [BODY_MASS],
  });
}

export async function saveWorkoutToHealth(start: Date, end: Date) {
  if (!healthSupported || (await isDemo())) return;
  // Without write access (not asked or denied) skip silently; the workout is saved locally either way.
  if (HealthKit.authorizationStatusFor('HKWorkoutTypeIdentifier') !== AuthorizationStatus.sharingAuthorized) return;
  await HealthKit.saveWorkoutSample(HealthKit.WorkoutActivityType.traditionalStrengthTraining, [], start, end);
}

export interface BodyWeight {
  date: Date;
  kg: number;
}

export async function getBodyWeights(limit = 90): Promise<BodyWeight[]> {
  if (await isDemo()) {
    return (await readDemoWeights())
      .slice(-limit)
      .reverse()
      .map(([ms, kg]) => ({ date: new Date(ms), kg }));
  }
  if (!healthSupported) return [];
  try {
    // HealthKit throws "Authorization not determined" if the permission sheet was never shown, so check first.
    const status = await HealthKit.getRequestStatusForAuthorization({ toShare: ['HKWorkoutTypeIdentifier', BODY_MASS], toRead: [BODY_MASS] });
    if (status === AuthorizationRequestStatus.shouldRequest) return [];
    const samples = await HealthKit.queryQuantitySamples(BODY_MASS, { limit, unit: 'kg', ascending: false });
    return samples.map((s) => ({ date: new Date(s.startDate), kg: s.quantity }));
  } catch (error) {
    // Health data is optional: a denied/revoked permission or locked store means no readings, never a crash.
    console.warn('Could not read body weight from Apple Health', error);
    return [];
  }
}

export async function saveBodyWeight(kg: number, date = new Date()) {
  if (await isDemo()) {
    const value = JSON.stringify([...(await readDemoWeights()), [date.getTime(), kg]].sort((a, b) => a[0] - b[0]));
    await db.insert(kv).values({ key: DEMO_WEIGHTS_KEY, value }).onConflictDoUpdate({ target: kv.key, set: { value } });
    return;
  }
  if (!healthSupported) throw new Error('Apple Health is not available on this device');
  await connectHealth();
  if (HealthKit.authorizationStatusFor(BODY_MASS) !== AuthorizationStatus.sharingAuthorized) {
    throw new Error('Allow RepLog to save to Apple Health in Settings > Health > Data Access & Devices.');
  }
  await HealthKit.saveQuantitySample(BODY_MASS, 'kg', kg, date, date);
}
