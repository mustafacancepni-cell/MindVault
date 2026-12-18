import React, { useMemo, useState } from 'react';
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
import { useThoughts } from '../context/ThoughtsContext';
import { GlassCard } from '../components/GlassCard';
import { COLORS } from '../constants/theme';
import { CustomReminder, ReminderScheduleType } from '../types';
import {
  formatGermanDate,
  formatGermanShort,
  formatGermanTime,
  getNextReminderDate,
  parseGermanDateTime,
} from '../utils/dateParser';
import {
  hapticImpact,
  hapticSelection,
  hapticSuccess,
  hapticWarning,
} from '../utils/haptics';
import { addEventToDeviceCalendar } from '../utils/calendar';
import { scheduleTestNotification } from '../utils/notifications';

const WEEKDAY_CHIPS = [
  { v: 1, label: 'Mo' },
  { v: 2, label: 'Di' },
  { v: 3, label: 'Mi' },
  { v: 4, label: 'Do' },
  { v: 5, label: 'Fr' },
  { v: 6, label: 'Sa' },
  { v: 7, label: 'So' },
];

const INTERVAL_PRESETS = [7, 14, 21, 30];
const TIME_PRESETS = ['08:00', '09:00', '18:00', '20:00'];

function isDoneToday(r: CustomReminder): boolean {
  if (!r.lastDoneISO) return false;
  const done = new Date(r.lastDoneISO);
  const now = new Date();
  return (
    done.getFullYear() === now.getFullYear() &&
    done.getMonth() === now.getMonth() &&
    done.getDate() === now.getDate()
  );
}

