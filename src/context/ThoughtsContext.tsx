import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CustomReminder, ExtractedEvent, Thought } from '../types';
import { STORAGE_KEY } from '../constants/theme';
import {
  cancelNotificationIds,
  scheduleCustomReminder,
  scheduleEventReminder,
} from '../utils/notifications';

const EVENTS_KEY = '@mindvault/events_v1';
const REMINDERS_KEY = '@mindvault/reminders_v1';

interface ThoughtsContextValue {
  thoughts: Thought[];
  events: ExtractedEvent[];
  reminders: CustomReminder[];
  loading: boolean;
  addThought: (
    thought: Thought,
    newEvents?: Omit<ExtractedEvent, 'id' | 'sourceThoughtId'>[]
  ) => Promise<void>;
  updateThought: (id: string, updates: Partial<Thought>) => Promise<void>;
  deleteThought: (id: string) => Promise<void>;
  togglePlanItem: (thoughtId: string, itemId: string) => Promise<void>;
  addEvent: (event: Omit<ExtractedEvent, 'id'>) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;
  updateEvent: (id: string, updates: Partial<ExtractedEvent>) => Promise<void>;
  addReminder: (reminder: Omit<CustomReminder, 'id'>) => Promise<void>;
  updateReminder: (id: string, updates: Partial<CustomReminder>) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  markReminderDone: (id: string) => Promise<void>;
}

const ThoughtsContext = createContext<ThoughtsContextValue | null>(null);

