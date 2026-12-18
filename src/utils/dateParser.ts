const WEEKDAYS: Record<string, number> = {
  montag: 1,
  mo: 1,
  dienstag: 2,
  di: 2,
  mittwoch: 3,
  mi: 3,
  donnerstag: 4,
  do: 4,
  freitag: 5,
  fr: 5,
  samstag: 6,
  sa: 6,
  sonntag: 7,
  so: 7,
};

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatGermanDate(d: Date) {
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function formatGermanTime(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatGermanDateTime(d: Date) {
  return `${formatGermanDate(d)}, ${formatGermanTime(d)} Uhr`;
}

export function formatGermanShort(d: Date) {
  return d.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function applyTime(text: string): { hour: number; minute: number } | null {
  const withMinutes = text.match(/(?:^|\s|um\s+)(\d{1,2})(?::|\.)\s*(\d{2})(?:\s*uhr)?\b/i);
  if (withMinutes) {
    const h = parseInt(withMinutes[1], 10);
    const m = parseInt(withMinutes[2], 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return { hour: h, minute: m };
  }

  const uhrMinutes = text.match(/(\d{1,2})\s*uhr\s*(\d{2})\b/i);
  if (uhrMinutes) {
    const h = parseInt(uhrMinutes[1], 10);
    const m = parseInt(uhrMinutes[2], 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return { hour: h, minute: m };
  }

  const hourOnly = text.match(/(?:^|\s|um\s+)(\d{1,2})\s*(?:uhr)?\b/i);
  if (hourOnly) {
    const h = parseInt(hourOnly[1], 10);
    if (h >= 0 && h <= 23) return { hour: h, minute: 0 };
  }

  return null;
}

export function parseGermanDateTime(input: string, now: Date = new Date()): Date | null {
  const original = input.trim();
  if (!original) return null;

  const text = original.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  const lower = text.toLowerCase();

  const time = applyTime(text);
  const hour = time?.hour ?? 9;
  const minute = time?.minute ?? 0;

  const isoMatch = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = parseInt(isoMatch[1], 10);
    const mo = parseInt(isoMatch[2], 10);
    const da = parseInt(isoMatch[3], 10);
    const d = new Date(y, mo - 1, da, hour, minute, 0, 0);
    if (d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === da) return d;
    return null;
  }

  const deMatch = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{2,4})?/);
  if (deMatch) {
    const da = parseInt(deMatch[1], 10);
    const mo = parseInt(deMatch[2], 10);
    let y = deMatch[3] ? parseInt(deMatch[3], 10) : now.getFullYear();
    if (y < 100) y += 2000;

    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      let d = new Date(y, mo - 1, da, hour, minute, 0, 0);
      if (d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === da) {
        if (!deMatch[3] && d.getTime() < now.getTime() - 24 * 60 * 60 * 1000) {
          d = new Date(y + 1, mo - 1, da, hour, minute, 0, 0);
        }
        return d;
      }
    }
    return null;
  }

  const base = new Date(now);
  base.setHours(hour, minute, 0, 0);

  if (/\bheute\b/.test(lower)) {
    return base.getTime() >= now.getTime() ? base : new Date(base.getTime() + 24 * 60 * 60 * 1000);
  }
  if (/\bübermorgen\b|\buebermorgen\b/.test(lower)) {
    base.setDate(base.getDate() + 2);
    return base;
  }
  if (/\bmorgen\b/.test(lower)) {
    base.setDate(base.getDate() + 1);
    return base;
  }

  const inDays = lower.match(/\bin\s+(\d{1,3})\s*(tag|tagen|tage|woche|wochen)\b/);
  if (inDays) {
    const amount = parseInt(inDays[1], 10);
    const unit = inDays[2];
    const days = unit.startsWith('woche') ? amount * 7 : amount;
    base.setDate(base.getDate() + days);
    return base;
  }

  for (const [key, weekday] of Object.entries(WEEKDAYS)) {
    const re = new RegExp(`\\b${key}\\b`, 'i');
    if (re.test(lower)) {
      const current = now.getDay() === 0 ? 7 : now.getDay();
      let diff = weekday - current;
      if (diff < 0) diff += 7;
      if (diff === 0 && base.getTime() < now.getTime()) diff = 7;
      base.setDate(base.getDate() + diff);
      return base;
    }
  }

  if (time) {
    return base.getTime() >= now.getTime()
      ? base
      : new Date(base.getTime() + 24 * 60 * 60 * 1000);
  }

  return null;
}

export function getNextReminderDate(reminder: {
  scheduleType: 'daily' | 'weekly' | 'interval' | 'once';
  hour: number;
  minute: number;
  weekday?: number;
  intervalDays?: number;
  startDateISO?: string;
  lastDoneISO?: string;
}): Date | null {
  const now = new Date();
  const lastDone = reminder.lastDoneISO ? new Date(reminder.lastDoneISO) : null;
  const doneToday = Boolean(lastDone && !Number.isNaN(lastDone.getTime()) && isSameDay(lastDone, now));

  if (reminder.scheduleType === 'daily') {
    const d = new Date(now);
    d.setHours(reminder.hour, reminder.minute, 0, 0);
    if (doneToday) {
      d.setDate(d.getDate() + 1);
    } else if (d.getTime() <= now.getTime()) {
      d.setDate(d.getDate() + 1);
    }
    return d;
  }

  if (reminder.scheduleType === 'weekly') {
    const target = reminder.weekday ?? 1;
    const current = now.getDay() === 0 ? 7 : now.getDay();
    let diff = target - current;
    const d = new Date(now);
    d.setHours(reminder.hour, reminder.minute, 0, 0);
    if (diff < 0 || (diff === 0 && d.getTime() <= now.getTime())) diff += 7;
    d.setDate(d.getDate() + diff);

    if (lastDone && !Number.isNaN(lastDone.getTime()) && isSameDay(d, lastDone)) {
      d.setDate(d.getDate() + 7);
    }
    return d;
  }

  if (reminder.scheduleType === 'once') {
    if (!reminder.startDateISO) return null;
    const d = new Date(reminder.startDateISO);
    if (Number.isNaN(d.getTime())) return null;
    d.setHours(reminder.hour, reminder.minute, 0, 0);
    return d;
  }

  if (reminder.scheduleType === 'interval') {
    const interval = Math.max(1, reminder.intervalDays ?? 14);
    let d: Date;
    if (reminder.lastDoneISO) {
      d = new Date(reminder.lastDoneISO);
      d.setDate(d.getDate() + interval);
    } else if (reminder.startDateISO) {
      d = new Date(reminder.startDateISO);
    } else {
      d = new Date(now);
    }
    d.setHours(reminder.hour, reminder.minute, 0, 0);
    while (d.getTime() <= now.getTime()) {
      d.setDate(d.getDate() + interval);
    }
    return d;
  }

  return null;
}