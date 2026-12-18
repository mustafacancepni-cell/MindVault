export type ThoughtCategory =
  | 'plan'
  | 'event'
  | 'list'
  | 'reflection'
  | 'food'
  | 'fitness'
  | 'other';

export interface PlanItem {
  id: string;
  title: string;
  detail?: string;
  done?: boolean;
}

export interface ExtractedEvent {
  id: string;
  title: string;
  dateISO: string;
  location?: string;
  reminderMinutesBefore?: number;
  sourceThoughtId?: string;
  calendarEventId?: string;
}

export type ReminderScheduleType = 'daily' | 'weekly' | 'interval' | 'once';

export interface CustomReminder {
  id: string;
  title: string;
  note?: string;
  scheduleType: ReminderScheduleType;
  hour: number;
  minute: number;
  /** 1 = Montag ... 7 = Sonntag (nur bei scheduleType 'weekly') */
  weekday?: number;
  /** Nur bei 'interval': alle X Tage (z. B. 14 für Keratin) */
  intervalDays?: number;
  /** Startdatum für 'once' oder erster Termin bei 'interval' */
  startDateISO?: string;
  lastDoneISO?: string;
  enabled: boolean;
  notificationIds?: string[];
}

export interface Thought {
  id: string;
  text: string;
  aiText?: string;
  tip?: string;
  title?: string;
  category?: ThoughtCategory;
  planItems?: PlanItem[];
  createdAt: string;
}