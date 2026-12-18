import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../constants/theme';
import { PlanItem } from '../types';
import { hapticSelection } from '../utils/haptics';

interface PlanChecklistProps {
  items: PlanItem[];
  onToggle: (itemId: string) => void;
}

export function PlanChecklist({ items, onToggle }: PlanChecklistProps) {
  const doneCount = items.filter((i) => i.done).length;
  const percent = items.length ? Math.round((doneCount / items.length) * 100) : 0;

  return (
    <View style={styles.box}>
      <View style={styles.headerRow}>
        <Text style={styles.header}>📋 PLAN</Text>
        <Text style={styles.counter}>
          {doneCount}/{items.length} erledigt
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>

      {items.map((item) => (
        <Pressable
          key={item.id}
          style={styles.row}
          onPress={() => {
            hapticSelection();
            onToggle(item.id);
          }}
        >
          <Text style={styles.check}>{item.done ? '✅' : '⬜️'}</Text>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, item.done && styles.titleDone]}>{item.title}</Text>
            {item.detail ? <Text style={styles.detail}>{item.detail}</Text> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: 10,
    backgroundColor: 'rgba(124,108,255,0.08)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(124,108,255,0.28)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  header: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  counter: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  track: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginBottom: 10,
  },
  fill: {
    height: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
  },
  check: { fontSize: 17, marginTop: -1 },
  title: { color: COLORS.text, fontSize: 14, fontWeight: '600', lineHeight: 20 },
  titleDone: { textDecorationLine: 'line-through', opacity: 0.5 },
  detail: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2, lineHeight: 17 },
});