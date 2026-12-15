import { useSyncExternalStore } from 'react';

// Body weight lives in Apple Health, not the database, so nothing else tells screens it changed.
let version = 0;
const listeners = new Set<() => void>();

/** Call after a body weight is saved to Health. */
export const notifyWeightSaved = () => {
  version += 1;
  for (const l of listeners) l();
};

/** Changes whenever a weight is saved; use it as a dependency of the query that reads Health weights. */
export const useWeightVersion = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
  );
