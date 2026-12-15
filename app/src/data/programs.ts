/** Well-known free training programs, as their authors publish them. Plain data, no imports, so tests can load it under node. */

export interface EntryOptions {
  /** Rest between sets, in seconds. */
  rest?: number;
  /** Entries in one day sharing this id are done back to back. */
  superset?: number;
  /** The last set is taken to (near) failure, written "5+" in the program. */
  amrap?: boolean;
}

/** n is reps, or seconds for timed exercises such as Plank. */
export type ProgramEntry = [exerciseId: string, sets: number, n: number, options?: EntryOptions];

export interface Program {
  id: string;
  name: string;
  summary: string;
  /** Human text, e.g. "3 days a week, alternate A and B". */
  schedule: string;
  daysPerWeek: number;
  progression: string;
  source: string;
  goal: 'strength' | 'muscle' | 'fitness';
  level: 'new' | 'some' | 'experienced';
  equipment: 'gym' | 'dumbbells' | 'none';
  days: { name: string; /** Stored as the routine's notes. */ notes?: string; exercises: ProgramEntry[] }[];
}

const SQUAT = 'Barbell_Squat';
const BENCH = 'Barbell_Bench_Press_-_Medium_Grip';
const ROW = 'Bent_Over_Barbell_Row';
const PRESS = 'Standing_Military_Press';
const DEADLIFT = 'Barbell_Deadlift';
const PULLDOWN = 'Wide-Grip_Lat_Pulldown';
const DB_ROW = 'One-Arm_Dumbbell_Row';
const CABLE_ROW = 'Seated_Cable_Rows';
const INCLINE_DB = 'Incline_Dumbbell_Press';
const PUSHDOWN = 'Triceps_Pushdown';
const LATERAL = 'Side_Lateral_Raise';
const OH_EXT = 'Cable_Rope_Overhead_Triceps_Extension';
const RDL = 'Romanian_Deadlift';
const LEG_PRESS = 'Leg_Press';
const LEG_CURL = 'Lying_Leg_Curls';
const CALF = 'Standing_Calf_Raises';
const PLANK = 'Plank';

// Reddit PPL: the same accessories follow both Pull days and both Push days.
const pullAccessories = (): ProgramEntry[] => [
  [PULLDOWN, 3, 10, { rest: 90 }],
  [CABLE_ROW, 3, 10, { rest: 90 }],
  ['Face_Pull', 5, 15, { rest: 60 }],
  ['Hammer_Curls', 4, 10, { rest: 60 }],
  ['Dumbbell_Bicep_Curl', 4, 10, { rest: 60 }],
];
const pushAccessories = (): ProgramEntry[] => [
  [INCLINE_DB, 3, 10, { rest: 90 }],
  [PUSHDOWN, 3, 10, { rest: 90, superset: 1 }],
  [LATERAL, 3, 15, { rest: 90, superset: 1 }],
  [OH_EXT, 3, 10, { rest: 90, superset: 2 }],
  [LATERAL, 3, 15, { rest: 90, superset: 2 }],
];

