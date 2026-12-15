// Loads the two CC BY-SA 4.0 line-art sources from a local checkout directory (treated as untrusted data:
// only SVG path data is read, nothing is executed). Layout expected under <srcDir>:
//   workout-guide/  (https://github.com/bryllim/workout-guide)
//   data/           (https://github.com/everkinetic/data)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p) => readFileSync(p, 'utf8');
const viewBox = (svg) => {
  const m = svg.match(/viewBox="([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)[ ,]+([-\d.]+)"/);
  if (!m) throw new Error('svg without viewBox');
  return { x: +m[1], y: +m[2], w: +m[3], h: +m[4] };
};
const allPaths = (svg) => [...svg.matchAll(/<path\b([^>]*)>/g)].map((m) => ({ d: m[1].match(/\sd="([^"]+)"/)?.[1], evenodd: /fill-rule="evenodd"/.test(m[1]) })).filter((p) => p.d);

/** Workout Guide: 302 exercises x 3 frames, one white path each on a 512 canvas. */
function loadWorkoutGuide(srcDir) {
  const root = join(srcDir, 'workout-guide/packages/workout-guide');
  return JSON.parse(read(join(root, 'manifest.json'))).map((m) => ({
    src: 'wg',
    id: m.slug,
    names: [m.name],
    equipment: [m.equipment],
    meta: { exerciseType: m.exerciseType, equipment: m.equipment, primaryMuscle: m.primaryMuscle, secondaryMuscles: m.secondaryMuscles, isStretch: m.isStretch },
    frames: m.frames.sort((a, b) => a.index - b.index).map((f, i) => {
      const svg = read(join(root, f.path));
      const [p, ...rest] = allPaths(svg);
      if (!p || rest.length) throw new Error(`wg ${m.slug} frame ${i + 1}: expected exactly one path`);
      return { key: `wg-${m.slug}-${i + 1}`, ...viewBox(svg), paths: [p] };
    }),
  }));
}

/** Everkinetic: NNNN-relaxation / NNNN-tension pairs. The #FFF group is a mask; the ink is the dark group. */
function loadEverkinetic(srcDir) {
  const root = join(srcDir, 'data/dist');
  // The index lists a few entries whose SVGs were never published; those have no art to use.
  return JSON.parse(read(join(root, 'exercises.json'))).filter((m) => existsSync(join(root, `svg/${m.id}-tension.svg`)) && existsSync(join(root, `svg/${m.id}-relaxation.svg`))).map((m) => ({
    src: 'ek',
    id: m.id,
    names: [m.title],
    equipment: m.equipment,
    meta: { type: m.type, primer: m.primer, primary: m.primary, secondary: m.secondary, equipment: m.equipment, steps: m.steps, tips: m.tips },
    frames: ['relaxation', 'tension'].map((pose) => {
      const svg = read(join(root, `svg/${m.id}-${pose}.svg`));
      const ink = svg.match(/<g fill="#(?!fff)[0-9a-f]{3,6}">([\s\S]*?)<\/g>/gi)?.at(-1);
      const paths = ink ? allPaths(ink) : [];
      if (!paths.length) throw new Error(`ek ${m.id} ${pose}: no ink paths`);
      return { key: `ek-${m.id}-${pose === 'relaxation' ? 'a' : 'b'}`, ...viewBox(svg), paths };
    }),
  }));
}

export function loadSources(srcDir) {
  return [...loadWorkoutGuide(srcDir), ...loadEverkinetic(srcDir)];
}
