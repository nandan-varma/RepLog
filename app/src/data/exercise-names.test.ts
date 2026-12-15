import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { CANONICAL, cleanName, equipmentLabel, muscleLabel, nameExercises, type RawExercise } from './exercise-names.ts';

const raw: RawExercise[] = JSON.parse(readFileSync(new URL('./exercises.json', import.meta.url), 'utf8'));
const names = nameExercises(raw);
const name = (id: string) => names.get(id)?.name;

test('display names are unique and free of " - "', () => {
  const seen = new Map<string, string>();
  for (const e of raw) {
    const n = name(e.id)!;
    assert.ok(!n.includes(' - '), `${e.id}: ${n}`);
    assert.equal(seen.get(n.toLowerCase()), undefined, `${n} used by ${seen.get(n.toLowerCase())} and ${e.id}`);
    seen.set(n.toLowerCase(), e.id);
  }
});

test('key ids get their canonical names', () => {
  const expected: Record<string, string> = {
    Barbell_Squat: 'Squat (Barbell)',
    'Barbell_Bench_Press_-_Medium_Grip': 'Bench Press (Barbell)',
    Bent_Over_Barbell_Row: 'Bent Over Row (Barbell)',
    Standing_Military_Press: 'Overhead Press (Barbell)',
    Barbell_Deadlift: 'Deadlift (Barbell)',
    Power_Clean: 'Power Clean',
    Seated_Cable_Rows: 'Seated Cable Row',
    Dumbbell_Lunges: 'Lunge (Dumbbell)',
    Plank: 'Plank',
    Romanian_Deadlift: 'Romanian Deadlift',
    Dumbbell_Shoulder_Press: 'Seated Shoulder Press (Dumbbell)',
    'Wide-Grip_Lat_Pulldown': 'Lat Pulldown',
    Leg_Press: 'Leg Press',
    Hanging_Leg_Raise: 'Hanging Leg Raise',
    Barbell_Curl: 'Barbell Curl',
    Triceps_Pushdown: 'Triceps Pushdown (Cable)',
    Lying_Leg_Curls: 'Lying Leg Curl',
    Standing_Calf_Raises: 'Standing Calf Raise',
    Incline_Dumbbell_Press: 'Incline Bench Press (Dumbbell)',
    Side_Lateral_Raise: 'Lateral Raise (Dumbbell)',
    Pullups: 'Pull-up',
    Face_Pull: 'Face Pull',
    Hammer_Curls: 'Hammer Curl',
    Goblet_Squat: 'Goblet Squat',
    Dumbbell_Bench_Press: 'Bench Press (Dumbbell)',
    'One-Arm_Dumbbell_Row': 'One-Arm Dumbbell Row',
    Dumbbell_Bicep_Curl: 'Dumbbell Curl',
    'Stiff-Legged_Dumbbell_Deadlift': 'Stiff-Leg Deadlift (Dumbbell)',
    Pushups: 'Push-up',
    Bodyweight_Squat: 'Squat (Bodyweight)',
    Bodyweight_Walking_Lunge: 'Walking Lunge (Bodyweight)',
    'Dips_-_Triceps_Version': 'Dip',
  };
  for (const [id, n] of Object.entries(expected)) assert.equal(name(id), n, id);
});

test('every hand-written entry points at a real dataset id', () => {
  // Naming a missing id would silently do nothing; the canonical list must stay in sync with the dataset.
  const ids = new Set(raw.map((e) => e.id));
  const missing = CANONICAL.filter(([id]) => !ids.has(id)).map(([id]) => id);
  assert.deepEqual(missing, []);
  assert.equal(new Set(CANONICAL.map(([id]) => id)).size, CANONICAL.length, 'an id is named twice');
});

test('generic cleanup', () => {
  assert.equal(cleanName('Dips - Chest Version'), 'Dip (Chest)');
  assert.equal(cleanName('Crunch - Hands Overhead'), 'Crunch (Hands Overhead)');
  assert.equal(cleanName('Weighted Pull Ups'), 'Weighted Pull-up');
  assert.equal(cleanName('Tricep Side Stretch'), 'Triceps Side Stretch');
  assert.equal(cleanName('One Arm Lat Pulldown'), 'One-Arm Lat Pulldown');
  assert.equal(cleanName('Dumbbell Tricep Extension -Pronated Grip'), 'Dumbbell Triceps Extension (Pronated Grip)');
  assert.equal(cleanName('Plank'), 'Plank');
});

test('aliases cover how people type, and keep the old dataset name', () => {
  const has = (id: string, a: string) => assert.ok(names.get(id)!.aliases.includes(a), `${id} missing ${a}`);
  has('Romanian_Deadlift', 'rdl');
  has('Standing_Military_Press', 'ohp');
  has('Standing_Military_Press', 'military press');
  has('Standing_Military_Press', 'standing military press');
  has('Barbell_Squat', 'bb squat');
  has('Barbell_Squat', 'back squat');
  has('Dumbbell_Bench_Press', 'db bench press');
  has('Triceps_Pushdown', 'tricep pushdown');
  has('EZ-Bar_Skullcrusher', 'skull crusher');
  has('Barbell_Hip_Thrust', 'hip thrusts');
  has('Pullups', 'pullup');
});

test('default order: popular lifts first, stretching last', () => {
  const order = (id: string) => names.get(id)!.order;
  assert.ok(order('Barbell_Squat') < order('Barbell_Deadlift'));
  assert.ok(order('Face_Pull') < order('Power_Clean'));
  const stretch = raw.filter((e) => e.category === 'stretching');
  const lastStrength = Math.max(...raw.filter((e) => ['strength', 'powerlifting', 'strongman', 'olympic weightlifting'].includes(e.category)).map((e) => order(e.id)));
  assert.ok(stretch.every((e) => order(e.id) > lastStrength));
});

test('labels', () => {
  assert.equal(muscleLabel('abdominals'), 'Abs');
  assert.equal(muscleLabel('middle back'), 'Upper Back');
  assert.equal(muscleLabel('lower back'), 'Lower Back');
  assert.equal(muscleLabel('quadriceps'), 'Quads');
  assert.equal(muscleLabel('chest'), 'Chest');
  assert.equal(equipmentLabel('body only'), 'Bodyweight');
  assert.equal(equipmentLabel('e-z curl bar'), 'EZ Bar');
  assert.equal(equipmentLabel('foam roll'), 'Foam Roller');
  assert.equal(equipmentLabel('other'), null);
  assert.equal(equipmentLabel(null), null);
  assert.equal(equipmentLabel('cable'), 'Cable');
});