import { addDatabaseChangeListener } from 'expo-sqlite';
import { type DependencyList, useEffect, useState } from 'react';

/**
 * Runs `query` and re-runs it after any database write, so screens stay in sync with
 * nested data (drizzle's own useLiveQuery only watches the root table). Errors are
 * rethrown during render so the route error boundary shows them.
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
    // Writes arrive as one event per row; coalesce a burst into a single re-run.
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