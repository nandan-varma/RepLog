import type { UIMessage } from 'ai';

import { PROGRAMS } from '@/data/programs';
import { saveChat } from '@/lib/chats';
import { DEMO_WEIGHTS_KEY } from '@/lib/health';
import { updateSettings } from '@/lib/settings';
import { fromDisplay } from '@/lib/units';

import { db } from './index';
import { installProgram } from './actions';
import { kv, type SetKind, sets, workoutExercises, workouts } from './schema';

/** Small deterministic PRNG (mulberry32), so every run produces the same screenshots. */
function prng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WEEKS = 14;
/** Monday, Tuesday, Thursday, Friday (PHUL's schedule) as days since Monday; routine is the index into the program's days. */
const SLOTS = [
  { day: 0, routine: 0 },
  { day: 1, routine: 1 },
  { day: 3, routine: 2 },
  { day: 4, routine: 3 },
];

/** Pounds at the first and last session (per hand for dumbbells), and the plate jump. Weights ramp linearly and round to the jump, which gives natural stalls. */
const LIFTS: Record<string, [start: number, end: number, jump: number]> = {
  'Barbell_Bench_Press_-_Medium_Grip': [155, 185, 5],
  Incline_Dumbbell_Press: [55, 70, 5],
  Bent_Over_Barbell_Row: [135, 165, 5],
  'Wide-Grip_Lat_Pulldown': [110, 135, 5],
  Standing_Military_Press: [95, 115, 5],
  Barbell_Curl: [60, 80, 5],
  'EZ-Bar_Skullcrusher': [55, 75, 5],
  Barbell_Squat: [205, 255, 5],
  Barbell_Deadlift: [255, 315, 5],
  Leg_Press: [270, 360, 10],
  Lying_Leg_Curls: [80, 100, 5],
  Standing_Calf_Raises: [150, 200, 10],
  'Barbell_Incline_Bench_Press_-_Medium_Grip': [125, 150, 5],
  Dumbbell_Flyes: [30, 40, 5],
  Seated_Cable_Rows: [110, 140, 5],
  'One-Arm_Dumbbell_Row': [65, 85, 5],
  Side_Lateral_Raise: [15, 25, 5],
  Incline_Dumbbell_Curl: [25, 35, 5],
  Triceps_Pushdown: [50, 70, 5],
  Front_Squat_Clean_Grip: [135, 175, 5],
  Barbell_Lunge: [95, 125, 5],
  Leg_Extensions: [90, 120, 10],
  Seated_Calf_Raise: [90, 120, 10],
  Calf_Press: [200, 260, 10],
};
const COMPOUNDS = new Set(['Barbell_Bench_Press_-_Medium_Grip', 'Barbell_Squat', 'Barbell_Deadlift']);
const NOTES: Record<string, string[]> = {
  'Barbell_Bench_Press_-_Medium_Grip': ['Paused the last rep, felt strong', 'Grip a little narrower today'],
  Barbell_Squat: ['Belt on for the top sets', 'Depth felt good'],
  Barbell_Deadlift: ['Mixed grip, belt on'],
  Bent_Over_Barbell_Row: ['Straps for the last set'],
};

const text = (id: string, role: UIMessage['role'], t: string): UIMessage => ({ id, role, parts: [{ type: 'text', text: t }] });

