import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useThoughts } from '../context/ThoughtsContext';
import { GlassCard } from '../components/GlassCard';
import { COLORS } from '../constants/theme';
import { Thought } from '../types';

export default function IndexScreen() {
  const { thoughts, loading } = useThoughts();

  const renderItem = ({ item }: { item: Thought }) => (
    <GlassCard style={styles.card}>
      <Text style={styles.text}>{item.text}</Text>
      {item.aiText ? <Text style={styles.aiText}>{item.aiText}</Text> : null}
      {item.tip ? <Text style={styles.tip}>Tipp: {item.tip}</Text> : null}
      <Text style={styles.date}>
        {new Date(item.createdAt).toLocaleDateString('de-DE', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}
      </Text>
    </GlassCard>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Lade Gedanken...</Text>
      </View>
    );
  }

  if (thoughts.length === 0) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyIcon}>
          <Text style={styles.emptyIconText}>🧠</Text>
        </View>
        <Text style={styles.emptyTitle}>Noch keine Gedanken</Text>
        <Text style={styles.emptyHint}>Wechsle zum Tab „Neu“ und speichere deinen ersten Gedanken.</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={thoughts}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyIconText: { fontSize: 40 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  emptyHint: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22 },
  listContent: { paddingVertical: 8, gap: 14, paddingBottom: 24 },
  muted: { color: COLORS.textSecondary, fontSize: 15 },
  card: { marginBottom: 4 },
  text: { fontSize: 16, lineHeight: 23, color: COLORS.text, marginBottom: 8 },
  aiText: { fontSize: 14, lineHeight: 20, color: COLORS.textSecondary, marginBottom: 6 },
  tip: { fontSize: 13, lineHeight: 19, color: COLORS.accent2, fontStyle: 'italic', marginBottom: 8 },
  date: { fontSize: 12, color: COLORS.textSecondary },
});
