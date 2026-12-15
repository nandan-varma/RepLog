import { eq } from 'drizzle-orm';
import Fuse from 'fuse.js';
import { createContext, type ReactNode, use, useMemo } from 'react';
import type { Exercise } from 'replog-shared';

import raw from '@/data/exercises.json';
import { db } from '@/db';
import { useLive } from '@/db/live';
import { customExercises } from '@/db/schema';

const IMAGE_BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
export const imageUrl = (path: string) => `${IMAGE_BASE}${path}`;

export const bundledExercises = raw as Exercise[];

export const MUSCLES = [
  'chest', 'shoulders', 'triceps', 'biceps', 'forearms', 'lats', 'middle back', 'lower back', 'traps',
  'abdominals', 'quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'neck',
] as const;

export const EQUIPMENT = [
  'barbell', 'dumbbell', 'cable', 'machine', 'body only', 'kettlebells', 'bands', 'e-z curl bar', 'other',
] as const;

const fromCustom = (c: typeof customExercises.$inferSelect): Exercise => ({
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
  images: [],
});

export const isCustom = (id: string) => id.startsWith('custom:');

export interface Filters {
  muscle?: string | null;
  equipment?: string | null;
}

export interface Catalog {
  all: Exercise[];
  get: (id: string) => Exercise;
  search: (query: string, filters?: Filters) => Exercise[];
}

export function buildCatalog(custom: (typeof customExercises.$inferSelect)[]): Catalog {
  const all = [...custom.map(fromCustom), ...bundledExercises];
  const byId = new Map(all.map((e) => [e.id, e]));
  const fuse = new Fuse(all, {
    keys: [
      { name: 'name', weight: 3 },
      { name: 'primaryMuscles', weight: 1 },
      { name: 'equipment', weight: 1 },
    ],
    threshold: 0.32,
    ignoreLocation: true,
  });
  return {
    all,
    get: (id) => byId.get(id) ?? fromCustom({ id, name: 'Unknown exercise', muscle: null, equipment: null }),
    search: (query, { muscle, equipment } = {}) => {
      const q = query.trim().toLowerCase();
      const found = q ? rank(q, fuse.search(q).map((r) => r.item)) : all;
      return found.filter(
        (e) => (!muscle || e.primaryMuscles.includes(muscle)) && (!equipment || e.equipment === equipment),
      );
    },
  };
}

/** Name starts with the query, then a word does, then it contains it, then fuzzy matches. Short queries skip fuzzy noise. */
function rank(q: string, found: Exercise[]) {
  const score = (e: Exercise) => {
    const name = e.name.toLowerCase();
    if (name.startsWith(q)) return 0;
    if (name.split(/[\s\-/(]+/).some((w) => w.startsWith(q))) return 1;
    return name.includes(q) ? 2 : 3;
  };
  const scored = found.map((e, i) => ({ e, i, s: score(e) })).filter((x) => q.length > 2 || x.s < 3);
  return scored.sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.e);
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
  const custom = useLive(() => db.select().from(customExercises), []);
  const catalog = useMemo(() => buildCatalog(custom ?? []), [custom]);
  return <CatalogContext value={catalog}>{children}</CatalogContext>;
}

export function useCatalog() {
  const catalog = use(CatalogContext);
  if (!catalog) throw new Error('useCatalog needs CatalogProvider');
  return catalog;
}