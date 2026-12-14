import { eq } from 'drizzle-orm';
import { File } from 'expo-file-system';
import { defaultDatabaseDirectory, openDatabaseSync } from 'expo-sqlite';

import { createRoutine } from './actions';
import { db } from './index';
import { sets, settings, workoutExercises, workouts } from './schema';

const STARTER_ROUTINES = [
  {
    name: 'Full Body',
    items: ['Barbell_Squat', 'Barbell_Bench_Press_-_Medium_Grip', 'Bent_Over_Barbell_Row', 'Standing_Military_Press', 'Plank'],
  },
  {
    name: 'Upper Body',
    items: ['Barbell_Bench_Press_-_Medium_Grip', 'Pullups', 'Dumbbell_Shoulder_Press', 'Seated_Cable_Rows', 'Dumbbell_Bicep_Curl', 'Triceps_Pushdown'],
  },
  {
    name: 'Lower Body',
    items: ['Barbell_Squat', 'Romanian_Deadlift', 'Leg_Press', 'Lying_Leg_Curls', 'Standing_Calf_Raises'],
  },
];

/** First-launch setup: bring over data from RepLog 1 and add starter routines. Runs once. */
export async function prepareDatabase() {
  const [done] = await db.select().from(settings).where(eq(settings.key, 'prepared'));
  if (done) return;
  await importVersion1Data();
  for (const routine of STARTER_ROUTINES) {
    await createRoutine(
      routine.name,
      routine.items.map((exerciseId) => ({ exerciseId, setCount: 3 })),
    );
  }
  await db.insert(settings).values({ key: 'prepared', value: new Date().toISOString() });
}

interface Version1Row {
  workoutId: number;
  startedAt: string;
  endedAt: string;
  workoutExerciseId: number;
  exerciseId: string;
  weight: number;
  reps: number;
  unit: string;
}

/** RepLog 1 kept finished workouts in replog.db with ISO dates and per-set units. */
async function importVersion1Data() {
  if (!new File(defaultDatabaseDirectory, 'replog.db').exists) return;
  const legacy = openDatabaseSync('replog.db');
  try {
    const hasTables = legacy.getFirstSync(`select 1 from sqlite_master where type = 'table' and name = 'sets'`);
    if (!hasTables) return;
    const rows = legacy.getAllSync<Version1Row>(`
      select w.id as workoutId, w.started_at as startedAt, w.ended_at as endedAt,
             we.id as workoutExerciseId, we.exercise_id as exerciseId,
             s.weight, s.reps, s.unit
      from workouts w
      join workout_exercises we on we.workout_id = w.id
      join sets s on s.workout_exercise_id = we.id
      where w.ended_at is not null
      order by w.started_at, we.position, s.id`);

    const workoutIds = new Map<number, number>();
    const exerciseIds = new Map<number, number>();
    const positions = new Map<number, number>();
    for (const row of rows) {
      let workoutId = workoutIds.get(row.workoutId);
      if (workoutId === undefined) {
        [{ id: workoutId }] = await db
          .insert(workouts)
          .values({ name: 'Workout', startedAt: new Date(row.startedAt), endedAt: new Date(row.endedAt) })
          .returning({ id: workouts.id });
        workoutIds.set(row.workoutId, workoutId);
      }
      let exerciseId = exerciseIds.get(row.workoutExerciseId);
      if (exerciseId === undefined) {
        [{ id: exerciseId }] = await db
          .insert(workoutExercises)
          .values({ workoutId, exerciseId: row.exerciseId, position: exerciseIds.size })
          .returning({ id: workoutExercises.id });
        exerciseIds.set(row.workoutExerciseId, exerciseId);
      }
      const position = positions.get(exerciseId) ?? 0;
      positions.set(exerciseId, position + 1);
      await db.insert(sets).values({
        workoutExerciseId: exerciseId,
        position,
        weight: row.unit === 'lb' ? row.weight / 2.20462262 : row.weight,
        reps: row.reps,
        done: true,
      });
    }
  } finally {
    legacy.closeSync();
  }
}