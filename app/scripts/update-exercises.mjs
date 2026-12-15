// Refreshes the bundled exercise dataset from free-exercise-db and attaches line art.
//
//   node scripts/update-exercises.mjs                      fetch the dataset; keep the existing art mapping by id
//   node scripts/update-exercises.mjs --art-src <dir>      also re-match art and rebuild src/data/exercise-art.json
//   node scripts/update-exercises.mjs --art-only --art-src <dir>   re-match art without fetching
//
// <dir> holds shallow clones of bryllim/workout-guide and everkinetic/data (CC BY-SA 4.0 artwork; read as data only,
// none of their code is run). Manual matches live in art/overrides.json; catalog entries the dataset lacks live in
// art/extra-exercises.json and are appended to the dataset (so the dataset file is always reproducible from these).
// Only the dataset's JSON is Unlicense; its photos are not used (see src/data/ART-LICENSE.md for the art).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { bundleArt, loadExtras, matchExercises } from './art/build.mjs';
import { nameExercises } from '../src/data/exercise-names.ts';

const API_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json';
const OUTPUT_PATH = fileURLToPath(new URL('../src/data/exercises.json', import.meta.url));
const ART_PATH = fileURLToPath(new URL('../src/data/exercise-art.json', import.meta.url));

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const artSrc = args.includes('--art-src') ? args[args.indexOf('--art-src') + 1] : null;
if (flag('--art-src') && !artSrc) throw new Error('--art-src needs a directory');
if (flag('--art-only') && !artSrc) throw new Error('--art-only needs --art-src <dir>');

const previous = JSON.parse(readFileSync(OUTPUT_PATH, 'utf8'));
let exercises = previous;
if (!flag('--art-only')) {
  const res = await fetch(API_URL);
  if (!res.ok) throw new Error(`Failed to fetch ${API_URL}: ${res.status}`);
  exercises = await res.json();
}

// Photos are not bundled or referenced anywhere. Extras are re-added from their source file every run.
const extras = loadExtras();
const extraIds = new Set(extras.map((x) => x.entry.id));
exercises = exercises.filter((e) => !extraIds.has(e.id)).map(({ images: _images, art: _art, ...e }) => e);
for (const { entry } of extras) {
  if (exercises.some((e) => e.id === entry.id)) throw new Error(`extra-exercises.json: ${entry.id} already exists in the dataset`);
}
exercises = [...exercises, ...extras.map((x) => x.entry)];

let art;
if (artSrc) {
  const { sources, byRef, assignments } = matchExercises(exercises, nameExercises(exercises), artSrc);
  const bundle = bundleArt(assignments, byRef);
  writeFileSync(ART_PATH, JSON.stringify(bundle));
  art = new Map([...assignments].map(([id, a]) => [id, a ? { frames: a.frames } : null]));
  console.log(`Matched ${[...assignments.values()].filter(Boolean).length}/${exercises.length} exercises from ${sources.length} art entries; wrote ${Object.keys(bundle).length} frames to ${ART_PATH}`);
} else {
  const prior = new Map(previous.map((e) => [e.id, e.art ?? null]));
  const unillustrated = extras.filter((x) => !prior.get(x.entry.id));
  if (unillustrated.length) throw new Error(`New extra exercises need art: rerun with --art-src <dir> (${unillustrated.map((x) => x.entry.id).join(', ')})`);
  art = new Map(exercises.map((e) => [e.id, prior.get(e.id) ?? null]));
  const dropped = [...prior].filter(([id, a]) => a && !art.has(id));
  if (dropped.length) console.warn(`Warning: ${dropped.length} exercises with art are gone from the dataset`);
}

// `art` is the one canonical field: { frames: frame keys into src/data/exercise-art.json } or null.
exercises = exercises.map((e) => ({ ...e, art: art.get(e.id) ?? null }));
writeFileSync(OUTPUT_PATH, JSON.stringify(exercises));
console.log(`Wrote ${exercises.length} exercises to ${OUTPUT_PATH}`);
