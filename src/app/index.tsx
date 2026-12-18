import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useThoughts } from '../context/ThoughtsContext';
import { GlassCard } from '../components/GlassCard';
import { BottomSheet } from '../components/BottomSheet';
import { PlanChecklist } from '../components/PlanChecklist';
import { COLORS } from '../constants/theme';
import { Thought } from '../types';
import {
  hapticImpact,
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from '../utils/haptics';

function cleanMarkdown(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/\*\*/g, '').replace(/\*/g, '').trim();
}

type FilterMode = 'all' | 'openPlans' | 'withPlan' | 'withEvent' | 'thisWeek';

export default function IndexScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string; t?: string }>();

  const {
    thoughts,
    events,
    loading,
    updateThought,
    deleteThought,
    togglePlanItem,
  } = useThoughts();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Thought | null>(null);
  const [editText, setEditText] = useState('');
  const [editTip, setEditTip] = useState('');

  useEffect(() => {
    if (params.filter === 'openPlans') {
      setFilter('openPlans');
    } else if (params.filter === 'withPlan') {
      setFilter('withPlan');
    }
  }, [params.filter, params.t]);

  const eventsByThought = useMemo(() => {
    const map = new Map<string, typeof events>();
    for (const ev of events) {
      if (!ev.sourceThoughtId) continue;
      const arr = map.get(ev.sourceThoughtId) ?? [];
      arr.push(ev);
      map.set(ev.sourceThoughtId, arr);
    }
    return map;
  }, [events]);

  useEffect(() => {
    if (filter !== 'openPlans') return;
    const next: Record<string, boolean> = {};
    thoughts.forEach((t) => {
      if (t.planItems?.some((p) => !p.done)) {
        next[t.id] = true;
      }
    });
    setExpandedIds((prev) => ({ ...prev, ...next }));
  }, [filter, thoughts]);

  const filteredThoughts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    return thoughts.filter((item) => {
      const planText = (item.planItems ?? []).map((p) => p.title).join(' ');
      const matchesQuery =
        !q ||
        item.text.toLowerCase().includes(q) ||
        (item.title ?? '').toLowerCase().includes(q) ||
        (item.aiText ?? '').toLowerCase().includes(q) ||
        (item.tip ?? '').toLowerCase().includes(q) ||
        planText.toLowerCase().includes(q);

      const linkedEvents = eventsByThought.get(item.id) ?? [];

      const matchesFilter =
        filter === 'all'
          ? true
          : filter === 'openPlans'
          ? Boolean(item.planItems?.some((p) => !p.done))
          : filter === 'withPlan'
          ? Boolean(item.planItems && item.planItems.length > 0)
          : filter === 'withEvent'
          ? linkedEvents.length > 0
          : new Date(item.createdAt).getTime() >= weekAgo;

      return matchesQuery && matchesFilter;
    });
  }, [thoughts, eventsByThought, query, filter]);

  const toggleExpand = (id: string) => {
    hapticSelection();
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openEditor = (item: Thought) => {
    hapticImpact();
    setEditing(item);
    setEditText(item.text);
    setEditTip(item.tip ?? '');
  };

  const saveEdit = async () => {
    if (!editing) return;
    const trimmed = editText.trim();
    if (!trimmed) {
      hapticWarning();
      return;
    }
    await updateThought(editing.id, {
      text: trimmed,
      tip: editTip.trim() || undefined,
    });
    hapticSuccess();
    setEditing(null);
  };

  const confirmDelete = (item: Thought) => {
    hapticWarning();
    Alert.alert('Gedanken löschen?', 'Auch verknüpfte Termine werden entfernt.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: async () => {
          await deleteThought(item.id);
          hapticSuccess();
          setEditing(null);
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: Thought }) => {
    const perspektive = cleanMarkdown(item.aiText);
    const tipp = cleanMarkdown(item.tip);
    const hasOpen = Boolean(item.planItems?.some((p) => !p.done));
    const openCount = item.planItems?.filter((p) => !p.done).length ?? 0;
    const expanded =
      Boolean(expandedIds[item.id]) || (filter === 'openPlans' && hasOpen);
    const linkedEvents = eventsByThought.get(item.id) ?? [];
    const longText = item.text.length > 110;

    return (
      <GlassCard
        style={[styles.card, filter === 'openPlans' && hasOpen && styles.cardHighlight]}
        onPress={() => toggleExpand(item.id)}
        onLongPress={() => openEditor(item)}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            {item.title ? <Text style={styles.cardTitle}>{item.title}</Text> : null}
            <Text style={styles.date}>
              {new Date(item.createdAt).toLocaleDateString('de-DE', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
          {openCount > 0 ? (
            <View style={styles.openBadge}>
              <Text style={styles.openBadgeText}>{openCount} offen</Text>
            </View>
          ) : null}
          <Pressable hitSlop={10} onPress={() => openEditor(item)} style={styles.moreButton}>
            <Text style={styles.moreText}>⋯</Text>
          </Pressable>
        </View>

        <Text style={styles.text} numberOfLines={expanded ? undefined : 4}>
          {item.text}
        </Text>

        {longText && !expanded ? (
          <Text style={styles.expandHint}>Tippen zum Aufklappen</Text>
        ) : null}

        {perspektive ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel}>PERSPEKTIVE</Text>
            <Text style={styles.aiText} numberOfLines={expanded ? undefined : 4}>
              {perspektive}
            </Text>
          </View>
        ) : null}

        {item.planItems && item.planItems.length > 0 ? (
          <PlanChecklist
            items={item.planItems}
            onToggle={(itemId) => togglePlanItem(item.id, itemId)}
          />
        ) : null}

        {tipp ? (
          <View style={styles.tipBox}>
            <Text style={styles.tipLabel}>💡 Tipp</Text>
            <Text style={styles.tipText}>{tipp}</Text>
          </View>
        ) : null}

        {linkedEvents.length > 0 ? (
          <View style={styles.eventBadge}>
            <Text style={styles.eventBadgeText}>
              📅{' '}
              {linkedEvents.length === 1
                ? linkedEvents[0].title
                : `${linkedEvents.length} Termine`}{' '}
              erkannt
            </Text>
          </View>
        ) : null}
      </GlassCard>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Lade Gedanken...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlatList
        data={filteredThoughts}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Gedanken, Pläne & Termine durchsuchen..."
              placeholderTextColor={COLORS.textSecondary}
              style={styles.searchInput}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {(
                [
                  { key: 'all', label: 'Alle' },
                  { key: 'openPlans', label: 'Offene Schritte' },
                  { key: 'withPlan', label: 'Mit Plan' },
                  { key: 'withEvent', label: 'Mit Termin' },
                  { key: 'thisWeek', label: 'Diese Woche' },
                ] as const
              ).map((chip) => {
                const active = filter === chip.key;
                return (
                  <Pressable
                    key={chip.key}
                    onPress={() => {
                      hapticSelection();
                      setFilter(chip.key);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {chip.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          thoughts.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Text style={styles.emptyIconText}>🧠</Text>
              </View>
              <Text style={styles.emptyTitle}>Noch keine Gedanken</Text>
              <Text style={styles.emptyHint}>
                Plane eine Mahlzeit, ein Workout oder einen Termin – die KI macht daraus eine Liste.
              </Text>
              <Pressable
                style={styles.ctaButton}
                onPress={() => {
                  hapticImpact();
                  router.push('/neu');
                }}
              >
                <Text style={styles.ctaButtonText}>+ Ersten Plan erstellen</Text>
              </Pressable>
            </View>
          ) : filter === 'openPlans' ? (
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>Alles erledigt 🎉</Text>
              <Text style={styles.emptyHint}>Keine offenen Listenpunkte mehr.</Text>
            </View>
          ) : (
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>Keine Treffer</Text>
              <Text style={styles.emptyHint}>Passe Suche oder Filter an.</Text>
            </View>
          )
        }
      />

      <BottomSheet
        visible={Boolean(editing)}
        onClose={() => setEditing(null)}
        dragAnywhere
        sheetStyle={styles.modalSheet}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ width: '100%' }}
        >
          <Text style={styles.modalTitle}>Gedanken bearbeiten</Text>

          <Text style={styles.inputLabel}>Gedanke</Text>
          <TextInput
            value={editText}
            onChangeText={setEditText}
            multiline
            style={[styles.modalInput, { minHeight: 90 }]}
            placeholder="Dein Gedanke..."
            placeholderTextColor={COLORS.textSecondary}
          />

          <Text style={styles.inputLabel}>Tipp (optional)</Text>
          <TextInput
            value={editTip}
            onChangeText={setEditTip}
            multiline
            style={[styles.modalInput, { minHeight: 70 }]}
            placeholder="Persönlicher Tipp..."
            placeholderTextColor={COLORS.textSecondary}
          />

          <View style={styles.modalActions}>
            {editing ? (
              <Pressable
                style={[styles.modalButton, styles.deleteButton]}
                onPress={() => confirmDelete(editing)}
              >
                <Text style={styles.deleteButtonText}>Löschen</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => setEditing(null)}
            >
              <Text style={styles.cancelButtonText}>Abbrechen</Text>
            </Pressable>
            <Pressable style={[styles.modalButton, styles.saveButton]} onPress={saveEdit}>
              <Text style={styles.saveButtonText}>Speichern</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingTop: 4, paddingBottom: 12 },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 15,
    marginBottom: 12,
  },
  chipsRow: { gap: 8, paddingBottom: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 48,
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
  emptyHint: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
  },
  ctaButton: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  ctaButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  listContent: { paddingVertical: 8, gap: 14, paddingBottom: 36 },
  muted: { color: COLORS.textSecondary, fontSize: 15 },
  card: { marginBottom: 4 },
  cardHighlight: {
    borderColor: 'rgba(124,108,255,0.65)',
    backgroundColor: 'rgba(124,108,255,0.08)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 2 },
  date: { fontSize: 12, color: COLORS.textSecondary },
  openBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(248,113,113,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.5)',
  },
  openBadgeText: { color: '#FCA5A5', fontSize: 11, fontWeight: '800' },
  moreButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  moreText: { color: COLORS.text, fontSize: 18, fontWeight: '700', marginTop: -4 },
  text: { fontSize: 16, lineHeight: 23, color: COLORS.text, marginBottom: 8 },
  expandHint: { fontSize: 12, color: COLORS.accent, marginBottom: 8, fontWeight: '600' },
  section: { marginTop: 4, marginBottom: 10 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.accent,
    marginBottom: 4,
  },
  aiText: { fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  tipBox: {
    marginTop: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent2,
    borderRadius: 10,
    padding: 10,
  },
  tipLabel: { fontSize: 12, fontWeight: '700', color: COLORS.accent2, marginBottom: 3 },
  tipText: { fontSize: 13, lineHeight: 19, color: COLORS.text, fontStyle: 'italic' },
  eventBadge: {
    marginTop: 10,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.35)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  eventBadgeText: { color: COLORS.success, fontSize: 12, fontWeight: '700' },
  modalSheet: {
    padding: 20,
    paddingTop: 0,
    paddingBottom: 32,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 14 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  modalInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    color: COLORS.text,
    fontSize: 15,
    textAlignVertical: 'top',
    marginBottom: 14,
  },
  modalActions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  modalButton: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  deleteButton: { backgroundColor: 'rgba(239,68,68,0.18)' },
  deleteButtonText: { color: '#f87171', fontWeight: '700' },
  cancelButton: { backgroundColor: 'rgba(255,255,255,0.08)' },
  cancelButtonText: { color: COLORS.text, fontWeight: '600' },
  saveButton: { backgroundColor: COLORS.accent },
  saveButtonText: { color: '#fff', fontWeight: '800' },
});