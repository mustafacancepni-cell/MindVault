import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useThoughts } from '../context/ThoughtsContext';
import { GlassCard } from '../components/GlassCard';
import { BottomSheet } from '../components/BottomSheet';
import { COLORS } from '../constants/theme';
import {
  hapticImpact,
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from '../utils/haptics';

const GOALS_KEY = '@mindvault/goals_v1';

interface Goals {
  total: number;
  weekly: number;
  monthly: number;
}

const DEFAULT_GOALS: Goals = { total: 30, weekly: 10, monthly: 30 };
const PRESETS = [10, 20, 30, 50, 100];

function dayKey(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export default function ZieleScreen() {
  const router = useRouter();
  const { thoughts } = useThoughts();
  const [goals, setGoals] = useState<Goals>(DEFAULT_GOALS);
  const [editingGoal, setEditingGoal] = useState<keyof Goals | null>(null);
  const [draftValue, setDraftValue] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(GOALS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setGoals({
            total: parsed.total ?? DEFAULT_GOALS.total,
            weekly: parsed.weekly ?? DEFAULT_GOALS.weekly,
            monthly: parsed.monthly ?? DEFAULT_GOALS.monthly,
          });
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  const saveGoals = useCallback(async (next: Goals) => {
    setGoals(next);
    try {
      await AsyncStorage.setItem(GOALS_KEY, JSON.stringify(next));
    } catch (e) {
      console.error(e);
    }
  }, []);

  const stats = useMemo(() => {
    const total = thoughts.length;
    const now = Date.now();

    const thisWeek = thoughts.filter(
      (t) => now - new Date(t.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000
    ).length;

    const thisMonth = thoughts.filter(
      (t) => now - new Date(t.createdAt).getTime() < 30 * 24 * 60 * 60 * 1000
    ).length;

    const byDay = new Map<string, number>();
    thoughts.forEach((t) => {
      const key = dayKey(new Date(t.createdAt));
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    });

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 365; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      if (byDay.has(dayKey(d))) streak += 1;
      else break;
    }

    const last7 = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const key = dayKey(d);
      return {
        key,
        label: d.toLocaleDateString('de-DE', { weekday: 'short' }),
        count: byDay.get(key) ?? 0,
      };
    });

    let planTotal = 0;
    let planDone = 0;
    thoughts.forEach((t) => {
      if (!t.planItems) return;
      planTotal += t.planItems.length;
      planDone += t.planItems.filter((p) => p.done).length;
    });

    return {
      total,
      thisWeek,
      thisMonth,
      streak,
      last7,
      planTotal,
      planDone,
      planOpen: planTotal - planDone,
    };
  }, [thoughts]);

  const progress = Math.min(1, stats.total / Math.max(goals.total, 1));
  const planPercent = stats.planTotal
    ? Math.round((stats.planDone / stats.planTotal) * 100)
    : 0;
  const maxDay = Math.max(1, ...stats.last7.map((d) => d.count));

  const badges = [
    { id: 'first', label: '🌱 Erster Gedanke', unlocked: stats.total >= 1 },
    { id: 'plan', label: '📋 Erster Plan erstellt', unlocked: stats.planTotal >= 1 },
    { id: 'streak3', label: '🔥 3 Tage in Folge', unlocked: stats.streak >= 3 },
    { id: 'done3', label: '✅ 3 Schritte erledigt', unlocked: stats.planDone >= 3 },
    { id: 'goal', label: '🎯 Ziel erreicht', unlocked: stats.total >= goals.total },
  ];

  const openGoalEditor = (key: keyof Goals) => {
    hapticImpact();
    setEditingGoal(key);
    setDraftValue(String(goals[key]));
  };

  const applyGoal = () => {
    if (!editingGoal) return;
    const parsed = parseInt(draftValue.replace(/[^0-9]/g, ''), 10);
    if (!parsed || parsed < 1 || parsed > 999) {
      hapticWarning();
      return;
    }
    saveGoals({ ...goals, [editingGoal]: parsed });
    hapticSuccess();
    setEditingGoal(null);
  };

  const handleOpenPlansPress = () => {
    hapticImpact();
    if (stats.planOpen > 0) {
      router.push({ pathname: '/', params: { filter: 'openPlans', t: String(Date.now()) } });
    } else if (stats.planTotal > 0 && stats.planOpen === 0) {
      router.push({ pathname: '/', params: { filter: 'withPlan', t: String(Date.now()) } });
    } else {
      router.push('/neu');
    }
  };

  const goalTitle =
    editingGoal === 'total'
      ? 'Gesamtziel'
      : editingGoal === 'weekly'
      ? 'Wochenziel'
      : 'Monatsziel';

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Deine Fortschritte</Text>
      <Text style={styles.subtitle}>Kleine Schritte, jeden Tag ein Gedanke.</Text>

      <GlassCard style={styles.card} onPress={() => openGoalEditor('total')}>
        <View style={styles.cardHeader}>
          <Text style={styles.label}>Ziel: {goals.total} Gedanken</Text>
          <Text style={styles.editHint}>✎ Bearbeiten</Text>
        </View>
        <Text style={styles.bigValue}>
          {stats.total} <Text style={styles.bigUnit}>/ {goals.total}</Text>
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <Text style={styles.progressText}>{Math.round(progress * 100)}% erreicht</Text>
      </GlassCard>

      <View style={styles.grid}>
        <GlassCard style={styles.gridCard} onPress={() => hapticSelection()}>
          <Text style={styles.gridValue}>{stats.streak}</Text>
          <Text style={styles.gridLabel}>Tage in Folge</Text>
        </GlassCard>

        <GlassCard style={styles.gridCard} onPress={() => openGoalEditor('weekly')}>
          <Text style={styles.gridValue}>{stats.thisWeek}</Text>
          <Text style={styles.gridLabel}>Diese Woche</Text>
          <Text style={styles.gridSub}>Ziel: {goals.weekly}</Text>
        </GlassCard>

        <GlassCard style={styles.gridCard} onPress={() => openGoalEditor('monthly')}>
          <Text style={styles.gridValue}>{stats.thisMonth}</Text>
          <Text style={styles.gridLabel}>Diesen Monat</Text>
          <Text style={styles.gridSub}>Ziel: {goals.monthly}</Text>
        </GlassCard>
      </View>

      <GlassCard style={styles.sectionCard} onPress={handleOpenPlansPress}>
        <View style={styles.cardHeader}>
          <Text style={styles.sectionTitle}>Plan-Fortschritt</Text>
          <Text style={styles.editHint}>
            {stats.planOpen > 0
              ? `Noch ${stats.planOpen} offen →`
              : stats.planTotal > 0
              ? 'Alles erledigt 🎉'
              : 'Plan erstellen →'}
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${planPercent}%` }]} />
        </View>
        <Text style={styles.progressText}>
          {stats.planTotal
            ? `${stats.planDone}/${stats.planTotal} erledigt · Tippe hier, um offene Schritte auf Home abzuhaken.`
            : 'Noch keine Listenpunkte. Tippe hier, um auf „Neu“ einen Plan zu erstellen.'}
        </Text>
      </GlassCard>

      <GlassCard style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Letzte 7 Tage</Text>
        <View style={styles.chartRow}>
          {stats.last7.map((d) => {
            const height = Math.max(6, (d.count / maxDay) * 84);
            return (
              <View key={d.key} style={styles.chartCol}>
                <Text style={styles.chartCount}>{d.count}</Text>
                <View style={[styles.chartBar, { height }]} />
                <Text style={styles.chartLabel}>{d.label}</Text>
              </View>
            );
          })}
        </View>
      </GlassCard>

      <GlassCard style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>Meilensteine</Text>
        <View style={styles.badgeWrap}>
          {badges.map((b) => (
            <View key={b.id} style={[styles.badge, !b.unlocked && styles.badgeLocked]}>
              <Text style={[styles.badgeText, !b.unlocked && styles.badgeTextLocked]}>
                {b.label}
              </Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <GlassCard style={styles.tipCard}>
        <Text style={styles.tipTitle}>💡 Tipp</Text>
        <Text style={styles.tipText}>
          Tippe auf Gesamt-, Wochen- oder Monatsziel, um die Zahlen persönlich anzupassen.
        </Text>
      </GlassCard>

      <BottomSheet
        visible={Boolean(editingGoal)}
        onClose={() => setEditingGoal(null)}
        dragAnywhere
        sheetStyle={styles.sheet}
      >
        <Text style={styles.modalTitle}>{goalTitle} anpassen</Text>

        <TextInput
          value={draftValue}
          onChangeText={setDraftValue}
          keyboardType="number-pad"
          style={styles.modalInput}
          placeholder="Eigene Zahl"
          placeholderTextColor={COLORS.textSecondary}
        />

        <View style={styles.presetRow}>
          {PRESETS.map((p) => {
            const active = draftValue === String(p);
            return (
              <Pressable
                key={p}
                onPress={() => {
                  hapticSelection();
                  setDraftValue(String(p));
                }}
                style={[styles.presetChip, active && styles.presetChipActive]}
              >
                <Text style={[styles.presetText, active && styles.presetTextActive]}>
                  {p}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.modalActions}>
          <Pressable
            style={[styles.modalBtn, styles.cancelBtn]}
            onPress={() => setEditingGoal(null)}
          >
            <Text style={styles.cancelText}>Abbrechen</Text>
          </Pressable>
          <Pressable style={[styles.modalBtn, styles.saveBtn]} onPress={applyGoal}>
            <Text style={styles.saveText}>Speichern</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 8, paddingBottom: 32 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 6, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, marginBottom: 18 },
  card: { marginBottom: 14 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  editHint: { fontSize: 12, fontWeight: '700', color: COLORS.accent },
  bigValue: { fontSize: 42, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  bigUnit: { fontSize: 20, color: COLORS.textSecondary },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: { height: '100%', backgroundColor: COLORS.accent, borderRadius: 5 },
  progressText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  grid: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  gridCard: { flex: 1 },
  gridValue: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  gridLabel: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  gridSub: { fontSize: 11, color: COLORS.accent, fontWeight: '700', marginTop: 4 },
  sectionCard: { marginBottom: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  chartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 128,
  },
  chartCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  chartCount: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 4 },
  chartBar: { width: 18, borderRadius: 6, backgroundColor: COLORS.accent, marginBottom: 6 },
  chartLabel: { fontSize: 11, color: COLORS.textSecondary },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badgeLocked: { opacity: 0.35 },
  badgeText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  badgeTextLocked: { color: COLORS.textSecondary },
  tipCard: { marginBottom: 8 },
  tipTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  tipText: { fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  sheet: {
    padding: 20,
    paddingTop: 0,
    paddingBottom: 32,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 14 },
  modalInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  presetRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 16 },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  presetChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  presetText: { color: COLORS.textSecondary, fontWeight: '700' },
  presetTextActive: { color: '#fff' },
  modalActions: { flexDirection: 'row', gap: 8 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  cancelBtn: { backgroundColor: 'rgba(255,255,255,0.08)' },
  cancelText: { color: COLORS.text, fontWeight: '600' },
  saveBtn: { backgroundColor: COLORS.accent },
  saveText: { color: '#fff', fontWeight: '800' },
});