export function ThoughtsProvider({ children }: { children: ReactNode }) {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [events, setEvents] = useState<ExtractedEvent[]>([]);
  const [reminders, setReminders] = useState<CustomReminder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rawT, rawE, rawR] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEY),
          AsyncStorage.getItem(EVENTS_KEY),
          AsyncStorage.getItem(REMINDERS_KEY),
        ]);
        if (!cancelled && rawT) {
          const parsed = JSON.parse(rawT);
          if (Array.isArray(parsed)) setThoughts(parsed);
        }
        if (!cancelled && rawE) {
          const parsedE = JSON.parse(rawE);
          if (Array.isArray(parsedE)) setEvents(parsedE);
        }
        if (!cancelled && rawR) {
          const parsedR = JSON.parse(rawR);
          if (Array.isArray(parsedR)) setReminders(parsedR);
        }
      } catch (e) {
        console.error('Laden fehlgeschlagen:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistThoughts = useCallback(async (next: Thought[]) => {
    setThoughts(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const persistEvents = useCallback(async (next: ExtractedEvent[]) => {
    setEvents(next);
    await AsyncStorage.setItem(EVENTS_KEY, JSON.stringify(next));
  }, []);

  const persistReminders = useCallback(async (next: CustomReminder[]) => {
    setReminders(next);
    await AsyncStorage.setItem(REMINDERS_KEY, JSON.stringify(next));
  }, []);

  const addThought = useCallback(
    async (
      thought: Thought,
      newEvents: Omit<ExtractedEvent, 'id' | 'sourceThoughtId'>[] = []
    ) => {
      const trimmed = thought.text.trim();
      if (!trimmed) return;

      const thoughtId = thought.id || Math.random().toString(36).substring(2, 10);
      const entry: Thought = {
        ...thought,
        id: thoughtId,
        text: trimmed,
        createdAt: thought.createdAt || new Date().toISOString(),
      };

      await persistThoughts([entry, ...thoughts]);

      if (newEvents.length > 0) {
        const created: ExtractedEvent[] = newEvents.map((ev) => ({
          ...ev,
          id: Math.random().toString(36).substring(2, 10),
          sourceThoughtId: thoughtId,
        }));
        await persistEvents([...created, ...events]);
        for (const ev of created) {
          scheduleEventReminder(ev.title, ev.dateISO, ev.reminderMinutesBefore ?? 30);
        }
      }
    },
    [persistThoughts, persistEvents, thoughts, events]
  );

  const updateThought = useCallback(
    async (id: string, updates: Partial<Thought>) => {
      const next = thoughts.map((t) => (t.id === id ? { ...t, ...updates } : t));
      await persistThoughts(next);
    },
    [persistThoughts, thoughts]
  );

  const deleteThought = useCallback(
    async (id: string) => {
      await persistThoughts(thoughts.filter((t) => t.id !== id));
      await persistEvents(events.filter((e) => e.sourceThoughtId !== id));
    },
    [persistThoughts, persistEvents, thoughts, events]
  );

  const togglePlanItem = useCallback(
    async (thoughtId: string, itemId: string) => {
      const next = thoughts.map((t) => {
        if (t.id !== thoughtId || !t.planItems) return t;
        return {
          ...t,
          planItems: t.planItems.map((p) =>
            p.id === itemId ? { ...p, done: !p.done } : p
          ),
        };
      });
      await persistThoughts(next);
    },
    [persistThoughts, thoughts]
  );

  const addEvent = useCallback(
    async (event: Omit<ExtractedEvent, 'id'>) => {
      const entry: ExtractedEvent = {
        ...event,
        id: Math.random().toString(36).substring(2, 10),
      };
      await persistEvents([entry, ...events]);
      scheduleEventReminder(entry.title, entry.dateISO, entry.reminderMinutesBefore ?? 30);
    },
    [persistEvents, events]
  );

  const updateEvent = useCallback(
    async (id: string, updates: Partial<ExtractedEvent>) => {
      const next = events.map((e) => (e.id === id ? { ...e, ...updates } : e));
      await persistEvents(next);
    },
    [persistEvents, events]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      await persistEvents(events.filter((e) => e.id !== id));
    },
    [persistEvents, events]
  );

  const addReminder = useCallback(
    async (data: Omit<CustomReminder, 'id'>) => {
      const id = Math.random().toString(36).substring(2, 10);
      const reminder: CustomReminder = { ...data, id };
      const notificationIds = reminder.enabled
        ? await scheduleCustomReminder(reminder)
        : [];
      const withIds: CustomReminder = { ...reminder, notificationIds };
      await persistReminders([withIds, ...reminders]);
    },
    [persistReminders, reminders]
  );

  const updateReminder = useCallback(
    async (id: string, updates: Partial<CustomReminder>) => {
      const existing = reminders.find((r) => r.id === id);
      if (!existing) return;

      const merged: CustomReminder = { ...existing, ...updates };
      await cancelNotificationIds(existing.notificationIds);

      const notificationIds = merged.enabled
        ? await scheduleCustomReminder(merged)
        : [];

      const finalReminder: CustomReminder = {
        ...merged,
        notificationIds,
      };

      const next = reminders.map((r) => (r.id === id ? finalReminder : r));
      await persistReminders(next);
    },
    [persistReminders, reminders]
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      const existing = reminders.find((r) => r.id === id);
      if (existing) await cancelNotificationIds(existing.notificationIds);
      await persistReminders(reminders.filter((r) => r.id !== id));
    },
    [persistReminders, reminders]
  );

  const markReminderDone = useCallback(
    async (id: string) => {
      const existing = reminders.find((r) => r.id === id);
      if (!existing) return;

      const nowISO = new Date().toISOString();
      await cancelNotificationIds(existing.notificationIds);

      if (existing.scheduleType === 'once') {
        const next = reminders.map((r) =>
          r.id === id
            ? { ...r, lastDoneISO: nowISO, enabled: false, notificationIds: [] }
            : r
        );
        await persistReminders(next);
        return;
      }

      const updated: CustomReminder = {
        ...existing,
        lastDoneISO: nowISO,
        notificationIds: [],
      };

      if (updated.enabled) {
        updated.notificationIds = await scheduleCustomReminder(updated);
      }

      const next = reminders.map((r) => (r.id === id ? updated : r));
      await persistReminders(next);
    },
    [persistReminders, reminders]
  );

  const value = useMemo(
    () => ({
      thoughts,
      events,
      reminders,
      loading,
      addThought,
      updateThought,
      deleteThought,
      togglePlanItem,
      addEvent,
      deleteEvent,
      updateEvent,
      addReminder,
      updateReminder,
      deleteReminder,
      markReminderDone,
    }),
    [
      thoughts,
      events,
      reminders,
      loading,
      addThought,
      updateThought,
      deleteThought,
      togglePlanItem,
      addEvent,
      deleteEvent,
      updateEvent,
      addReminder,
      updateReminder,
      deleteReminder,
      markReminderDone,
    ]
  );

  return <ThoughtsContext.Provider value={value}>{children}</ThoughtsContext.Provider>;
}

export function useThoughts() {
  const ctx = useContext(ThoughtsContext);
  if (!ctx) throw new Error('useThoughts muss innerhalb von ThoughtsProvider verwendet werden');
  return ctx;
}