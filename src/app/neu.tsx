import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useThoughts } from '../context/ThoughtsContext';
import { useSpeech } from '../hooks/useSpeech';
import { askAI, AIResponse } from '../services/api';
import { GlassCard } from '../components/GlassCard';
import { PlanChecklist } from '../components/PlanChecklist';
import { COLORS } from '../constants/theme';
import { hapticImpact, hapticSuccess, hapticWarning } from '../utils/haptics';

const QUICK_PROMPTS = [
  'Gesunder Meal-Prep-Plan unter 10 Minuten',
  'Ganzkörper-Workout für 30 Minuten zu Hause',
  'Einkaufsliste für eiweißreiche Snacks',
  'Erinnere mich morgen um 18:00 Uhr ans Training',
];

export default function NeuScreen() {
  const router = useRouter();
  const { addThought } = useThoughts();

  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    title?: string;
    planCount: number;
    eventCount: number;
  } | null>(null);

  const speech = useSpeech((t) => setText((prev) => (prev ? `${prev} ${t}` : t)));

  const handleSave = async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    setError(null);
    setSaving(true);
    hapticImpact();

    try {
      const ai: AIResponse = await askAI(trimmed);

      const planItems = ai.planItems.map((p, idx) => ({
        id: `${Date.now()}-${idx}`,
        title: p.title,
        detail: p.detail,
        done: false,
      }));

      await addThought(
        {
          id: Math.random().toString(36).substring(2, 10),
          text: trimmed,
          title: ai.title,
          category: ai.category,
          aiText: ai.text,
          tip: ai.tip || undefined,
          planItems: planItems.length ? planItems : undefined,
          createdAt: new Date().toISOString(),
        },
        ai.events
      );

      setLastResult({
        title: ai.title,
        planCount: planItems.length,
        eventCount: ai.events.length,
      });
      setText('');
      hapticSuccess();
    } catch (e) {
      setError('KI-Anfrage fehlgeschlagen. Bitte Internetverbindung prüfen.');
      hapticWarning();
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  const handleMic = async () => {
    if (speech.isListening) {
      speech.stop();
      return;
    }
    setError(null);
    hapticImpact();
    await speech.start();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Was möchtest du planen?</Text>
      <Text style={styles.subtitle}>
        Die KI macht daraus Perspektive, Tipp, abhakbare Listen und trägt Termine automatisch ein.
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
        {QUICK_PROMPTS.map((p) => (
          <Pressable
            key={p}
            style={styles.quickChip}
            onPress={() => {
              hapticImpact();
              setText(p);
            }}
          >
            <Text style={styles.quickChipText}>{p}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <GlassCard style={styles.inputCard}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="z. B. Plane mein Abendessen für morgen 19 Uhr..."
          placeholderTextColor="rgba(255,255,255,0.4)"
          multiline
          scrollEnabled={false}
        />
        <TouchableOpacity
          onPress={handleMic}
          style={[
            styles.micButton,
            (speech.isListening || speech.unavailable) && styles.micButtonActive,
          ]}
        >
          <Text style={styles.micIcon}>{speech.isListening ? '⏹' : '🎤'}</Text>
          <Text style={styles.micLabel}>
            {speech.isListening
              ? 'Aufnahme läuft – tippen zum Stoppen'
              : speech.unavailable
              ? 'Spracherkennung nicht verfügbar'
              : 'Sprechen'}
          </Text>
        </TouchableOpacity>
      </GlassCard>

      <TouchableOpacity
        onPress={handleSave}
        disabled={!text.trim() || saving}
        style={styles.saveWrapper}
      >
        <LinearGradient
          colors={
            (!text.trim() || saving
              ? ['#3A3F54', '#2A2F42']
              : [COLORS.accent, COLORS.accent2]) as [string, string]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.saveButton}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>✨ Plan & Termine erstellen</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {saving ? <Text style={styles.status}>KI analysiert und strukturiert …</Text> : null}

      {error ? (
        <GlassCard style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </GlassCard>
      ) : null}

      {lastResult ? (
        <GlassCard style={styles.resultCard}>
          <Text style={styles.resultTitle}>Gespeichert ✅</Text>
          {lastResult.title ? <Text style={styles.resultSub}>{lastResult.title}</Text> : null}
          <Text style={styles.resultText}>
            {lastResult.planCount > 0
              ? `📋 ${lastResult.planCount} Plan-Punkte auf Home`
              : 'Kein Plan erstellt'}
            {lastResult.eventCount > 0
              ? ` · 📅 ${lastResult.eventCount} Termin(e) im Kalender`
              : ''}
          </Text>
          <View style={styles.resultActions}>
            <Pressable
              style={styles.resultButton}
              onPress={() => {
                hapticImpact();
                router.push('/');
              }}
            >
              <Text style={styles.resultButtonText}>Zu Home</Text>
            </Pressable>
            {lastResult.eventCount > 0 ? (
              <Pressable
                style={[styles.resultButton, styles.resultButtonAccent]}
                onPress={() => {
                  hapticImpact();
                  router.push('/kalender');
                }}
              >
                <Text style={styles.resultButtonText}>Zum Kalender</Text>
              </Pressable>
            ) : null}
          </View>
        </GlassCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 8, paddingBottom: 32 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text, marginBottom: 8, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, lineHeight: 22, color: COLORS.textSecondary, marginBottom: 14 },
  quickRow: { gap: 8, paddingBottom: 12 },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(124,108,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(124,108,255,0.45)',
  },
  quickChipText: { color: COLORS.text, fontSize: 12, fontWeight: '600' },
  inputCard: { marginBottom: 14 },
  input: {
    minHeight: 120,
    fontSize: 17,
    lineHeight: 24,
    color: COLORS.text,
    textAlignVertical: 'top',
    padding: 4,
  },
  micButton: {
    marginTop: 12,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  micButtonActive: {
    backgroundColor: 'rgba(248,113,113,0.18)',
    borderColor: 'rgba(248,113,113,0.5)',
  },
  micIcon: { fontSize: 16 },
  micLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  saveWrapper: { borderRadius: 18, overflow: 'hidden', marginBottom: 14 },
  saveButton: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  status: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, marginBottom: 12 },
  errorCard: {
    marginBottom: 14,
    borderColor: 'rgba(248,113,113,0.4)',
    backgroundColor: 'rgba(248,113,113,0.08)',
  },
  errorText: { color: '#FCA5A5', fontSize: 14, lineHeight: 20 },
  resultCard: { marginBottom: 12 },
  resultTitle: { color: COLORS.success, fontSize: 15, fontWeight: '800', marginBottom: 4 },
  resultSub: { color: COLORS.text, fontSize: 15, fontWeight: '700', marginBottom: 4 },
  resultText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  resultActions: { flexDirection: 'row', gap: 8 },
  resultButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resultButtonAccent: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  resultButtonText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});