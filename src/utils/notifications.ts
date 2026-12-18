import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { CustomReminder } from '../types';
import { getNextReminderDate } from './dateParser';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CHANNEL_ID = 'mindvault';

export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch (e) {
    console.warn('ensureNotificationPermission:', e);
    return false;
  }
}

export async function initNotifications() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'MindVault Erinnerungen',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    await ensureNotificationPermission();
  } catch (e) {
    console.warn('initNotifications:', e);
  }
}

export async function cancelNotificationIds(ids?: string[]) {
  if (!ids || ids.length === 0) return;
  for (const id of ids) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {}
  }
}

export async function scheduleEventReminder(
  title: string,
  dateISO: string,
  minutesBefore = 30
): Promise<string | null> {
  const eventTime = new Date(dateISO).getTime();
  if (Number.isNaN(eventTime)) return null;

  const triggerTime = eventTime - minutesBefore * 60 * 1000;
  if (triggerTime <= Date.now() + 2000) return null;

  const ok = await ensureNotificationPermission();
  if (!ok) return null;

  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: '📅 Termin in Kürze',
        body: `${title} startet in ${minutesBefore} Min.`,
        sound: 'default',
        data: { type: 'event_reminder' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(triggerTime),
        channelId: CHANNEL_ID,
      },
    });
  } catch (e) {
    console.warn('scheduleEventReminder:', e);
    return null;
  }
}

export async function cancelDailyReminders() {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if ((item.content.data as any)?.type === 'daily_reflection') {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch (e) {
    console.warn('cancelDailyReminders:', e);
  }
}

export async function scheduleDailyReminder(hour: number, minute: number): Promise<string | null> {
  const ok = await ensureNotificationPermission();
  if (!ok) return null;
  try {
    await cancelDailyReminders();
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: '🧠 MindVault Tagesimpuls',
        body: 'Halte heute einen Gedanken fest und plane deinen nächsten Schritt.',
        sound: 'default',
        data: { type: 'daily_reflection' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: CHANNEL_ID,
      },
    });
  } catch (e) {
    console.warn('scheduleDailyReminder:', e);
    return null;
  }
}

export async function scheduleCustomReminder(reminder: CustomReminder): Promise<string[]> {
  if (!reminder.enabled) return [];
  const ok = await ensureNotificationPermission();
  if (!ok) return [];

  const ids: string[] = [];
  const now = Date.now();

  try {
    if (reminder.scheduleType === 'once') {
      const d = getNextReminderDate(reminder);
      if (!d || d.getTime() <= now + 2000) return [];
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `⏰ ${reminder.title}`,
          body: reminder.note || 'Deine Erinnerung ist fällig.',
          sound: 'default',
          data: { type: 'custom_reminder', reminderId: reminder.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: d,
          channelId: CHANNEL_ID,
        },
      });
      ids.push(id);
      return ids;
    }

    if (reminder.scheduleType === 'daily') {
      const first = getNextReminderDate(reminder);
      if (!first) return [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(first);
        d.setDate(d.getDate() + i);
        if (d.getTime() <= now + 2000) continue;
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: `⏰ ${reminder.title}`,
            body: reminder.note || 'Zeit für deine Erinnerung.',
            sound: 'default',
            data: { type: 'custom_reminder', reminderId: reminder.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: d,
            channelId: CHANNEL_ID,
          },
        });
        ids.push(id);
      }
      return ids;
    }

    if (reminder.scheduleType === 'weekly') {
      const first = getNextReminderDate(reminder);
      if (!first) return [];
      for (let i = 0; i < 4; i++) {
        const d = new Date(first);
        d.setDate(d.getDate() + i * 7);
        if (d.getTime() <= now + 2000) continue;
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: `⏰ ${reminder.title}`,
            body: reminder.note || 'Zeit für deine Erinnerung.',
            sound: 'default',
            data: { type: 'custom_reminder', reminderId: reminder.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: d,
            channelId: CHANNEL_ID,
          },
        });
        ids.push(id);
      }
      return ids;
    }

    if (reminder.scheduleType === 'interval') {
      const interval = Math.max(1, reminder.intervalDays ?? 14);
      let candidate = getNextReminderDate(reminder);
      if (!candidate) return [];
      const maxDate = now + 60 * 24 * 60 * 60 * 1000;

      for (let i = 0; i < 4; i++) {
        if (candidate.getTime() > maxDate) break;
        if (candidate.getTime() > now + 2000) {
          const id = await Notifications.scheduleNotificationAsync({
            content: {
              title: `⏰ ${reminder.title}`,
              body: reminder.note || `Alle ${interval} Tage fällig.`,
              sound: 'default',
              data: { type: 'custom_reminder', reminderId: reminder.id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(candidate),
              channelId: CHANNEL_ID,
            },
          });
          ids.push(id);
        }
        candidate = new Date(candidate);
        candidate.setDate(candidate.getDate() + interval);
      }
    }
  } catch (e) {
    console.warn('scheduleCustomReminder:', e);
  }

  return ids;
}

export async function scheduleTestNotification(seconds = 5): Promise<string | null> {
  const ok = await ensureNotificationPermission();
  if (!ok) return null;
  try {
    const date = new Date(Date.now() + seconds * 1000);
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: '✅ MindVault Test',
        body: `Benachrichtigungen funktionieren! (${seconds}s Test)`,
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId: CHANNEL_ID,
      },
    });
  } catch (e) {
    console.warn('scheduleTestNotification:', e);
    return null;
  }
}