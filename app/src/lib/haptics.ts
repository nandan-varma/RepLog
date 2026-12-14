import * as Haptics from 'expo-haptics';

let enabled = true;
export const setHapticsEnabled = (on: boolean) => {
  enabled = on;
};

export const haptic = {
  tap: () => enabled && Haptics.selectionAsync(),
  light: () => enabled && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  medium: () => enabled && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  success: () => enabled && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => enabled && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
};