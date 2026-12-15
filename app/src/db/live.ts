import { addDatabaseChangeListener } from 'expo-sqlite';
import { type DependencyList, useEffect, useState } from 'react';

/**
 * Runs `query` and re-runs it after a database write, so every screen reflects nested changes (drizzle's
 * useLiveQuery only watches the root table). Pass `tables` (SQL table names, e.g. 'kv') to re-run only when
 * one of those changes; without it any write re-runs the query. Results of superseded runs are dropped.
 * Errors surface in render.
 */
export function useLive<T>(query: () => Promise<T>, deps: DependencyList, tables?: readonly string[]): T | undefined {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({});

  useEffect(() => {
    let active = true;
    let latest = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watched = tables && new Set(tables);
    const run = () => {
      timer = undefined;
      const mine = ++latest;
      const current = () => active && mine === latest;
      query().then(
        (data) => current() && setState({ data }),
        (error: unknown) => current() && setState({ error }),
      );
    };
    run();
    const subscription = addDatabaseChangeListener((event) => {
      if (watched && !watched.has(event.tableName)) return;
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