/** Replaces nothing: call eraseAllData() first. Fills the app with realistic data for store screenshots. */
export async function seedDemoData() {
  const rand = prng(7);
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
  const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

  await updateSettings({ name: 'Alex', unit: 'lb', onboarded: true, weeklyGoal: 4, health: true, demo: true });

  const program = PROGRAMS.find((p) => p.id === 'phul');
  if (!program) throw new Error("Program 'phul' not found; update db/seed.ts");
  await installProgram(program.id);
  const routines = (await db.query.routines.findMany({ where: (r, { eq }) => eq(r.folder, program.name), with: { exercises: true }, orderBy: (r, { asc }) => asc(r.position) })).map(
    (r) => ({ ...r, exercises: r.exercises.sort((a, b) => a.position - b.position) }),
  );
  if (routines.length !== program.days.length) throw new Error('Installed routines do not match the program');

  // Past session starts, oldest first; this week only includes sessions that already happened.
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const sessions: { start: Date; routine: number }[] = [];
  for (let w = WEEKS - 1; w >= 0; w--) {
    for (const slot of SLOTS) {
      if (w > 0 && w < WEEKS - 1 && rand() < 0.11) continue; // the odd missed day
      const evening = rand() < 0.45;
      const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - w * 7 + slot.day);
      start.setHours(evening ? between(17, 18) : between(6, 8), pick([0, 15, 30, 45]));
      if (start.getTime() < now.getTime() - 3 * 3_600_000) sessions.push({ start, routine: slot.routine });
    }
  }

  const seen = new Map<string, number>();
  const counts = new Map<string, number>();
  for (const s of sessions) for (const e of routines[s.routine].exercises) counts.set(e.exerciseId, (counts.get(e.exerciseId) ?? 0) + 1);

  for (const session of sessions) {
    const routine = routines[session.routine];
    const minutes = between(50, 75);
    const endedAt = new Date(session.start.getTime() + minutes * 60_000);
    const [workout] = await db
      .insert(workouts)
      .values({ name: routine.name, startedAt: session.start, endedAt, routineId: routine.id })
      .returning({ id: workouts.id });
    const exercises = await db
      .insert(workoutExercises)
      .values(
        routine.exercises.map((e, position) => {
          const n = seen.get(e.exerciseId) ?? 0;
          const notes = NOTES[e.exerciseId]?.length && n % 9 === 4 ? pick(NOTES[e.exerciseId]) : '';
          return { workoutId: workout.id, exerciseId: e.exerciseId, position, notes, restSeconds: e.restSeconds };
        }),
      )
      .returning({ id: workoutExercises.id });

    const rows: (typeof sets.$inferInsert)[] = [];
    routine.exercises.forEach((e, i) => {
      const lift = LIFTS[e.exerciseId];
      if (!lift) throw new Error(`No demo weights for ${e.exerciseId}`);
      const n = seen.get(e.exerciseId) ?? 0;
      seen.set(e.exerciseId, n + 1);
      const [from, to, jump] = lift;
      const progress = n / Math.max(1, (counts.get(e.exerciseId) ?? 1) - 1);
      const working = Math.round((from + (to - from) * progress) / jump) * jump;
      const target = e.reps ?? 10;
      const plan: { kind: SetKind; lb: number; reps: number; rpe: number | null }[] = [];
      if (i === 0) {
        plan.push({ kind: 'warmup', lb: Math.round((working * 0.5) / 5) * 5, reps: 8, rpe: null });
        plan.push({ kind: 'warmup', lb: Math.round((working * 0.7) / 5) * 5, reps: 5, rpe: null });
      }
      for (let k = 0; k < e.sets; k++) {
        const lastSet = k === e.sets - 1;
        const reps = lastSet && rand() < 0.4 ? target - between(1, 2) : rand() < 0.1 ? target + 1 : target;
        const rpe = COMPOUNDS.has(e.exerciseId) && k >= e.sets - 2 && rand() < 0.7 ? pick([8, 8.5, 9, 9.5]) : null;
        plan.push({ kind: 'normal', lb: working, reps, rpe });
      }
      const exerciseRow = exercises[i];
      for (const p of plan) {
        const position = rows.filter((r) => r.workoutExerciseId === exerciseRow.id).length;
        rows.push({
          workoutExerciseId: exerciseRow.id,
          position,
          kind: p.kind,
          weight: fromDisplay(p.lb, 'lb'),
          reps: p.reps,
          rpe: p.rpe,
          targetReps: p.kind === 'warmup' ? null : target,
          done: true,
        });
      }
    });
    // Spread completion times across the session.
    const span = (minutes - 6) * 60_000;
    await db.insert(sets).values(
      rows.map((r, k) => ({ ...r, completedAt: new Date(session.start.getTime() + 4 * 60_000 + (span * (k + 1)) / rows.length) })),
    );
  }

  // Body weight: about five weigh-ins a week for 90 days, drifting 184 → 178 lb.
  const weights: [number, number][] = [];
  for (let d = 89; d >= 0; d--) {
    if (d > 0 && rand() < 2 / 7) continue;
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d, 7, between(0, 40));
    const lb = 184 - 6 * ((89 - d) / 89) + (rand() - 0.5) * 1.6;
    weights.push([at.getTime(), Math.round(fromDisplay(lb, 'lb') * 10) / 10]);
  }
  const value = JSON.stringify(weights);
  await db.insert(kv).values({ key: DEMO_WEIGHTS_KEY, value }).onConflictDoUpdate({ target: kv.key, set: { value } });

  // Chats: saveChat stamps updatedAt itself, so save the older one first.
  // The recap must agree with the Today ring, so count this week's seeded sessions.
  const done = sessions.filter((s) => s.start >= monday).length;
  const left = 4 - done;
  await saveChat('demo-week', [
    text('w1', 'user', 'How was my week?'),
    text(
      'w2',
      'assistant',
      `${done ? `Strong start: ${done} of your 4 planned sessions are done.` : 'Fresh week: none of your 4 sessions logged yet.'} Bench hit 185 lb for 6 reps, a new best, and your squat is up 5 lb from last week. ${left ? `${left} more ${left === 1 ? 'session closes' : 'sessions close'} the ring.` : 'Weekly goal done, nice work.'}`,
    ),
    text('w3', 'user', 'What should I focus on in the next one?'),
    text('w4', 'assistant', 'Lower day is next. Keep the squat at the same weight and aim for all 4 sets of 6 before adding load.'),
    text('w5', 'user', 'My bench has stalled, any tips?'),
    text(
      'w6',
      'assistant',
      'Three things to try for the next 3 weeks:\n\n- **Pause** the first rep of each set for a full second on your chest\n- Add **Incline Bench Press (Dumbbell)**, 3 sets of 8–10, on upper days\n- Hold the weight and add a rep each week before adding 5 lb',
    ),
  ]);
  await saveChat('demo-deload', [
    text('d1', 'user', 'Plan my deload week'),
    text(
      'd2',
      'assistant',
      "Here's a simple deload:\n\n- Keep your 4 days, same exercises\n- Drop weights to about 60% of your working sets\n- Cut each exercise to 2 sets, stopping 3+ reps short of failure\n\nYou'll come back fresher and ready to push past your current bests.",
    ),
  ]);
}
