import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { isoDate } from './cycle';
import { getReminders, ShopDay, WEEKDAYS } from './prefs';

/**
 * Local reminders, scheduled on the phone. Nothing is sent from a server.
 * Few and useful (too many get an app muted): payday morning, the evening before a debit order,
 * and the shop day the person picked ("When will you shop this week?").
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const supported = Platform.OS !== 'web';

/** Ask for permission. Returns false when the person says no or the platform can't do it. */
export async function allowReminders(): Promise<boolean> {
  if (!supported) return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

type Plan = {
  /** The next payday, or null without one. */
  payday: Date | null;
  shopDay: ShopDay;
  /** The next debit order or planned payment, if any. */
  nextDue: { title: string; date: Date } | null;
};

/** Replace every scheduled reminder with this plan. Safe to call on every Home load. */
export async function syncReminders(plan: Plan): Promise<void> {
  if (!supported) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(await getReminders())) return;
    const now = Date.now();

    const paydayMorning = plan.payday ? new Date(plan.payday.getFullYear(), plan.payday.getMonth(), plan.payday.getDate(), 9, 0) : null;
    if (paydayMorning && paydayMorning.getTime() > now) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Payday', body: 'Did your money land? Tell Outlast and your new month starts from today.' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: paydayMorning, channelId: 'reminders' },
      });
    }

    if (plan.nextDue) {
      const d = plan.nextDue.date;
      const eveBefore = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 18, 0);
      if (eveBefore.getTime() > now) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Due tomorrow', body: `${plan.nextDue.title} leaves tomorrow. It's already set aside in Outlast.` },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: eveBefore, channelId: 'reminders' },
        });
      }
    }

    if (plan.shopDay) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Shop day', body: `You planned to shop on ${WEEKDAYS[plan.shopDay.weekday]}. Your list is ready.` },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          // Expo counts weekdays from 1 (Sunday).
          weekday: plan.shopDay.weekday + 1,
          hour: plan.shopDay.hour,
          minute: 0,
          channelId: 'reminders',
        },
      });
    }
  } catch {
    // Reminders are a nice extra; never block the app over them.
  }
}

/** For tests and the dev screen. */
export const reminderKey = (d: Date) => isoDate(d);
