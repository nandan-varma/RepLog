import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

interface Shape { w: number; h: number; d: string; eo?: number; s?: number }
const read = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const exercises: { id: string; art?: { frames: string[] } | null; images?: unknown }[] = read('./exercises.json');
const art: Record<string, Shape> = read('./exercise-art.json');

test('every exercise has an art field and no photo references', () => {
  for (const e of exercises) {
    assert.ok('art' in e, `${e.id}: missing art`);
    assert.equal(e.images, undefined, `${e.id}: still has images`);
  }
});

test('every art reference resolves to bundled path data', () => {
  let withArt = 0;
  for (const e of exercises) {
    if (!e.art) continue;
    withArt++;
    assert.ok(e.art.frames.length >= 1 && e.art.frames.length <= 3, `${e.id}: ${e.art.frames.length} frames`);
    for (const key of e.art.frames) assert.ok(art[key], `${e.id}: ${key} is not bundled`);
    const sizes = new Set(e.art.frames.map((k) => `${art[k].w}x${art[k].h}`));
    assert.equal(sizes.size, 1, `${e.id}: frames differ in viewBox (${[...sizes]})`);
  }
  assert.ok(withArt > 300, `only ${withArt} exercises have art`);
});

test('every bundled path has a viewBox and valid path data, and is used', () => {
  const used = new Set(exercises.flatMap((e) => e.art?.frames ?? []));
  for (const [key, s] of Object.entries(art)) {
    assert.ok(Number.isInteger(s.w) && s.w > 0 && Number.isInteger(s.h) && s.h > 0, `${key}: bad viewBox ${s.w}x${s.h}`);
    assert.equal(Math.max(s.w, s.h), 256, `${key}: long side must be 256 (ART_BOX in scripts/art/build.mjs)`);
    assert.ok(s.s === undefined || (s.s > 0 && s.s <= 2), `${key}: bad stroke ${s.s}`);
    assert.match(s.d, /^M[-\d. lz M]+$/, `${key}: unexpected path syntax`);
    assert.ok(used.has(key), `${key}: bundled but unused`);
  }
});

test('art only comes from the Workout Guide (wg) and Everkinetic (ek) sources', () => {
  assert.deepEqual(Object.keys(art).filter((k) => !/^(wg|ek)-/.test(k)), []);
  for (const e of exercises) for (const key of e.art?.frames ?? []) assert.match(key, /^(wg|ek)-/, `${e.id}: ${key}`);
});

interface Extra { id: string; name: string; art: string; primaryMuscles: string[]; secondaryMuscles: string[]; equipment: string; instructions: string[]; category: string }
const extras: Extra[] = read('../../scripts/art/extra-exercises.json');
const MUSCLES = new Set(['chest', 'shoulders', 'triceps', 'biceps', 'forearms', 'lats', 'middle back', 'lower back', 'traps', 'abdominals', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'neck']);
const EQUIPMENT = new Set(['barbell', 'dumbbell', 'cable', 'machine', 'body only', 'kettlebells', 'bands', 'e-z curl bar', 'other']);

test('every extra exercise is in the dataset with art, muscles and instructions', () => {
  assert.ok(extras.length >= 20);
  for (const x of extras) {
    const e = exercises.find((y) => y.id === x.id) as (typeof exercises)[number] & Extra | undefined;
    assert.ok(e, `${x.id}: missing from exercises.json (rerun scripts/update-exercises.mjs --art-only --art-src <dir>)`);
    assert.ok(e.art, `${x.id}: no art`);
    assert.ok(x.primaryMuscles.length >= 1, `${x.id}: no primary muscle`);
    for (const m of [...x.primaryMuscles, ...x.secondaryMuscles]) assert.ok(MUSCLES.has(m), `${x.id}: muscle ${m}`);
    assert.ok(EQUIPMENT.has(x.equipment), `${x.id}: equipment ${x.equipment}`);
    assert.ok(x.instructions.length >= 3 && x.instructions.length <= 5, `${x.id}: ${x.instructions.length} instructions`);
    assert.deepEqual(e.primaryMuscles, x.primaryMuscles);
  }
});
