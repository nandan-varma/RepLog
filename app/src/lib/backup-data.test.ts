import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupWorkouts, importedWorkoutKey, parseBackup, parseCsvSets, planRoutines, readCsv } from './backup-data.ts';

const backup = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ app: 'replog', version: 3, customExercises: [], routines: [], workouts: [], ...over });

const routine = (name: string, sets = 3) => ({
  name,
  notes: '',
  folder: null,
  exercises: [{ exerciseId: 'bench', sets, reps: 5, seconds: null, restSeconds: null, superset: null }],
});

test('an invalid settings block fails the whole backup before anything is written', () => {
  assert.throws(() => parseBackup(backup({ settings: { restSeconds: 99999 } })), /not a valid RepLog backup/);
  assert.throws(() => parseBackup(backup({ settings: { unit: 'stone' } })), /settings\.unit/);
});

test('bad JSON, wrong app and zero-set routines are rejected', () => {
  assert.throws(() => parseBackup('{'), /not valid JSON/);
  assert.throws(() => parseBackup(JSON.stringify({ app: 'other' })), /not a valid RepLog backup/);
  assert.throws(() => parseBackup(backup({ routines: [routine('A', 0)] })), /sets/);
});

test('a workout that ends before it starts is rejected', () => {
  const w = { name: 'x', notes: '', startedAt: '2026-01-02T10:00:00Z', endedAt: '2026-01-02T09:00:00Z', exercises: [] };
  assert.throws(() => parseBackup(backup({ workouts: [w] })), /ends before it starts/);
});

test('custom exercises default to reps', () => {
  const parsed = parseBackup(backup({ customExercises: [{ id: 'custom:a', name: 'A', muscle: null, equipment: null }] }));
  assert.equal(parsed.customExercises[0].measure, 'reps');
});

test('workouts dedupe on start, name and set count, not start alone', () => {
  const base = { name: 'Push', notes: '', startedAt: new Date(1000), endedAt: new Date(2000) };
  const ex = (n: number) => [{ exerciseId: 'b', notes: '', superset: null, restSeconds: null, sets: Array.from({ length: n }, () => ({ kind: 'normal' as const, weight: 1, reps: 1, seconds: null, rpe: null, done: true })) }];
  assert.equal(importedWorkoutKey({ ...base, exercises: ex(3) }), importedWorkoutKey({ ...base, exercises: ex(3) }));
  assert.notEqual(importedWorkoutKey({ ...base, exercises: ex(3) }), importedWorkoutKey({ ...base, exercises: ex(4) }));
  assert.notEqual(importedWorkoutKey({ ...base, exercises: ex(3) }), importedWorkoutKey({ ...base, name: 'Pull', exercises: ex(3) }));
});

test('routines: same content is skipped, same name with different content is renamed', () => {
  const first = planRoutines([routine('Push')], [routine('Push'), routine('Push', 5), routine('Legs')]);
  assert.deepEqual(first.toCreate.map((r) => r.name), ['Push (imported)', 'Legs']);
  assert.equal(first.skipped, 1);
  // Re-importing the same file is idempotent.
  const again = planRoutines([routine('Push'), routine('Push (imported)', 5)], [routine('Push'), routine('Push', 5)]);
  assert.equal(again.toCreate.length, 0);
  assert.equal(again.skipped, 2);
  // A third variant gets the next suffix.
  const third = planRoutines([routine('Push'), routine('Push (imported)', 5)], [routine('Push', 6)]);
  assert.equal(third.toCreate[0].name, 'Push (imported 2)');
});

const STRONG = [
  'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE',
  '2026-01-05 18:00:00,Push,1h 5m,Bench Press,1,100,5,0,0,felt heavy,good day,8',
  '2026-01-05 18:00:00,Push,1h 5m,Bench Press,W,60,8,0,0,,good day,',
].join('\n');

test('Strong weights use the unit the caller supplies', () => {
  const { source, rows } = readCsv(STRONG);
  assert.equal(source, 'strong');
  const kg = parseCsvSets(source, rows, 'kg');
  const lb = parseCsvSets(source, rows, 'lb');
  assert.equal(kg[0].weightKg, 100);
  assert.ok(Math.abs(lb[0].weightKg! - 45.359) < 0.01);
  assert.equal(kg[1].kind, 'warmup');
});

test('notes are preserved when the CSV has them', () => {
  const { source, rows } = readCsv(STRONG);
  const { workouts, hasNotes } = groupWorkouts(parseCsvSets(source, rows, 'kg'), () => 'bench');
  assert.equal(hasNotes, true);
  assert.equal(workouts.length, 1);
  assert.equal(workouts[0].notes, 'good day');
  assert.equal(workouts[0].exercises[0].notes, 'felt heavy');
  assert.equal(workouts[0].exercises[0].sets.length, 2);
});

test('files without notes report none', () => {
  const csv = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps\n2026-01-05 18:00:00,Push,45m,Squat,1,100,5';
  const { source, rows } = readCsv(csv);
  assert.equal(groupWorkouts(parseCsvSets(source, rows, 'kg'), () => 's').hasNotes, false);
});

test('missing columns and non-exports are rejected before writes', () => {
  assert.throws(() => readCsv('Date,Exercise Name,Weight\n2026-01-05,Squat,100'), /missing columns: Set Order, Reps/);
  assert.throws(() => readCsv('a,b\n1,2'), /Strong or Hevy/);
  assert.throws(() => readCsv('Date,Exercise Name,Set Order,Weight,Reps\n'), /no rows/);
  assert.throws(() => parseCsvSets('strong', readCsv(STRONG.replace('2026-01-05 18:00:00', 'garbage')).rows, 'kg'), /Unrecognised date/);
});

test('Hevy names its unit in the column', () => {
  const csv = 'title,start_time,end_time,description,exercise_title,exercise_notes,set_type,weight_lbs,reps\nPull,"5 Jan 2026, 18:00","5 Jan 2026, 19:00",d,Row,n,normal,100,5';
  const { source, rows } = readCsv(csv);
  assert.equal(source, 'hevy');
  const [set] = parseCsvSets(source, rows, 'kg');
  assert.ok(Math.abs(set.weightKg! - 45.359) < 0.01);
  assert.equal(set.exerciseNotes, 'n');
});
