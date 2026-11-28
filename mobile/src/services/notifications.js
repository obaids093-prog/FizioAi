import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

const REMINDER_KEY = 'fizioai_reminder_time';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function getSavedReminderTime() {
  const raw = await AsyncStorage.getItem(REMINDER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function scheduleDailyReminder(hour, minute, lang = 'ur') {
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Notification permission is required for daily reminders.');
  }

  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: lang === 'ur' ? 'FizioAI ورزش کا وقت' : 'FizioAI Exercise Time',
      body: lang === 'ur'
        ? 'آج کی آسان ورزشیں مکمل کریں۔ درد ہو تو رک جائیں۔'
        : 'Time for your daily home exercises. Stop if pain increases.',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });

  const saved = { hour, minute };
  await AsyncStorage.setItem(REMINDER_KEY, JSON.stringify(saved));
  return saved;
}
