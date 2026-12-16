import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  timer ??= setInterval(() => {
    for (const notify of listeners) notify();
  }, 60_000);

  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function localHour() {
  const now = new Date();
  return now.getTime() - now.getMinutes() * 60_000 - now.getSeconds() * 1000 - now.getMilliseconds();
}

/** Sample once a minute across screens and only re-render on a change of local hour. */
export function useCurrentHour() {
  return useSyncExternalStore(subscribe, localHour, localHour);
}
