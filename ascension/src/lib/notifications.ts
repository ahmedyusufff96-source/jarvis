// Gentle, infrequent, local-only reminders. No push server, no marketing,
// no urgency. Rescheduled from scratch whenever settings change.

import type * as NotificationsT from 'expo-notifications';
import { Platform } from 'react-native';

import { addDays, daysBetween, parseISODate } from '../engine/dates';
import { isPhotoDay, MILESTONE_DAYS } from '../engine/schedule';
import type { Reminders } from '../store/types';

const supported = Platform.OS !== 'web';
// Loaded lazily so the web bundle never touches the push-token machinery.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Notifications: typeof NotificationsT = supported ? require('expo-notifications') : (null as never);

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function ensurePermission(): Promise<boolean> {
  if (!supported) return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

const DAILY_LINES = [
  'Your checklist is ready when you are.',
  'A few small actions today. That’s all.',
  'Today’s list is short. Start with the easiest one.',
];

export async function rescheduleAll(r: Reminders, startDate: string | null, today: string) {
  if (!supported) return { scheduled: 0 };
  await Notifications.cancelAllScheduledNotificationsAsync();
  const anyOn = r.daily.enabled || r.photo.enabled || r.milestone.enabled;
  if (!anyOn || !(await ensurePermission())) return { scheduled: 0 };

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  let scheduled = 0;
  if (r.daily.enabled) {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Ascension', body: DAILY_LINES[new Date().getDay() % DAILY_LINES.length] },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.daily.hour, minute: r.daily.minute, channelId: 'reminders' },
    });
    scheduled++;
  }

  if (startDate) {
    const at = (date: string) => {
      const d = parseISODate(date);
      d.setHours(r.daily.hour, Math.max(0, r.daily.minute - 1));
      return d;
    };
    const fromDay = Math.max(1, daysBetween(startDate, today) + 1);
    // iOS keeps at most 64 pending; we schedule well under that.
    for (let day = fromDay; day <= 90 && scheduled < 20; day++) {
      const date = addDays(startDate, day);
      const isMilestone = (MILESTONE_DAYS as readonly number[]).includes(day);
      if (isMilestone && r.milestone.enabled) {
        await Notifications.scheduleNotificationAsync({
          content: { title: `Day ${day} check-in`, body: 'A few minutes to look back at how far you’ve come.' },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at(date), channelId: 'reminders' },
        });
        scheduled++;
      } else if (isPhotoDay(day) && r.photo.enabled) {
        await Notifications.scheduleNotificationAsync({
          content: { title: 'Photo day (optional)', body: 'Same spot, same light — if you feel like it.' },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at(date), channelId: 'reminders' },
        });
        scheduled++;
      }
    }
  }
  return { scheduled };
}

export async function cancelAll() {
  if (supported) await Notifications.cancelAllScheduledNotificationsAsync();
}
