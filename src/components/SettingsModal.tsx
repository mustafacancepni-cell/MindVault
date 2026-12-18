import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../constants/theme';
import { BottomSheet } from './BottomSheet';
import {
  hapticImpact,
  hapticSelection,
  hapticSuccess,
  hapticWarning,
  setHapticsEnabled,
} from '../utils/haptics';
import {
  cancelDailyReminders,
  scheduleDailyReminder,
  scheduleTestNotification,
} from '../utils/notifications';

export const SETTINGS_KEY = '@mindvault/settings_v1';

export type AppTone = 'motivierend' | 'sachlich' | 'kurz' | 'philosophisch';

export interface AppSettings {
  name: string;
  tone: AppTone;
  haptics: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderHour: number;
  dailyReminderMinute: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  name: '',
  tone: 'motivierend',
  haptics: true,
  dailyReminderEnabled: false,
  dailyReminderHour: 8,
  dailyReminderMinute: 30,
};

const TONES: { key: AppTone; label: string }[] = [
  { key: 'motivierend', label: 'Motivierend' },
  { key: 'sachlich', label: 'Sachlich' },
  { key: 'kurz', label: 'Kurz & knapp' },
  { key: 'philosophisch', label: 'Philosophisch' },
];

const REMINDER_TIMES = [
  { h: 8, m: 0, label: '08:00' },
  { h: 12, m: 30, label: '12:30' },
  { h: 18, m: 0, label: '18:00' },
  { h: 21, m: 0, label: '21:00' },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  onReplayOnboarding?: () => void;
}

export function SettingsModal({ visible, onClose, onReplayOnboarding }: Props) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    if (!visible) return;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          const merged = { ...DEFAULT_SETTINGS, ...parsed };
          setSettings(merged);
          setHapticsEnabled(merged.haptics ?? true);
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [visible]);

  const update = async (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setHapticsEnabled(next.haptics);
    try {
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch (e) {
      console.error(e);
    }

    if (
      'dailyReminderEnabled' in patch ||
      'dailyReminderHour' in patch ||
      'dailyReminderMinute' in patch
    ) {
      if (next.dailyReminderEnabled) {
        await scheduleDailyReminder(next.dailyReminderHour, next.dailyReminderMinute);
      } else {
        await cancelDailyReminders();
      }
    }
  };

  const testPush = async () => {
    hapticImpact();
    const id = await scheduleTestNotification(5);
    if (id) {
      hapticSuccess();
      Alert.alert('Test geplant', 'Du bekommst in 5 Sekunden eine Test-Benachrichtigung.');
    } else {
      hapticWarning();
      Alert.alert(
        'Nicht möglich',
        'Benachrichtigungen sind nicht erlaubt (oder in Expo Go eingeschränkt).'
      );
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      dragAnywhere={false}
      sheetStyle={styles.sheet}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.title}>Einstellungen</Text>

        <Text style={styles.label}>DEIN NAME</Text>
        <TextInput
          value={settings.name}
          onChangeText={(t) => update({ name: t })}
          placeholder="z. B. Musti"
          placeholderTextColor={COLORS.textSecondary}
          style={styles.input}
        />

        <Text style={styles.label}>KI-STIL</Text>
        <View style={styles.rowWrap}>
          {TONES.map((t) => {
            const active = settings.tone === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => {
                  hapticSelection();
                  update({ tone: t.key });
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {t.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Haptisches Feedback</Text>
            <Text style={styles.switchHint}>Vibration bei Tippen, Speichern & Löschen</Text>
          </View>
          <Switch
            value={settings.haptics}
            onValueChange={(v) => {
              hapticSelection();
              update({ haptics: v });
            }}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: COLORS.accent }}
            thumbColor="#fff"
          />
        </View>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Täglicher Tagesimpuls</Text>
            <Text style={styles.switchHint}>Push-Erinnerung, einen Gedanken festzuhalten</Text>
          </View>
          <Switch
            value={settings.dailyReminderEnabled}
            onValueChange={(v) => {
              hapticSelection();
              update({ dailyReminderEnabled: v });
            }}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: COLORS.accent }}
            thumbColor="#fff"
          />
        </View>

        {settings.dailyReminderEnabled ? (
          <>
            <Text style={styles.label}>UHRZEIT</Text>
            <View style={styles.rowWrap}>
              {REMINDER_TIMES.map((t) => {
                const active =
                  settings.dailyReminderHour === t.h &&
                  settings.dailyReminderMinute === t.m;
                return (
                  <Pressable
                    key={t.label}
                    onPress={() => {
                      hapticSelection();
                      update({
                        dailyReminderHour: t.h,
                        dailyReminderMinute: t.m,
                      });
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        <Pressable style={styles.secondaryButton} onPress={testPush}>
          <Text style={styles.secondaryButtonText}>🔔 Test-Benachrichtigung (5 Sek.)</Text>
        </Pressable>

        {onReplayOnboarding ? (
          <Pressable
            style={styles.secondaryButton}
            onPress={() => {
              hapticImpact();
              onClose();
              onReplayOnboarding();
            }}
          >
            <Text style={styles.secondaryButtonText}>Start-Bildschirm erneut ansehen</Text>
          </Pressable>
        ) : null}

        <Pressable
          style={styles.doneButton}
          onPress={() => {
            hapticSuccess();
            onClose();
          }}
        >
          <Text style={styles.doneText}>Fertig</Text>
        </Pressable>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '88%',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.text, marginBottom: 16 },
  label: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    color: COLORS.text,
    fontSize: 16,
    marginBottom: 18,
  },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  chipText: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginBottom: 8,
  },
  switchTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700' },
  switchHint: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  secondaryButton: {
    marginTop: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  secondaryButtonText: { color: COLORS.text, fontWeight: '600', fontSize: 14 },
  doneButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  doneText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});