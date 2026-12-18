import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';

export interface CalendarExportResult {
  ok: boolean;
  eventId?: string;
  reason?: 'permission' | 'no_calendar' | 'error';
  message?: string;
}

export async function addEventToDeviceCalendar(
  title: string,
  dateISO: string,
  location?: string
): Promise<CalendarExportResult> {
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== 'granted') {
      return {
        ok: false,
        reason: 'permission',
        message:
          'Kalenderzugriff nicht erlaubt. Bitte in iOS: Einstellungen → Datenschutz & Sicherheit → Kalender → Expo Go/MindVault aktivieren.',
      };
    }

    const start = new Date(dateISO);
    if (Number.isNaN(start.getTime())) {
      return { ok: false, reason: 'error', message: 'Ungültiges Datum.' };
    }
    const end = new Date(start.getTime() + 60 * 60 * 1000);

    let calendarId: string | undefined;

    if (Platform.OS === 'ios') {
      try {
        const def = await Calendar.getDefaultCalendarAsync();
        if (def?.allowsModifications) calendarId = def.id;
      } catch {}
    }

    if (!calendarId) {
      const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
      const writable = calendars.find((c) => c.allowsModifications);
      calendarId = writable?.id;
    }

    // Falls kein beschreibbarer Kalender existiert (z. B. frisches iOS), lokalen anlegen
    if (!calendarId && Platform.OS === 'ios') {
      try {
        const sources = await Calendar.getSourcesAsync();
        const localSource =
          sources.find((s) => s.type === Calendar.SourceType.LOCAL) ?? sources[0];
        if (localSource) {
          const newId = await Calendar.createCalendarAsync({
            title: 'MindVault',
            color: '#7C6CFF',
            entityType: Calendar.EntityTypes.EVENT,
            sourceId: localSource.id,
            source: localSource,
            name: 'MindVault',
            ownerAccount: 'personal',
            accessLevel: Calendar.CalendarAccessLevel.OWNER,
          });
          calendarId = newId;
        }
      } catch (e) {
        console.warn('create local calendar:', e);
      }
    }

    if (!calendarId) {
      return {
        ok: false,
        reason: 'no_calendar',
        message: 'Kein beschreibbarer Kalender gefunden. Bitte iCloud-Kalender aktivieren.',
      };
    }

    const eventId = await Calendar.createEventAsync(calendarId, {
      title,
      startDate: start,
      endDate: end,
      location: location || undefined,
      notes: 'Erstellt mit MindVault',
      alarms: [{ relativeOffset: -30 }],
    });

    return { ok: true, eventId };
  } catch (e: any) {
    console.warn('addEventToDeviceCalendar:', e);
    return { ok: false, reason: 'error', message: e?.message ?? 'Unbekannter Fehler' };
  }
}