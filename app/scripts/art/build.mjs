// Exercise art pipeline: match catalog exercises to the CC BY-SA 4.0 line-art sources, then bundle only the
// art that is used as compact path data. Used by scripts/update-exercises.mjs.
import { readFileSync } from 'node:fs';

import { bestArt } from './match.mjs';
import { inkThickness, simplifyPath } from './art-path.mjs';
import { loadSources } from './sources.mjs';

const readJson = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const overrides = readJson('./overrides.json');

/**
 * First-class catalog entries for illustrated movements the dataset lacks (extra-exercises.json). Each carries its
 * art ref; the dataset-shaped entry (without `art`, which the pipeline writes) is returned in dataset key order.
 */
export function loadExtras() {
  return readJson('./extra-exercises.json').map(({ art, id, name, force, level, mechanic, equipment, primaryMuscles, secondaryMuscles, instructions, category }) => {
    if (!art || id in overrides) throw new Error(`extra-exercises.json: ${id} needs an art ref and must not also be in overrides.json`);
    return { art, entry: { name, force, level, mechanic, equipment, primaryMuscles, secondaryMuscles, instructions, category, id } };
  });
}

/** All art is drawn into a box whose long side is this many units; tolerances are in the same units. */
export const ART_BOX = 256;
const TOLERANCE = 0.6;
const MIN_AREA = 3;
/** Thin frames get a same-colour stroke up to the thickest frame of their set (capped), so crossfades don't pulse in line weight. */
const MAX_STROKE = 1.6;

/**
 * @param exercises dataset entries ({ id, name, equipment, ... })
 * @param names map id -> { name, aliases } from exercise-names.ts
 * @returns { sources, assignments: Map<id, { ref, src, tier|'override', frames: string[] } | null> }
 */
export function matchExercises(exercises, names, srcDir) {
  const sources = loadSources(srcDir);
  const byRef = new Map(sources.map((s) => [`${s.src}:${s.id}`, s]));
  const refs = { ...overrides, ...Object.fromEntries(loadExtras().map((x) => [x.entry.id, x.art])) };
  for (const [id, ref] of Object.entries(refs)) {
    if (!exercises.some((e) => e.id === id)) throw new Error(`overrides.json: unknown exercise ${id}`);
    if (ref !== null && !byRef.has(ref)) throw new Error(`overrides.json: ${id} -> unknown art ${ref}`);
  }
  const assignments = new Map();
  for (const e of exercises) {
    const n = names.get(e.id);
    let art = null, tier = null;
    if (e.id in refs) {
      if (refs[e.id] !== null) { art = byRef.get(refs[e.id]); tier = 'override'; }
    } else {
      const m = bestArt(e, [n.name, e.name, ...(n.aliases ?? [])], sources);
      if (m) { art = m.art; tier = m.tier; }
    }
    assignments.set(e.id, art ? { ref: `${art.src}:${art.id}`, src: art.src, tier, frames: art.frames.map((f) => f.key) } : null);
  }
  return { sources, byRef, assignments };
}

/**
 * Compact path data for every frame that some exercise uses, keyed by frame key. All frames of one art entry share a
 * viewBox (the largest of them, canvases aligned at the origin) so crossfading never rescales the figure.
 */
export function bundleArt(assignments, byRef) {
  const bundle = {};
  for (const ref of new Set([...assignments.values()].filter(Boolean).map((a) => a.ref))) {
    const frames = byRef.get(ref).frames;
    for (const f of frames) if (f.x !== 0 || f.y !== 0) throw new Error(`${f.key}: viewBox origin is not 0,0`);
    const w = Math.max(...frames.map((f) => f.w)), h = Math.max(...frames.map((f) => f.h));
    const scale = ART_BOX / Math.max(w, h);
    const ds = frames.map((frame) => {
      const d = frame.paths.map((p) => simplifyPath(p.d, { scale, tol: TOLERANCE, minArea: MIN_AREA })).join('');
      if (!d) throw new Error(`${frame.key}: empty after simplification`);
      return d;
    });
    const thickness = ds.map(inkThickness);
    const thickest = Math.max(...thickness);
    frames.forEach((frame, i) => {
      const entry = { w: Math.round(w * scale), h: Math.round(h * scale), d: ds[i] };
      if (frame.paths.some((p) => p.evenodd)) entry.eo = 1;
      const stroke = Math.round(Math.min(thickest - thickness[i], MAX_STROKE) * 10) / 10;
      if (stroke >= 0.2) entry.s = stroke;
      bundle[frame.key] = entry;
    });
  }
  return bundle;
}
