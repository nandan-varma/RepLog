import * as Notifications from 'expo-notifications';

import { ensureNotificationChannel, getNotificationPermission, NOTIFICATION_CHANNEL, requestNotificationPermission } from '@/lib/notifications';
import RestTimer from '@/widgets/rest-timer';

const REST_ID = 'rest-timer';

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // In the app, the rest bar and haptics take over; reminders still show.
    const isRest = n.request.identifier === REST_ID;
    return { shouldShowBanner: !isRest, shouldShowList: !isRest, shouldPlaySound: !isRest, shouldSetBadge: false };
  },
});

interface RestInfo {
  endsAt: Date | null;
  next?: string;
  liveActivity: boolean;
  accent?: string;
  /** The active workout, so the Live Activity starts with the workout and returns to its timer after each rest. */
  workout?: { name: string; startedAt: Date } | null;
}

/** Mirrors the rest timer to a lock-screen notification and, on iOS, a Live Activity. */
export async function syncRestAlerts({ endsAt, next, liveActivity, accent = '#FF6B35', workout }: RestInfo) {
  try {
    await Notifications.cancelScheduledNotificationAsync(REST_ID);
    if (endsAt) {
      // First rest ends the "not asked yet" state: ask once, right where the alert would help. Denied stays denied until Settings.
      let permission = await getNotificationPermission();
      if (permission === 'undetermined') permission = await requestNotificationPermission();
      if (permission === 'granted') {
        await ensureNotificationChannel();
        await Notifications.scheduleNotificationAsync({
          identifier: REST_ID,
          content: { title: 'Rest over', body: next ? `Up next: ${next}` : 'Time for your next set.', sound: true },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId: NOTIFICATION_CHANNEL },
        });
      }
    }
  } catch (e) {
    // The alert is a convenience: a scheduling failure must never undo or block logging the set.
    console.warn('Rest notification failed', e);
  }
  if (process.env.EXPO_OS !== 'ios') return;
  try {
    // Activities can outlive the app process, so always work from the live instances.
    const running = RestTimer.getInstances();
    if (endsAt && liveActivity) {
      const props = { mode: 'rest' as const, start: Date.now(), end: endsAt.getTime(), next: next ?? 'next set', accent };
      if (running[0]) await running[0].update(props);
      else RestTimer.start(props, 'replog://workout/active');
      for (const extra of running.slice(1)) await extra.end('immediate');
    } else if (workout && liveActivity) {
      // Between rests (and from the moment a workout starts) the activity is an elapsed timer with the next set.
      const start = workout.startedAt.getTime();
      const props = { mode: 'workout' as const, start, end: start + 12 * 3_600_000, next: next ?? workout.name, accent };
      if (running[0]) await running[0].update(props);
      else RestTimer.start(props, 'replog://workout/active');
      for (const extra of running.slice(1)) await extra.end('immediate');
    } else {
      for (const instance of running) await instance.end('immediate');
    }
  } catch {
    // Live Activities can be off in iOS Settings; the notification still covers the rest.
  }
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekdayName = (day: number) => WEEKDAY_NAMES[day - 1];

/** Cancels every scheduled training reminder (ids `reminder-1` … `reminder-7`). */
export async function cancelReminders() {
  for (let day = 1; day <= 7; day++) await Notifications.cancelScheduledNotificationAsync(`reminder-${day}`);
}

/** Replaces training reminders. `days` uses 1 = Sunday … 7 = Saturday. */
export async function scheduleReminders(reminders: { days: number[]; hour: number; minute: number } | null) {
  await cancelReminders();
  if (!reminders || (await getNotificationPermission()) !== 'granted') return;
  await ensureNotificationChannel();
  for (const weekday of reminders.days) {
    await Notifications.scheduleNotificationAsync({
      identifier: `reminder-${weekday}`,
      content: { title: 'Time to train', body: 'Your workout is ready when you are.', sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour: reminders.hour, minute: reminders.minute, channelId: NOTIFICATION_CHANNEL },
    });
  }
}