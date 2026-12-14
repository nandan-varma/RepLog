import * as HealthKit from '@kingstinct/react-native-healthkit';

/** Apple Health is the source of truth for body weight and where finished workouts are saved. iOS only. */
export const healthSupported = process.env.EXPO_OS === 'ios' && HealthKit.isHealthDataAvailable();

const BODY_MASS = 'HKQuantityTypeIdentifierBodyMass';

export async function connectHealth() {
  if (!healthSupported) return false;
  return HealthKit.requestAuthorization({
    toShare: ['HKWorkoutTypeIdentifier', BODY_MASS],
    toRead: [BODY_MASS],
  });
}

export async function saveWorkoutToHealth(start: Date, end: Date) {
  if (!healthSupported) return;
  await HealthKit.saveWorkoutSample(HealthKit.WorkoutActivityType.traditionalStrengthTraining, [], start, end);
}

export interface BodyWeight {
  date: Date;
  kg: number;
}

export async function getBodyWeights(limit = 90): Promise<BodyWeight[]> {
  if (!healthSupported) return [];
  const samples = await HealthKit.queryQuantitySamples(BODY_MASS, { limit, unit: 'kg', ascending: false });
  return samples.map((s) => ({ date: new Date(s.startDate), kg: s.quantity }));
}

export async function saveBodyWeight(kg: number, date = new Date()) {
  if (!healthSupported) throw new Error('Apple Health is not available on this device');
  await connectHealth();
  await HealthKit.saveQuantitySample(BODY_MASS, 'kg', kg, date, date);
}