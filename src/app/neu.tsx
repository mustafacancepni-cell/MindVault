import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useThoughts } from '../context/ThoughtsContext';
import { useSpeech } from '../hooks/useSpeech';
import { askAI } from '../services/api';
import { GlassCard } from '../components/GlassCard';
import { COLORS } from '../constants/theme';

export default function NeuScreen() {
  const { addThought } = useThoughts();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [responseText, setResponseText] = useState('');
  const [responseTip, setResponseTip] = useState('');

  const speech = useSpeech((t) => setText((prev) => (prev ? `${prev} ${t}` : t)));

  const handleSave = async () => {
    const trimmed = text.trim();
    if (!trimmed || saving) return;
    setError(null);
    setSaving(true);
    try {
      const ai = await askAI(trimmed);
      setResponseText(ai.text);
      setResponseTip(ai.tip);

      const entry = {
        id: Math.random().toString(36).substring(2, 10),
        text: trimmed,
        aiText: ai.text,
        tip: ai.tip || undefined,
        createdAt: new Date().toISOString(),
      };
      await addThought(entry);
      setText('');
    } catch (e) {
      setError('Die KI-Anfrage ist fehlgeschlagen. Bitte Internetverbindung prüfen und erneut versuchen.');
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
    await speech.start();
  };

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Was beschäftigt dich gerade?</Text>
      <Text style={styles.subtitle}>Sprich oder schreibe einen Gedanken – die KI gibt dir eine neue Perspektive und einen Tipp.</Text>

      <GlassCard style={styles.inputCard}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Schreibe deinen Gedanken hier..."
          placeholderTextColor="rgba(255,255,255,0.4)"
          multiline
          scrollEnabled={false}
        />
        <TouchableOpacity
          onPress={handleMic}
          style={[
            styles.micButton,
            speech.isListening && styles.micButtonActive,
            speech.unavailable && styles.micButtonActive,
          ]}
          accessibilityLabel="Spracherkennung starten"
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

      <TouchableOpacity onPress={handleSave} disabled={!text.trim() || saving} style={styles.saveWrapper}>
        <LinearGradient
          colors={!text.trim() || saving ? ['#3A3F54', '#2A2F42'] : [COLORS.accent, COLORS.accent2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.saveButton}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.saveButtonText}>💾 Gedanken speichern & KI analysieren</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>

      {saving ? <Text style={styles.status}>KI denkt nach …</Text> : null}
      {error ? (
        <GlassCard style={styles.errorCard}>
          <Text style={styles.errorText}>{error}</Text>
        </GlassCard>
      ) : null}

      {responseText ? (
        <GlassCard style={styles.responseCard}>
          <Text style={styles.responseTitle}>Perspektive</Text>
          <Text style={styles.responseText}>{responseText}</Text>
          {responseTip ? <Text style={styles.responseTip}>Tipp: {responseTip}</Text> : null}
        </GlassCard>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 8, paddingBottom: 28 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, marginBottom: 8, letterSpacing: -0.4 },
  subtitle: { fontSize: 15, lineHeight: 22, color: COLORS.textSecondary, marginBottom: 20 },
  inputCard: { marginBottom: 16 },
  input: {
    minHeight: 132,
    fontSize: 17,
    lineHeight: 25,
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
  micButtonActive: { backgroundColor: 'rgba(248,113,113,0.18)', borderColor: 'rgba(248,113,113,0.5)' },
  micIcon: { fontSize: 16 },
  micLabel: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  saveWrapper: { borderRadius: 18, overflow: 'hidden', marginBottom: 14 },
  saveButton: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  status: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, marginBottom: 12 },
  errorCard: { marginBottom: 14, borderColor: 'rgba(248,113,113,0.4)', backgroundColor: 'rgba(248,113,113,0.08)' },
  errorText: { color: '#FCA5A5', fontSize: 14, lineHeight: 20 },
  responseCard: { marginTop: 4 },
  responseTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: COLORS.accent,
    marginBottom: 8,
  },
  responseText: { fontSize: 16, lineHeight: 24, color: COLORS.text, marginBottom: 10 },
  responseTip: { fontSize: 14, lineHeight: 20, color: COLORS.accent2, fontStyle: 'italic' },
});
