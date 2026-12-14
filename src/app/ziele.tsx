import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useThoughts } from '../context/ThoughtsContext';
import { GlassCard } from '../components/GlassCard';
import { COLORS } from '../constants/theme';

export default function ZieleScreen() {
  const { thoughts } = useThoughts();

  const stats = useMemo(() => {
    const total = thoughts.length;
    const thisWeek = thoughts.filter(
      (t) => Date.now() - new Date(t.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000
    ).length;
    const thisMonth = thoughts.filter(
      (t) => Date.now() - new Date(t.createdAt).getTime() < 30 * 24 * 60 * 60 * 1000
    ).length;

    const byDay = new Map<string, number>();
    thoughts.forEach((t) => {
      const d = new Date(t.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
    });

    let streak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 365; i++) {
      const day = new Date(today);
      day.setDate(day.getDate() - i);
      const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
      if (byDay.has(key)) streak += 1;
      else break;
    }

    return { total, thisWeek, thisMonth, streak };
  }, [thoughts]);

  const goal = 30;
  const progress = Math.min(1, stats.total / Math.max(goal, 1));

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Deine Fortschritte</Text>
      <Text style={styles.subtitle}>Kleine Schritte, jeden Tag ein Gedanke.</Text>

      <GlassCard style={styles.card}>
        <Text style={styles.label}>Ziel: 30 Gedanken</Text>
        <Text style={styles.bigValue}>
          {stats.total} <Text style={styles.bigUnit}>/ {goal}</Text>
        </Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <Text style={styles.progressText}>{Math.round(progress * 100)}% erreicht</Text>
      </GlassCard>

      <View style={styles.grid}>
        <GlassCard style={styles.gridCard}>
          <Text style={styles.gridValue}>{stats.streak}</Text>
          <Text style={styles.gridLabel}>Tage in Folge</Text>
        </GlassCard>
        <GlassCard style={styles.gridCard}>
          <Text style={styles.gridValue}>{stats.thisWeek}</Text>
          <Text style={styles.gridLabel}>Diese Woche</Text>
        </GlassCard>
        <GlassCard style={styles.gridCard}>
          <Text style={styles.gridValue}>{stats.thisMonth}</Text>
          <Text style={styles.gridLabel}>Diesen Monat</Text>
        </GlassCard>
      </View>

      <GlassCard style={styles.tipCard}>
        <Text style={styles.tipTitle}>💡 Tipp</Text>
        <Text style={styles.tipText}>
          Schreibe morgens einen Gedanken auf – so baust du eine Routine auf und verfolgst deine
          Entwicklung über die Zeit.
        </Text>
      </GlassCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 8, paddingBottom: 28 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 8, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, color: COLORS.textSecondary, marginBottom: 20 },
  card: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  bigValue: { fontSize: 42, fontWeight: '800', color: COLORS.text, marginBottom: 14 },
  bigUnit: { fontSize: 20, color: COLORS.textSecondary },
  progressTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: { height: '100%', backgroundColor: COLORS.accent, borderRadius: 5 },
  progressText: { fontSize: 13, color: COLORS.textSecondary },
  grid: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  gridCard: { flex: 1 },
  gridValue: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 4 },
  gridLabel: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 17 },
  tipCard: { marginBottom: 8 },
  tipTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  tipText: { fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
});