export default function KalenderScreen() {
  const {
    events,
    reminders,
    addEvent,
    deleteEvent,
    updateEvent,
    addReminder,
    updateReminder,
    deleteReminder,
    markReminderDone,
  } = useThoughts();

  const [tab, setTab] = useState<'events' | 'reminders'>('events');

  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('');
  const [location, setLocation] = useState('');

  const [remTitle, setRemTitle] = useState('');
  const [remNote, setRemNote] = useState('');
  const [remType, setRemType] = useState<ReminderScheduleType>('interval');
  const [remWeekday, setRemWeekday] = useState(1);
  const [remInterval, setRemInterval] = useState('14');
  const [remTime, setRemTime] = useState('09:00');
  const [remStartDate, setRemStartDate] = useState(formatGermanDate(new Date()));

  const sortedEvents = useMemo(
    () =>
      [...events].sort(
        (a, b) => new Date(a.dateISO).getTime() - new Date(b.dateISO).getTime()
      ),
    [events]
  );

  const parsedWhen = useMemo(() => parseGermanDateTime(when), [when]);

  const applyQuickDate = (offsetDays: number) => {
    hapticSelection();
    const base = new Date();
    base.setDate(base.getDate() + offsetDays);

    let h = 18;
    let m = 0;
    const existingTime = when.match(/(\d{1,2})[:.](\d{2})/);
    if (existingTime) {
      h = Math.min(23, parseInt(existingTime[1], 10));
      m = Math.min(59, parseInt(existingTime[2], 10));
    }
    base.setHours(h, m, 0, 0);
    setWhen(`${formatGermanDate(base)} ${formatGermanTime(base)}`);
  };

  const applyQuickTime = (timeStr: string) => {
    hapticSelection();
    const [h, m] = timeStr.split(':').map((n) => parseInt(n, 10));
    let base = parsedWhen ?? new Date();
    base = new Date(base);
    base.setHours(h, m, 0, 0);
    if (!parsedWhen && base.getTime() < Date.now()) {
      base.setDate(base.getDate() + 1);
    }
    setWhen(`${formatGermanDate(base)} ${formatGermanTime(base)}`);
  };

  const handleAddManual = async () => {
    const t = title.trim();
    const parsedDate = parseGermanDateTime(when);

    if (!t || !parsedDate) {
      hapticWarning();
      Alert.alert(
        'Hinweis',
        'Bitte Titel und gültiges Datum eingeben, z. B.:\n20.12.2026 18:00\noder\nmorgen 18:00'
      );
      return;
    }

    await addEvent({
      title: t,
      dateISO: parsedDate.toISOString(),
      location: location.trim() || undefined,
      reminderMinutesBefore: 30,
    });

    hapticSuccess();
    setTitle('');
    setWhen('');
    setLocation('');
  };

  const handleExportToSystemCalendar = async (ev: (typeof events)[number]) => {
    hapticImpact();
    const res = await addEventToDeviceCalendar(ev.title, ev.dateISO, ev.location);
    if (res.ok && res.eventId) {
      await updateEvent(ev.id, { calendarEventId: res.eventId });
      hapticSuccess();
      Alert.alert('Kalender', 'Termin wurde in deinen System-Kalender eingetragen.');
    } else {
      hapticWarning();
      Alert.alert('Nicht möglich', res.message ?? 'Export fehlgeschlagen.');
    }
  };

  const confirmDeleteEvent = (id: string, eventTitle: string) => {
    hapticWarning();
    Alert.alert('Termin löschen?', eventTitle, [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Löschen',
        style: 'destructive',
        onPress: async () => {
          await deleteEvent(id);
          hapticSuccess();
        },
      },
    ]);
  };

  const handleAddReminder = async () => {
    const t = remTitle.trim();
    const [h, m] = remTime
      .replace('.', ':')
      .split(':')
      .map((n) => parseInt(n, 10));

    if (!t || Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
      hapticWarning();
      Alert.alert('Hinweis', 'Bitte Titel und gültige Uhrzeit (HH:MM) angeben.');
      return;
    }

    let startDateISO: string | undefined;
    if (remType === 'once' || remType === 'interval') {
      const parsedStart = parseGermanDateTime(`${remStartDate} ${remTime}`);
      if (!parsedStart) {
        hapticWarning();
        Alert.alert('Hinweis', 'Bitte Startdatum im Format TT.MM.JJJJ eingeben.');
        return;
      }
      startDateISO = parsedStart.toISOString();
    }

    const intervalDays =
      remType === 'interval'
        ? Math.max(1, parseInt(remInterval.replace(/[^0-9]/g, ''), 10) || 14)
        : undefined;

    await addReminder({
      title: t,
      note: remNote.trim() || undefined,
      scheduleType: remType,
      hour: h,
      minute: m,
      weekday: remType === 'weekly' ? remWeekday : undefined,
      intervalDays,
      startDateISO,
      enabled: true,
    });

    hapticSuccess();
    setRemTitle('');
    setRemNote('');
  };

  const handleTestNotification = async () => {
    hapticImpact();
    const id = await scheduleTestNotification(5);
    if (id) {
      hapticSuccess();
      Alert.alert(
        'Test geplant',
        'Du bekommst in 5 Sekunden eine Test-Benachrichtigung.'
      );
    } else {
      hapticWarning();
      Alert.alert(
        'Nicht möglich',
        'Benachrichtigungen sind nicht erlaubt oder in Expo Go eingeschränkt.'
      );
    }
  };

  const handleMarkDone = async (r: CustomReminder) => {
    await markReminderDone(r.id);
    hapticSuccess();
  };

  const handleUndoDone = async (r: CustomReminder) => {
    hapticImpact();
    await updateReminder(r.id, { lastDoneISO: undefined });
    hapticSuccess();
  };

  const describeReminder = (r: CustomReminder) => {
    if (r.scheduleType === 'daily') return `Täglich · ${formatTime(r.hour, r.minute)}`;
    if (r.scheduleType === 'weekly') {
      const wd = WEEKDAY_CHIPS.find((w) => w.v === r.weekday)?.label ?? 'Mo';
      return `Jeden ${wd} · ${formatTime(r.hour, r.minute)}`;
    }
    if (r.scheduleType === 'interval') {
      return `Alle ${r.intervalDays ?? 14} Tage · ${formatTime(r.hour, r.minute)}`;
    }
    return `Einmalig · ${formatTime(r.hour, r.minute)}`;
  };

  const formatTime = (h: number, m: number) =>
    `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Kalender & Erinnerungen</Text>
      <Text style={styles.subtitle}>
        Termine aus Gedanken, eigene Einträge und wiederkehrende Reminder (z. B. Keratin).
      </Text>

      <View style={styles.segmentWrap}>
        <Pressable
          style={[styles.segment, tab === 'events' && styles.segmentActive]}
          onPress={() => {
            hapticSelection();
            setTab('events');
          }}
        >
          <Text style={[styles.segmentText, tab === 'events' && styles.segmentTextActive]}>
            📅 Termine ({events.length})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.segment, tab === 'reminders' && styles.segmentActive]}
          onPress={() => {
            hapticSelection();
            setTab('reminders');
          }}
        >
          <Text style={[styles.segmentText, tab === 'reminders' && styles.segmentTextActive]}>
            ⏰ Erinnerungen ({reminders.length})
          </Text>
        </Pressable>
      </View>

      {tab === 'events' ? (
        <>
          <GlassCard style={styles.addCard}>
            <Text style={styles.addTitle}>Termin hinzufügen</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Titel (z. B. Gym Session)"
              placeholderTextColor={COLORS.textSecondary}
              style={styles.input}
            />

            <TextInput
              value={when}
              onChangeText={setWhen}
              placeholder="Datum & Zeit (z. B. 20.12.2026 18:00 oder morgen 18:00)"
              placeholderTextColor={COLORS.textSecondary}
              style={styles.input}
            />

            <View style={styles.quickRow}>
              {[
                { label: 'Heute', offset: 0 },
                { label: 'Morgen', offset: 1 },
                { label: 'Übermorgen', offset: 2 },
              ].map((q) => (
                <Pressable
                  key={q.label}
                  style={styles.quickChip}
                  onPress={() => applyQuickDate(q.offset)}
                >
                  <Text style={styles.quickChipText}>{q.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.quickRow}>
              {TIME_PRESETS.map((time) => (
                <Pressable
                  key={time}
                  style={styles.quickChip}
                  onPress={() => applyQuickTime(time)}
                >
                  <Text style={styles.quickChipText}>{time}</Text>
                </Pressable>
              ))}
            </View>

            {when.trim().length > 0 ? (
              <Text style={[styles.previewText, !parsedWhen && styles.previewTextError]}>
                {parsedWhen
                  ? `✅ Erkannt: ${formatGermanShort(parsedWhen)} · ${formatGermanTime(parsedWhen)} Uhr`
                  : '❌ Datum nicht erkannt – z. B. „20.12.2026 18:00“ oder „morgen 18:00“'}
              </Text>
            ) : null}

            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder="Ort (optional)"
              placeholderTextColor={COLORS.textSecondary}
              style={[styles.input, { marginTop: 8 }]}
            />

            <Pressable style={styles.addButton} onPress={handleAddManual}>
              <Text style={styles.addButtonText}>+ Mit Erinnerung (30 Min.) speichern</Text>
            </Pressable>
          </GlassCard>

          {sortedEvents.length === 0 ? (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Noch keine Termine</Text>
              <Text style={styles.emptyText}>
                Schreibe unter „Neu“ z. B. „Morgen 18 Uhr Training“ oder lege oben einen Termin an.
              </Text>
            </GlassCard>
          ) : (
            sortedEvents.map((ev) => {
              const d = new Date(ev.dateISO);
              const isPast = d.getTime() < Date.now();
              return (
                <GlassCard
                  key={ev.id}
                  style={styles.eventCard}
                  onPress={() => hapticSelection()}
                  onLongPress={() => confirmDeleteEvent(ev.id, ev.title)}
                >
                  <View style={styles.eventRow}>
                    <View style={styles.dateBadge}>
                      <Text style={styles.dateDay}>{d.getDate()}</Text>
                      <Text style={styles.dateMonth}>
                        {d.toLocaleDateString('de-DE', { month: 'short' }).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text style={[styles.eventTitle, isPast && { opacity: 0.5 }]}>
                        {ev.title}
                      </Text>
                      <Text style={styles.eventMeta}>
                        {d.toLocaleDateString('de-DE', {
                          weekday: 'short',
                          day: '2-digit',
                          month: '2-digit',
                        })}{' '}
                        · {formatGermanTime(d)} Uhr
                        {ev.location ? ` · ${ev.location}` : ''}
                      </Text>
                      <Text style={styles.reminderHint}>
                        🔔 Erinnerung {ev.reminderMinutesBefore ?? 30} Min. vorher
                      </Text>

                      <View style={styles.eventActions}>
                        <Pressable
                          style={styles.smallButton}
                          onPress={() => handleExportToSystemCalendar(ev)}
                        >
                          <Text style={styles.smallButtonText}>
                            {ev.calendarEventId ? '✅ Im System-Kalender' : '📆 In System-Kalender'}
                          </Text>
                        </Pressable>
                        <Pressable
                          style={[styles.smallButton, styles.smallButtonDanger]}
                          onPress={() => confirmDeleteEvent(ev.id, ev.title)}
                        >
                          <Text style={styles.smallButtonDangerText}>Löschen</Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </GlassCard>
              );
            })
          )}
        </>
      ) : (
        <>
          <GlassCard style={styles.addCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.addTitle}>Eigene Erinnerung erstellen</Text>
              <Pressable style={styles.testButton} onPress={handleTestNotification}>
                <Text style={styles.testButtonText}>🔔 Test (5s)</Text>
              </Pressable>
            </View>

            <TextInput
              value={remTitle}
              onChangeText={setRemTitle}
              placeholder="z. B. Keratin auffrischen"
              placeholderTextColor={COLORS.textSecondary}
              style={styles.input}
            />
            <TextInput
              value={remNote}
              onChangeText={setRemNote}
              placeholder="Notiz (optional, z. B. sulfatfreies Shampoo)"
              placeholderTextColor={COLORS.textSecondary}
              style={styles.input}
            />

            <Text style={styles.formLabel}>WIEDERHOLUNG</Text>
            <View style={styles.quickRow}>
              {(
                [
                  { key: 'daily', label: 'Täglich' },
                  { key: 'weekly', label: 'Wöchentlich' },
                  { key: 'interval', label: 'Alle X Tage' },
                  { key: 'once', label: 'Einmalig' },
                ] as const
              ).map((opt) => {
                const active = remType === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    style={[styles.quickChip, active && styles.quickChipActive]}
                    onPress={() => {
                      hapticSelection();
                      setRemType(opt.key);
                    }}
                  >
                    <Text style={[styles.quickChipText, active && styles.quickChipTextActive]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {remType === 'weekly' ? (
              <>
                <Text style={styles.formLabel}>WOCHENTAG</Text>
                <View style={styles.quickRow}>
                  {WEEKDAY_CHIPS.map((w) => {
                    const active = remWeekday === w.v;
                    return (
                      <Pressable
                        key={w.v}
                        style={[styles.quickChip, active && styles.quickChipActive]}
                        onPress={() => {
                          hapticSelection();
                          setRemWeekday(w.v);
                        }}
                      >
                        <Text
                          style={[styles.quickChipText, active && styles.quickChipTextActive]}
                        >
                          {w.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            {remType === 'interval' ? (
              <>
                <Text style={styles.formLabel}>INTERVALL (TAGE)</Text>
                <View style={styles.quickRow}>
                  {INTERVAL_PRESETS.map((days) => {
                    const active = remInterval === String(days);
                    return (
                      <Pressable
                        key={days}
                        style={[styles.quickChip, active && styles.quickChipActive]}
                        onPress={() => {
                          hapticSelection();
                          setRemInterval(String(days));
                        }}
                      >
                        <Text
                          style={[styles.quickChipText, active && styles.quickChipTextActive]}
                        >
                          {days} Tage
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={remInterval}
                  onChangeText={setRemInterval}
                  keyboardType="number-pad"
                  placeholder="Eigene Tage (z. B. 14)"
                  placeholderTextColor={COLORS.textSecondary}
                  style={styles.input}
                />
              </>
            ) : null}

            <Text style={styles.formLabel}>UHRZEIT</Text>
            <View style={styles.quickRow}>
              {TIME_PRESETS.map((time) => {
                const active = remTime === time;
                return (
                  <Pressable
                    key={time}
                    style={[styles.quickChip, active && styles.quickChipActive]}
                    onPress={() => {
                      hapticSelection();
                      setRemTime(time);
                    }}
                  >
                    <Text
                      style={[styles.quickChipText, active && styles.quickChipTextActive]}
                    >
                      {time}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={remTime}
              onChangeText={setRemTime}
              placeholder="HH:MM (z. B. 09:00)"
              placeholderTextColor={COLORS.textSecondary}
              style={styles.input}
            />

            {remType === 'once' || remType === 'interval' ? (
              <>
                <Text style={styles.formLabel}>
                  {remType === 'once' ? 'DATUM (TT.MM.JJJJ)' : 'ERSTER TERMIN (TT.MM.JJJJ)'}
                </Text>
                <TextInput
                  value={remStartDate}
                  onChangeText={setRemStartDate}
                  placeholder="20.12.2026"
                  placeholderTextColor={COLORS.textSecondary}
                  style={styles.input}
                />
              </>
            ) : null}

            <Pressable style={styles.addButton} onPress={handleAddReminder}>
              <Text style={styles.addButtonText}>+ Erinnerung speichern</Text>
            </Pressable>
          </GlassCard>

          {reminders.length === 0 ? (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Noch keine eigenen Erinnerungen</Text>
              <Text style={styles.emptyText}>
                Lege z. B. „Keratin auffrischen“ alle 14 Tage um 09:00 Uhr an – du bekommst dann
                automatisch eine Push-Erinnerung.
              </Text>
            </GlassCard>
          ) : (
            reminders.map((r) => {
              const next = getNextReminderDate(r);
              const doneToday = isDoneToday(r);

              return (
                <GlassCard
                  key={r.id}
                  style={[styles.eventCard, doneToday && styles.reminderDoneCard]}
                >
                  <View style={styles.remHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.remTitleRow}>
                        <Text style={styles.eventTitle}>{r.title}</Text>
                        {doneToday ? (
                          <View style={styles.doneBadge}>
                            <Text style={styles.doneBadgeText}>✅ Heute erledigt</Text>
                          </View>
                        ) : null}
                      </View>

                      {r.note ? <Text style={styles.eventMeta}>{r.note}</Text> : null}

                      <Text style={styles.reminderHint}>
                        {describeReminder(r)}
                        {next && r.enabled
                          ? ` · Nächste: ${formatGermanDate(next)} ${formatGermanTime(next)}`
                          : ''}
                      </Text>

                      {r.lastDoneISO ? (
                        <Text style={styles.lastDoneText}>
                          Zuletzt erledigt: {formatGermanDate(new Date(r.lastDoneISO))}{' '}
                          {formatGermanTime(new Date(r.lastDoneISO))}
                        </Text>
                      ) : null}
                    </View>
                    <Switch
                      value={r.enabled}
                      onValueChange={(v) => {
                        hapticSelection();
                        updateReminder(r.id, { enabled: v });
                      }}
                      trackColor={{ false: 'rgba(255,255,255,0.15)', true: COLORS.accent }}
                      thumbColor="#fff"
                    />
                  </View>

                  <View style={styles.eventActions}>
                    {r.enabled ? (
                      doneToday && r.scheduleType !== 'once' ? (
                        <Pressable
                          style={[styles.smallButton, styles.smallButtonSuccess]}
                          onPress={() => handleUndoDone(r)}
                        >
                          <Text style={styles.smallButtonSuccessText}>
                            ↩️ Erledigt rückgängig
                          </Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          style={[styles.smallButton, styles.smallButtonSuccess]}
                          onPress={() => handleMarkDone(r)}
                        >
                          <Text style={styles.smallButtonSuccessText}>✅ Heute erledigt</Text>
                        </Pressable>
                      )
                    ) : r.scheduleType === 'once' && r.lastDoneISO ? (
                      <View style={styles.completedBadge}>
                        <Text style={styles.completedBadgeText}>Erledigt ✅</Text>
                      </View>
                    ) : null}

                    <Pressable
                      style={[styles.smallButton, styles.smallButtonDanger]}
                      onPress={() => {
                        hapticWarning();
                        Alert.alert('Erinnerung löschen?', r.title, [
                          { text: 'Abbrechen', style: 'cancel' },
                          {
                            text: 'Löschen',
                            style: 'destructive',
                            onPress: () => deleteReminder(r.id),
                          },
                        ]);
                      }}
                    >
                      <Text style={styles.smallButtonDangerText}>Löschen</Text>
                    </Pressable>
                  </View>
                </GlassCard>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 8, paddingBottom: 36, gap: 12 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 20 },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: COLORS.accent },
  segmentText: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 13 },
  segmentTextActive: { color: '#fff' },
  addCard: {},
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  addTitle: { color: COLORS.text, fontWeight: '700', fontSize: 15 },
  testButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,212,255,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0,212,255,0.45)',
  },
  testButtonText: { color: COLORS.accent2, fontSize: 12, fontWeight: '700' },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 11,
    color: COLORS.text,
    marginBottom: 8,
  },
  formLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: 6,
  },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  quickChipActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  quickChipText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 12 },
  quickChipTextActive: { color: '#fff' },
  previewText: { color: COLORS.success, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  previewTextError: { color: COLORS.danger },
  addButton: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  addButtonText: { color: '#fff', fontWeight: '700' },
  emptyCard: {},
  emptyTitle: { color: COLORS.text, fontWeight: '700', fontSize: 16, marginBottom: 4 },
  emptyText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  eventCard: {},
  reminderDoneCard: {
    borderColor: 'rgba(52,211,153,0.45)',
    backgroundColor: 'rgba(52,211,153,0.06)',
  },
  eventRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  dateBadge: {
    width: 54,
    height: 58,
    borderRadius: 14,
    backgroundColor: 'rgba(124,108,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(124,108,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: { color: '#fff', fontSize: 20, fontWeight: '800' },
  dateMonth: { color: COLORS.accent2, fontSize: 10, fontWeight: '800' },
  eventTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  eventMeta: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  reminderHint: { color: COLORS.accent2, fontSize: 11, marginTop: 4, fontWeight: '600' },
  lastDoneText: { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },
  eventActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  smallButton: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  smallButtonText: { color: COLORS.text, fontSize: 12, fontWeight: '700' },
  smallButtonSuccess: {
    backgroundColor: 'rgba(52,211,153,0.15)',
    borderColor: 'rgba(52,211,153,0.45)',
  },
  smallButtonSuccessText: { color: COLORS.success, fontSize: 12, fontWeight: '700' },
  smallButtonDanger: {
    backgroundColor: 'rgba(239,68,68,0.15)',
    borderColor: 'rgba(239,68,68,0.4)',
  },
  smallButtonDangerText: { color: '#f87171', fontSize: 12, fontWeight: '700' },
  remHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  remTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  doneBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(52,211,153,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.45)',
  },
  doneBadgeText: { color: COLORS.success, fontSize: 11, fontWeight: '800' },
  completedBadge: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: 'rgba(52,211,153,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.45)',
  },
  completedBadgeText: { color: COLORS.success, fontSize: 12, fontWeight: '700' },
});