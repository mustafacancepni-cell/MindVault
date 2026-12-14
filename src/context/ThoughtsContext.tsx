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
import { Thought } from '../types';
import { STORAGE_KEY } from '../constants/theme';

interface ThoughtsContextValue {
  thoughts: Thought[];
  loading: boolean;
  addThought: (thought: Thought) => Promise<void>;
  updateThought: (id: string, updates: Partial<Thought>) => Promise<void>;
  deleteThought: (id: string) => Promise<void>;
}

const ThoughtsContext = createContext<ThoughtsContextValue | null>(null);

export function ThoughtsProvider({ children }: { children: ReactNode }) {
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setThoughts(parsed as Thought[]);
        }
      } catch (e) {
        console.error('Fehler beim Laden der Gedanken:', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (next: Thought[]) => {
    setThoughts(next);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const addThought = useCallback(
    async (thought: Thought) => {
      const trimmed = thought.text.trim();
      if (!trimmed) return;
      const entry: Thought = {
        ...thought,
        id: thought.id || Math.random().toString(36).substring(2, 10),
        text: trimmed,
        createdAt: thought.createdAt || new Date().toISOString(),
      };
      await persist([entry, ...thoughts]);
    },
    [persist, thoughts]
  );

  const updateThought = useCallback(
    async (id: string, updates: Partial<Thought>) => {
      const next = thoughts.map((t) => (t.id === id ? { ...t, ...updates } : t));
      await persist(next);
    },
    [persist, thoughts]
  );

  const deleteThought = useCallback(
    async (id: string) => {
      await persist(thoughts.filter((t) => t.id !== id));
    },
    [persist, thoughts]
  );

  const value = useMemo(
    () => ({ thoughts, loading, addThought, updateThought, deleteThought }),
    [thoughts, loading, addThought, updateThought, deleteThought]
  );

  return <ThoughtsContext.Provider value={value}>{children}</ThoughtsContext.Provider>;
}

export function useThoughts() {
  const ctx = useContext(ThoughtsContext);
  if (!ctx) throw new Error('useThoughts muss innerhalb von ThoughtsProvider verwendet werden');
  return ctx;
}
