import { router } from 'expo-router';

/**
 * Closes the current screen. A modal opened straight from a deep link or notification has no screen
 * under it, so plain `router.back()` would do nothing and trap the user; go home instead.
 */
export function dismiss() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
