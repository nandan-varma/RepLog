import Fuse from 'fuse.js';
import { createContext, type ReactNode, use, useMemo } from 'react';
import type { Exercise } from 'replog-shared';

import raw from '@/data/exercises.json';
import { listCustomExercises } from '@/db/queries';
import { useLive } from '@/db/use-live';

const IMAGE_BASE_URL = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
export const exerciseImageUrl = (path: string) => `${IMAGE_BASE_URL}${path}`;

const bundled = raw as Exercise[];

const customToExercise = ({ id, name }: { id: string; name: string }): Exercise => ({
  id,
  name,
  category: 'strength',
  level: 'beginner',
  force: null,
  mechanic: null,
  equipment: null,
  primaryMuscles: [],
  secondaryMuscles: [],
  instructions: [],
  images: [],
});

const UNKNOWN = (id: string) => customToExercise({ id, name: 'Unknown exercise' });

interface Catalog {
  all: Exercise[];
  get: (id: string) => Exercise;
  search: (query: string, muscle?: string | null) => Exercise[];
}

const CatalogContext = createContext<Catalog | null>(null);

/** Bundled exercises plus the user's own, with fuzzy search. */
export function CatalogProvider({ children }: { children: ReactNode }) {
  const custom = useLive(listCustomExercises, []);

  const catalog = useMemo<Catalog>(() => {
    const all = [...(custom ?? []).map(customToExercise), ...bundled];
    const byId = new Map(all.map((e) => [e.id, e]));
    const fuse = new Fuse(all, {
      keys: [
        { name: 'name', weight: 3 },
        { name: 'primaryMuscles', weight: 1 },
        { name: 'equipment', weight: 1 },
      ],
      threshold: 0.3,
      ignoreLocation: true,
    });
    return {
      all,
      get: (id) => byId.get(id) ?? UNKNOWN(id),
      search: (query, muscle) => {
        const q = query.trim();
        const found = q ? fuse.search(q).map((r) => r.item) : all;
        return muscle ? found.filter((e) => e.primaryMuscles.includes(muscle)) : found;
      },
    };
  }, [custom]);

  return <CatalogContext value={catalog}>{children}</CatalogContext>;
}

export function useCatalog() {
  const catalog = use(CatalogContext);
  if (!catalog) throw new Error('useCatalog must be used inside CatalogProvider');
  return catalog;
}