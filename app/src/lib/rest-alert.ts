import * as Notifications from 'expo-notifications';

const REST_ALERT_ID = 'rest-timer';

// While the app is open the rest bar and haptics take over; the alert is for a locked phone.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function canNotify() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted || !current.canAskAgain) return current.granted;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export async function scheduleRestAlert(endsAt: Date) {
  if (!(await canNotify())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: REST_ALERT_ID,
    content: { title: 'Rest over', body: 'Time for your next set.', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt },
  });
}

export const cancelRestAlert = () => Notifications.cancelScheduledNotificationAsync(REST_ALERT_ID);