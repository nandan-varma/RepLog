// Coverage report for the exercise art mapping. Run by hand:
//   node scripts/art/report.mjs --art-src <dir> --out <dir>
// Writes coverage.json (machine readable, for the next curation pass) and coverage.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { CANONICAL, nameExercises } from '../../src/data/exercise-names.ts';
import { matchExercises } from './build.mjs';
import { profile, suggest } from './match.mjs';

const arg = (n) => { const i = process.argv.indexOf(n); if (i < 0 || !process.argv[i + 1]) throw new Error(`missing ${n}`); return process.argv[i + 1]; };
const srcDir = arg('--art-src');
const outDir = arg('--out');
const root = new URL('../../', import.meta.url);
const exercises = JSON.parse(readFileSync(new URL('src/data/exercises.json', root), 'utf8'));
const names = nameExercises(exercises);
const { sources, byRef, assignments } = matchExercises(exercises, names, srcDir);
const kind = (a) => (!a ? 'none' : a.src === 'wg' ? 'frames' : 'poses');
const display = (e) => names.get(e.id).name;

// Coverage
const counts = { frames: 0, poses: 0, none: 0 };
for (const e of exercises) counts[kind(assignments.get(e.id))]++;
const tierCounts = {};
for (const a of assignments.values()) if (a) tierCounts[a.tier] = (tierCounts[a.tier] ?? 0) + 1;

const popularIds = CANONICAL.slice(0, 150).map(([id]) => id);
const popularUnmatched = popularIds.filter((id) => !assignments.get(id)).map((id) => ({ id, name: display(exercises.find((e) => e.id === id)) }));

const rows = exercises.map((e, i) => {
  const a = assignments.get(e.id);
  const n = names.get(e.id);
  return {
    id: e.id, name: n.name, popularityRank: popularIds.indexOf(e.id) + 1 || null, art: kind(a), ref: a?.ref ?? null, tier: a?.tier ?? null, frames: a?.frames ?? null,
    suggestions: a ? undefined : suggest(e, [n.name, e.name, ...(n.aliases ?? [])], sources, 3),
  };
});

// (b) ids used by programs and the demo seed
const idSet = new Set(exercises.map((e) => e.id));
const used = {};
for (const file of ['src/data/programs.ts', 'src/db/seed.ts']) {
  const text = readFileSync(new URL(file, root), 'utf8');
  for (const m of text.matchAll(/['"]([A-Za-z0-9_.-]+)['"]/g)) if (idSet.has(m[1])) (used[m[1]] ??= new Set()).add(file);
}
const usedReport = Object.entries(used).map(([id, files]) => {
  const a = assignments.get(id);
  return { id, name: display(exercises.find((e) => e.id === id)), files: [...files], art: kind(a), ref: a?.ref ?? null };
});

// (a) reverse gap: art that no exercise uses. `covered` = another art entry with the same movement is used.
const assignedRefs = new Set([...assignments.values()].filter(Boolean).map((a) => a.ref));
const keyOf = (s) => { const p = profile(s.names[0], s.equipment); return p.key + '|' + [...p.eq].sort().join(','); };
const movementOf = (s) => profile(s.names[0], s.equipment).key;
const assigned = sources.filter((s) => assignedRefs.has(`${s.src}:${s.id}`));
const assignedKeys = new Set(assigned.map(keyOf));
const isCovered = (s) => assignedKeys.has(keyOf(s));
// The user's examples of commonly logged lifts, plus other staples, by movement words.
const COMMON = ['Bulgarian Split Squat', 'Hack Squat', 'Nordic Curl', 'Kettlebell Swing', 'Pendlay Row', 'Landmine Press', 'Belt Squat', 'Tibialis Raise', 'Tib Raise', 'Hollow Body Hold', 'Hollow Hold', 'Dead Hang', 'Burpee', 'Thruster', 'Wall Ball', 'Single-Leg Romanian Deadlift', 'Pistol Squat',
  'Hip Thrust', 'Glute Bridge', 'Face Pull', 'Rack Pull', 'Meadows Row', 'Chest Supported Row', 'T-Bar Row', 'Machine Row', 'Reverse Lunge', 'Walking Lunge', 'Step-Up', 'Leg Press', 'Leg Extension', 'Leg Curl', 'Pec Deck', 'Cable Fly', 'Lateral Raise', 'Rear Delt Fly', 'Front Raise', 'Shrug', 'Back Extension', 'Reverse Hyperextension',
  'Ab Wheel', 'Hanging Leg Raise', 'Toes-to-Bar', 'Muscle-up', 'Pull-up', 'Chin-up', 'Dip', 'Push-up', 'Plank', 'Side Plank', 'Farmer Carry', 'Sled Push', 'Box Jump', 'Jump Rope', 'Clean', 'Snatch', 'Push Press', 'Goblet Squat', 'Front Squat', 'Zercher Squat', 'Good Morning', 'Preacher Curl', 'Hammer Curl', 'Skull Crusher', 'Triceps Pushdown', 'Arnold Press', 'Cable Kickback', 'Hip Abduction', 'Hip Adduction', 'Calf Raise', 'Decline Bench Press', 'Incline Bench Press', 'Bench Press', 'Overhead Press', 'Deadlift', 'Romanian Deadlift', 'Squat'];
const commonKeys = new Set(COMMON.map((n) => movementOf({ names: [n], equipment: [] })));
const gap = sources
  .filter((s) => !assignedRefs.has(`${s.src}:${s.id}`))
  .map((s) => ({
    src: s.src, key: s.id, name: s.names[0], meta: s.meta,
    frames: s.frames.length, covered: isCovered(s), common: commonKeys.has(movementOf(s)),
  }));

const coverage = { generatedFrom: { exercises: exercises.length, artEntries: sources.length }, counts, tierCounts, popularUnmatched, exercises: rows, programsAndSeed: usedReport, reverseGap: gap };
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'coverage.json'), JSON.stringify(coverage, null, 1));

const md = [];
md.push('# Exercise art coverage', '', `Exercises: ${exercises.length}. 3-frame (Workout Guide): ${counts.frames}; 2-pose (Everkinetic): ${counts.poses}; no art: ${counts.none}.`, '', `Match tiers: ${JSON.stringify(tierCounts)} (1 exact name, 2 same movement with different grip/stance wording, 3 same movement ignoring grip words, override = overrides.json).`, '');
md.push('## Commonly logged exercises (top 150 of CANONICAL) with no art', '', ...popularUnmatched.map((p) => `- ${p.name} (\`${p.id}\`)`), '');
md.push('## Programs and demo seed', '', ...usedReport.map((u) => `- ${u.name} (\`${u.id}\`): ${u.art}${u.ref ? ' <- ' + u.ref : ''}`), '');
const pending = gap.filter((g) => !g.covered);
md.push(`## Art with no matching exercise: ${gap.length} entries, ${pending.length} whose movement is not covered by any used art (common lifts marked *)`, '');
for (const g of pending.sort((a, b) => Number(b.common) - Number(a.common) || a.name.localeCompare(b.name))) md.push(`- ${g.common ? '* ' : ''}${g.src}:${g.key} ${g.name}`);
writeFileSync(join(outDir, 'coverage.md'), md.join('\n') + '\n');
console.log(JSON.stringify({ counts, tierCounts, popularUnmatched: popularUnmatched.length, used: usedReport.length, gap: gap.length, pending: pending.length }));