export const PROGRAMS: Program[] = [
  {
    id: 'stronglifts',
    name: 'StrongLifts 5×5',
    summary: 'Five barbell lifts in two alternating workouts. Five sets of five, and you add weight every session.',
    schedule: '3 days a week, alternate A and B',
    daysPerWeek: 3,
    progression: 'Add weight only when you finish all 5×5: 5 lb (2.5 kg) on squat and deadlift, 2.5–5 lb on bench, press and row.',
    source: 'https://stronglifts.com/stronglifts-5x5/workout-program/',
    goal: 'strength',
    level: 'new',
    equipment: 'gym',
    days: [
      { name: 'Workout A', notes: 'Rest 3 minutes between sets, 5 after hard ones.', exercises: [[SQUAT, 5, 5, { rest: 180 }], [BENCH, 5, 5, { rest: 180 }], [ROW, 5, 5, { rest: 180 }]] },
      { name: 'Workout B', notes: 'Rest 3 minutes between sets, 5 after hard ones.', exercises: [[SQUAT, 5, 5, { rest: 180 }], [PRESS, 5, 5, { rest: 180 }], [DEADLIFT, 1, 5, { rest: 180 }]] },
    ],
  },
  {
    id: 'basic-beginner',
    name: 'r/Fitness Basic Beginner',
    summary: 'The r/Fitness starter routine: three lifts per day, three sets of five, the last set to near failure.',
    schedule: '3 days a week, alternate A and B',
    daysPerWeek: 3,
    progression:
      'Add 2.5 lb to upper-body lifts and 5 lb to squat and deadlift each session. Over 10 reps on the last set: double the jump. Under 15 total reps: deload 10%.',
    source: 'https://thefitness.wiki/routines/r-fitness-basic-beginner-routine/',
    goal: 'strength',
    level: 'new',
    equipment: 'gym',
    days: [
      { name: 'Workout A', notes: 'Last set of each lift: as many reps as possible (AMRAP), stopping 1–2 reps short of failure.', exercises: [[ROW, 3, 5, { rest: 150, amrap: true }], [BENCH, 3, 5, { rest: 150, amrap: true }], [SQUAT, 3, 5, { rest: 150, amrap: true }]] },
      { name: 'Workout B', notes: 'Last set of each lift: as many reps as possible (AMRAP), stopping 1–2 reps short of failure.', exercises: [['Chin-Up', 3, 5, { rest: 150, amrap: true }], [PRESS, 3, 5, { rest: 150, amrap: true }], [DEADLIFT, 3, 5, { rest: 150, amrap: true }]] },
    ],
  },
  {
    id: 'gzclp',
    name: 'GZCLP',
    summary: 'Four days built on tiers: a heavy main lift, a lighter second lift and a high-rep accessory. Failure moves you to a new rep scheme.',
    schedule: '4 days a week, rotate Day 1 to 4',
    daysPerWeek: 4,
    progression:
      'T1 and T2: add 5 lb upper, 10 lb lower every workout. T3: add weight once the last set hits 25 reps. On failure, move to the next scheme: T1 6×2+ then 10×1+, T2 3×8 then 3×6.',
    source: 'https://thefitness.wiki/routines/gzclp/',
    goal: 'strength',
    level: 'some',
    equipment: 'gym',
    days: [
      { name: 'Day 1', notes: 'T1: last set AMRAP, rest 3–5 minutes. T2: rest 2–3 minutes. T3: last set AMRAP, rest 60–90 seconds.', exercises: [[SQUAT, 5, 3, { rest: 240, amrap: true }], [BENCH, 3, 10, { rest: 150 }], [PULLDOWN, 3, 15, { rest: 75, amrap: true }]] },
      { name: 'Day 2', notes: 'T1: last set AMRAP, rest 3–5 minutes. T2: rest 2–3 minutes. T3: last set AMRAP, rest 60–90 seconds.', exercises: [[PRESS, 5, 3, { rest: 240, amrap: true }], [DEADLIFT, 3, 10, { rest: 150 }], [DB_ROW, 3, 15, { rest: 75, amrap: true }]] },
      { name: 'Day 3', notes: 'T1: last set AMRAP, rest 3–5 minutes. T2: rest 2–3 minutes. T3: last set AMRAP, rest 60–90 seconds.', exercises: [[BENCH, 5, 3, { rest: 240, amrap: true }], [SQUAT, 3, 10, { rest: 150 }], [PULLDOWN, 3, 15, { rest: 75, amrap: true }]] },
      { name: 'Day 4', notes: 'T1: last set AMRAP, rest 3–5 minutes. T2: rest 2–3 minutes. T3: last set AMRAP, rest 60–90 seconds.', exercises: [[DEADLIFT, 5, 3, { rest: 240, amrap: true }], [PRESS, 3, 10, { rest: 150 }], [DB_ROW, 3, 15, { rest: 75, amrap: true }]] },
    ],
  },
  {
    id: 'reddit-ppl',
    name: 'Reddit PPL',
    summary: 'Six days of push, pull and legs, run twice a week. A linear progression on the main lifts with accessories for size.',
    schedule: '6 days a week: Pull, Push, Legs, Pull, Push, Legs',
    daysPerWeek: 6,
    progression:
      'Add 5 lb (2.5 kg) per session to upper-body lifts and squat, 10 lb (5 kg) to deadlift. Accessories: add weight when you reach 3×12. Fail three sessions in a row: deload 10%.',
    source: 'https://thefitness.wiki/reddit-archive/a-linear-progression-based-ppl-program-for-beginners/',
    goal: 'muscle',
    level: 'some',
    equipment: 'gym',
    days: [
      { name: 'Pull A', notes: 'Deadlift: one set, last rep count as many as possible (AMRAP). Rest 3–5 minutes after the first lift, 1–3 minutes after.', exercises: [[DEADLIFT, 1, 5, { rest: 240, amrap: true }], ...pullAccessories()] },
      { name: 'Push A', notes: 'Bench: the last set is AMRAP (5+). Rest 3–5 minutes after the first lift, 1–3 minutes after. Supersets: alternate the pair with no rest between.', exercises: [[BENCH, 5, 5, { rest: 240, amrap: true }], [PRESS, 3, 10, { rest: 120 }], ...pushAccessories()] },
      { name: 'Legs', notes: 'Squat: the last set is AMRAP (5+). Rest 3–5 minutes after the first lift, 1–3 minutes after.', exercises: [[SQUAT, 3, 5, { rest: 240, amrap: true }], [RDL, 3, 10, { rest: 120 }], [LEG_PRESS, 3, 10, { rest: 120 }], [LEG_CURL, 3, 10, { rest: 90 }], [CALF, 5, 10, { rest: 60 }]] },
      { name: 'Pull B', notes: 'Row: the last set is AMRAP (5+). Rest 3–5 minutes after the first lift, 1–3 minutes after.', exercises: [[ROW, 5, 5, { rest: 240, amrap: true }], ...pullAccessories()] },
      { name: 'Push B', notes: 'Overhead press: the last set is AMRAP (5+). Rest 3–5 minutes after the first lift, 1–3 minutes after. Supersets: alternate the pair with no rest between.', exercises: [[PRESS, 5, 5, { rest: 240, amrap: true }], [BENCH, 3, 10, { rest: 120 }], ...pushAccessories()] },
    ],
  },
  {
    id: 'phul',
    name: 'PHUL',
    summary: 'Power Hypertrophy Upper Lower: two heavy days to build strength, two higher-rep days to build size.',
    schedule: '4 days a week: Monday, Tuesday, Thursday, Friday',
    daysPerWeek: 4,
    progression: 'Choose a weight that challenges you at the top of the rep range. When you reach it on every set, add weight next time.',
    source: 'https://www.muscleandstrength.com/workouts/phul-workout',
    goal: 'muscle',
    level: 'some',
    equipment: 'gym',
    days: [
      { name: 'Upper Power', notes: 'Monday. Rest 2–3 minutes between sets.', exercises: [[BENCH, 4, 5, { rest: 150 }], [INCLINE_DB, 4, 8, { rest: 150 }], [ROW, 4, 5, { rest: 150 }], [PULLDOWN, 4, 8, { rest: 150 }], [PRESS, 3, 6, { rest: 150 }], ['Barbell_Curl', 3, 8, { rest: 150 }], ['EZ-Bar_Skullcrusher', 3, 8, { rest: 150 }]] },
      { name: 'Lower Power', notes: 'Tuesday. Rest 2–3 minutes between sets.', exercises: [[SQUAT, 4, 5, { rest: 150 }], [DEADLIFT, 4, 5, { rest: 150 }], [LEG_PRESS, 4, 12, { rest: 150 }], [LEG_CURL, 4, 8, { rest: 150 }], [CALF, 4, 8, { rest: 150 }]] },
      { name: 'Upper Hypertrophy', notes: 'Thursday. Rest 2–3 minutes between sets.', exercises: [['Barbell_Incline_Bench_Press_-_Medium_Grip', 4, 10, { rest: 150 }], ['Dumbbell_Flyes', 4, 10, { rest: 150 }], [CABLE_ROW, 4, 10, { rest: 150 }], [DB_ROW, 4, 10, { rest: 150 }], [LATERAL, 4, 10, { rest: 150 }], ['Incline_Dumbbell_Curl', 4, 10, { rest: 150 }], [PUSHDOWN, 4, 10, { rest: 150 }]] },
      { name: 'Lower Hypertrophy', notes: 'Friday. Rest 2–3 minutes between sets.', exercises: [['Front_Squat_Clean_Grip', 4, 10, { rest: 150 }], ['Barbell_Lunge', 4, 10, { rest: 150 }], ['Leg_Extensions', 4, 12, { rest: 150 }], [LEG_CURL, 4, 12, { rest: 150 }], ['Seated_Calf_Raise', 4, 10, { rest: 150 }], ['Calf_Press', 4, 10, { rest: 150 }]] },
    ],
  },
  {
    id: 'dumbbell-stopgap',
    name: 'Dumbbell Stopgap',
    summary: 'A full-body routine for when all you have is a pair of dumbbells and a bench or the floor.',
    schedule: '3 days a week, alternate A and B',
    daysPerWeek: 3,
    progression: 'When you reach 3×10, move up one dumbbell step. Stuck for 3 workouts: drop two steps. Plank: build to 45 seconds.',
    source: 'https://thefitness.wiki/reddit-archive/dumbbell-stopgap/',
    goal: 'fitness',
    level: 'new',
    equipment: 'dumbbells',
    days: [
      { name: 'Workout A', notes: 'Do as many reps as possible, up to 10. Rest 1 minute between sets.', exercises: [['Split_Squat_with_Dumbbells', 3, 10, { rest: 60 }], ['Dumbbell_Floor_Press', 3, 10, { rest: 60 }], ['Stiff-Legged_Dumbbell_Deadlift', 3, 10, { rest: 60 }], [PLANK, 3, 45, { rest: 60 }]] },
      { name: 'Workout B', notes: 'Do as many reps as possible, up to 10. Rest 1 minute between sets.', exercises: [['Split_Squat_with_Dumbbells', 3, 10, { rest: 60 }], ['Seated_Dumbbell_Press', 3, 10, { rest: 60 }], ['Bent_Over_Two-Dumbbell_Row', 3, 10, { rest: 60 }], [PLANK, 3, 45, { rest: 60 }]] },
    ],
  },
  {
    id: 'bodyweight-routine',
    name: 'Bodyweight Routine',
    summary: 'The r/bodyweightfitness routine: pairs of push, pull, legs and core, done as supersets. Needs a pull-up bar and parallel bars or rings.',
    schedule: '3 days a week, full body',
    daysPerWeek: 3,
    progression:
      'Add one rep per set each session, from 3×5 up to 3×8. Then move to a harder variation of the exercise (for example, bodyweight squat to Bulgarian split squat, push-up to archer push-up) and start at 3×5 again.',
    source: 'https://www.reddit.com/r/bodyweightfitness/wiki/kb/recommended_routine',
    goal: 'fitness',
    level: 'new',
    equipment: 'none',
    days: [
      {
        name: 'Full Body',
        notes: 'Alternate each pair with 90 seconds of rest. Core: three exercises in a circuit, 60 seconds between. Single-leg deadlift: start with no weight. Plank: hold 30 seconds, or use an ab wheel for 8–12 reps.',
        exercises: [
          ['Pullups', 3, 5, { rest: 90, superset: 1 }],
          ['Bodyweight_Squat', 3, 5, { rest: 90, superset: 1 }],
          ['Dips_-_Triceps_Version', 3, 5, { rest: 90, superset: 2 }],
          ['Kettlebell_One-Legged_Deadlift', 3, 5, { rest: 90, superset: 2 }],
          ['Inverted_Row', 3, 5, { rest: 90, superset: 3 }],
          ['Pushups', 3, 5, { rest: 90, superset: 3 }],
          [PLANK, 3, 30, { rest: 60, superset: 4 }],
          ['Pallof_Press', 3, 8, { rest: 60, superset: 4 }],
          ['Hyperextensions_With_No_Hyperextension_Bench', 3, 8, { rest: 60, superset: 4 }],
        ],
      },
    ],
  },
];
