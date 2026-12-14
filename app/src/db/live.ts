import { addDatabaseChangeListener } from 'expo-sqlite';
import { type DependencyList, useEffect, useState } from 'react';

/**
 * Runs `query` and re-runs it after any database write, so every screen reflects nested
 * changes (drizzle's useLiveQuery only watches the root table). Errors surface in render.
 */
export function useLive<T>(query: () => Promise<T>, deps: DependencyList): T | undefined {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({});

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      timer = undefined;
      query().then(
        (data) => active && setState({ data }),
        (error: unknown) => active && setState({ error }),
      );
    };
    run();
    const subscription = addDatabaseChangeListener(() => {
      timer ??= setTimeout(run, 16);
    });
    return () => {
      active = false;
      clearTimeout(timer);
      subscription.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps are supplied by the caller
  }, deps);

  if (state.error) throw state.error;
  return state.data;
}