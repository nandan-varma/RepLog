import { eq } from 'drizzle-orm';
import Fuse from 'fuse.js';
import { createContext, type ReactNode, use, useMemo } from 'react';
import type { Exercise } from 'replog-shared';

import { CORE_UNILLUSTRATED } from '@/data/core-exercises';
import { nameExercises } from '@/data/exercise-names';
import raw from '@/data/exercises.json';
import { db } from '@/db';
import { useLive } from '@/db/live';
import { customExercises } from '@/db/schema';

type CatalogExercise = Exercise & { aliases?: string[]; measure?: 'reps' | 'time' };

// The one place display names are applied, so lists, workouts, the coach and exports all agree. Ids are untouched.
const naming = nameExercises(raw as Exercise[]);
export const bundledExercises: CatalogExercise[] = (raw as Exercise[])
  .map((e) => ({ ...e, name: naming.get(e.id)!.name, aliases: naming.get(e.id)!.aliases }))
  .sort((a, b) => naming.get(a.id)!.order - naming.get(b.id)!.order);

export const MUSCLES = [
  'chest', 'shoulders', 'triceps', 'biceps', 'forearms', 'lats', 'middle back', 'lower back', 'traps',
  'abdominals', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'neck',
] as const;

export const EQUIPMENT = [
  'barbell', 'dumbbell', 'cable', 'machine', 'body only', 'kettlebells', 'bands', 'e-z curl bar', 'other',
] as const;

type CustomRow = typeof customExercises.$inferSelect;

const fromCustom = (c: CustomRow): CatalogExercise => ({
  id: c.id,
  name: c.name,
  category: 'strength',
  level: 'beginner',
  force: null,
  mechanic: null,
  equipment: c.equipment,
  primaryMuscles: c.muscle ? [c.muscle] : [],
  secondaryMuscles: [],
  instructions: [],
  art: null,
  measure: c.measure,
});

export const isCustom = (id: string) => id.startsWith('custom:');

const CORE = new Set(CORE_UNILLUSTRATED);

/** What the exercise browser lists by default: illustrated, custom, or a core lift. Search always covers everything. */
export const isBrowsable = (e: Exercise) => isCustom(e.id) || e.art !== null || CORE.has(e.id);

export interface Filters {
  muscle?: string | null;
  equipment?: string | null;
}

export interface Catalog {
  all: CatalogExercise[];
  get: (id: string) => CatalogExercise;
  search: (query: string, filters?: Filters) => Exercise[];
}

export function buildCatalog(custom: CustomRow[]): Catalog {
  const all = [...custom.map(fromCustom), ...bundledExercises];
  const byId = new Map(all.map((e) => [e.id, e]));
  const position = new Map(all.map((e, i) => [e.id, i]));
  const fuse = new Fuse(all, {
    keys: [
      { name: 'name', weight: 3 },
      { name: 'aliases', weight: 3 },
      { name: 'primaryMuscles', weight: 1 },
      { name: 'equipment', weight: 1 },
    ],
    threshold: 0.32,
    ignoreLocation: true,
  });
  return {
    all,
    get: (id) => byId.get(id) ?? fromCustom({ id, name: 'Unknown exercise', muscle: null, equipment: null, measure: 'reps' }),
    search: (query, { muscle, equipment } = {}) => {
      const q = query.trim().toLowerCase();
      const found = q ? rank(q, fuse.search(q).map((r) => r.item), position) : all;
      return found.filter(
        (e) => (!muscle || e.primaryMuscles.includes(muscle)) && (!equipment || e.equipment === equipment),
      );
    },
  };
}

const squash = (s: string) => s.replace(/[^a-z0-9]/g, '');

/**
 * Name or alias starts with the query, then a word does, then it contains it, then fuzzy matches. Hyphens and
 * spaces are ignored in a second pass ("pullup" finds "Pull-up"). Short queries skip fuzzy noise; ties keep
 * the catalog's popularity order.
 */
function rank(q: string, found: CatalogExercise[], position: Map<string, number>) {
  const sq = squash(q);
  const one = (text: string) => {
    if (text.startsWith(q)) return 0;
    if (text.split(/[\s\-/(]+/).some((w) => w.startsWith(q))) return 1;
    if (text.includes(q)) return 2;
    const st = squash(text);
    return sq && st.startsWith(sq) ? 1 : sq && st.includes(sq) ? 2 : 3;
  };
  const score = (e: CatalogExercise) => Math.min(one(e.name.toLowerCase()), ...(e.aliases ?? []).map(one));
  const scored = found.map((e) => ({ e, p: position.get(e.id)!, s: score(e) })).filter((x) => q.length > 2 || x.s < 3);
  return scored.sort((a, b) => a.s - b.s || a.p - b.p).map((x) => x.e);
}

/** Exact name first, then an alias or the original dataset name; used to match imported workout history. */
export function findByName(all: CatalogExercise[], name: string) {
  const n = name.trim().toLowerCase();
  return all.find((e) => e.name.toLowerCase() === n) ?? all.find((e) => e.aliases?.includes(n));
}

const bundledById = new Map(bundledExercises.map((e) => [e.id, e]));

/** Name lookup outside React (actions, the coach). */
export async function exerciseName(id: string) {
  if (!isCustom(id)) return bundledById.get(id)?.name ?? id;
  const [row] = await db.select({ name: customExercises.name }).from(customExercises).where(eq(customExercises.id, id));
  return row?.name ?? id;
}

const CatalogContext = createContext<Catalog | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const custom = useLive(() => db.select().from(customExercises), [], ['custom_exercises']);
  // Rebuild the search index only when the custom exercises actually differ, not on every re-query.
  const key = JSON.stringify(custom ?? []);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the content of `custom`
  const catalog = useMemo(() => buildCatalog(custom ?? []), [key]);
  return <CatalogContext value={catalog}>{children}</CatalogContext>;
}

export function useCatalog() {
  const catalog = use(CatalogContext);
  if (!catalog) throw new Error('useCatalog needs CatalogProvider');
  return catalog;
}