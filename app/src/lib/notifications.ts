import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Local notifications only: rest timer alerts and training reminders. No push tokens or server. */
export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

/** Android 13+ shows the notification prompt only after a channel exists, and scheduled alerts use this one. */
export const NOTIFICATION_CHANNEL = 'reminders';

function isAllowed(status: Notifications.NotificationPermissionsStatus) {
  const ios = status.ios?.status;
  return (
    status.granted ||
    ios === IosAuthorizationStatus.AUTHORIZED ||
    ios === IosAuthorizationStatus.PROVISIONAL ||
    ios === IosAuthorizationStatus.EPHEMERAL
  );
}

function toPermission(status: Notifications.NotificationPermissionsStatus): NotificationPermission {
  if (isAllowed(status)) return 'granted';
  if (status.ios?.status === IosAuthorizationStatus.DENIED || !status.canAskAgain) return 'denied';
  return 'undetermined';
}

let channelReady: Promise<void> | undefined;

/** Creates the Android channel once; must resolve before requesting permission or scheduling there. */
export function ensureNotificationChannel(): Promise<void> {
  if (process.env.EXPO_OS !== 'android') return Promise.resolve();
  channelReady ??= Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL, {
    name: 'Rest timer and reminders',
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
  })
    .then(() => undefined)
    .catch((e) => {
      channelReady = undefined;
      throw e;
    });
  return channelReady;
}

export async function getNotificationPermission(): Promise<NotificationPermission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

/** Asks the system once (alert, badge and sound). A denied app can only be re-enabled from Settings. */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  await ensureNotificationChannel();
  const current = await Notifications.getPermissionsAsync();
  if (isAllowed(current) || !current.canAskAgain) return toPermission(current);
  const next = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: true, allowSound: true },
  });
  return toPermission(next);
}

export function openNotificationSettings() {
  return Linking.openSettings();
}

/** System notification permission, refreshed whenever the app returns to the foreground (e.g. from Settings). */
export function useNotificationPermission(): [NotificationPermission | undefined, () => void] {
  const [permission, setPermission] = useState<NotificationPermission>();
  const refresh = () => {
    getNotificationPermission().then(setPermission, () => setPermission('denied'));
  };
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, []);
  return [permission, refresh];
}
