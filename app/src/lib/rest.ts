import * as Notifications from 'expo-notifications';

import RestTimer from '@/widgets/rest-timer';

const REST_ID = 'rest-timer';

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // In the app, the rest bar and haptics take over; reminders still show.
    const isRest = n.request.identifier === REST_ID;
    return { shouldShowBanner: !isRest, shouldShowList: !isRest, shouldPlaySound: !isRest, shouldSetBadge: false };
  },
});

export async function allowNotifications() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return current.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

interface RestInfo {
  endsAt: Date | null;
  next?: string;
  liveActivity: boolean;
  accent?: string;
}

/** Mirrors the rest timer to a lock-screen notification and, on iOS, a Live Activity. */
export async function syncRestAlerts({ endsAt, next, liveActivity, accent = '#FF6B35' }: RestInfo) {
  await Notifications.cancelScheduledNotificationAsync(REST_ID);
  if (endsAt && (await allowNotifications())) {
    await Notifications.scheduleNotificationAsync({
      identifier: REST_ID,
      content: { title: 'Rest over', body: next ? `Up next: ${next}` : 'Time for your next set.', sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt },
    });
  }
  if (process.env.EXPO_OS !== 'ios') return;
  try {
    // Activities can outlive the app process, so always work from the live instances.
    const running = RestTimer.getInstances();
    if (endsAt && liveActivity) {
      const props = { start: Date.now(), end: endsAt.getTime(), next: next ?? 'next set', accent };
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
  if (!reminders || !(await allowNotifications())) return;
  for (const weekday of reminders.days) {
    await Notifications.scheduleNotificationAsync({
      identifier: `reminder-${weekday}`,
      content: { title: 'Time to train', body: 'Your workout is ready when you are.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour: reminders.hour, minute: reminders.minute },
    });
  }
}