import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ThoughtsProvider, useThoughts } from '../context/ThoughtsContext';
import { COLORS } from '../constants/theme';
import { SettingsModal, SETTINGS_KEY } from '../components/SettingsModal';
import { OnboardingModal } from '../components/OnboardingModal';
import { hapticImpact, setHapticsEnabled } from '../utils/haptics';
import { initNotifications } from '../utils/notifications';

const ONBOARDING_KEY = '@mindvault/onboarding_done_v1';

function TabIcon({ icon, focused, size }: { icon: string; focused: boolean; size: number }) {
  const color = focused ? COLORS.accent : COLORS.textSecondary;
  return <Text style={{ fontSize: size, color }}>{icon}</Text>;
}

function TabsLayout() {
  const { thoughts, events, reminders } = useThoughts();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    (async () => {
      await initNotifications();
      try {
        const done = await AsyncStorage.getItem(ONBOARDING_KEY);
        if (!done) setShowOnboarding(true);
        const raw = await AsyncStorage.getItem(SETTINGS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          setHapticsEnabled(parsed.haptics ?? true);
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  const finishOnboarding = async () => {
    setShowOnboarding(false);
    await AsyncStorage.setItem(ONBOARDING_KEY, '1');
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <View pointerEvents="none" style={[styles.orb, styles.orbTop]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottom]} />

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>MindVault</Text>
          <Text style={styles.subtitle}>
            {thoughts.length === 1 ? '1 Gedanke' : `${thoughts.length} Gedanken`}
            {events.length > 0 ? ` · ${events.length} Termine` : ''}
            {reminders.length > 0 ? ` · ${reminders.length} Erinnerungen` : ''}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            hapticImpact();
            setSettingsOpen(true);
          }}
          style={styles.gearButton}
          accessibilityLabel="Einstellungen öffnen"
        >
          <Text style={styles.gearIcon}>⚙️</Text>
        </Pressable>
      </View>

      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.accent,
          tabBarInactiveTintColor: COLORS.textSecondary,
          tabBarStyle: styles.tabBar,
          tabBarLabelStyle: styles.tabLabel,
          sceneStyle: { backgroundColor: 'transparent' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ focused, size }) => <TabIcon icon="⌂" focused={focused} size={size} />,
          }}
        />
        <Tabs.Screen
          name="neu"
          options={{
            title: 'Neu',
            tabBarIcon: ({ focused, size }) => <TabIcon icon="✎" focused={focused} size={size} />,
          }}
        />
        <Tabs.Screen
          name="kalender"
          options={{
            title: 'Kalender',
            tabBarIcon: ({ focused, size }) => <TabIcon icon="📅" focused={focused} size={size} />,
          }}
        />
        <Tabs.Screen
          name="ziele"
          options={{
            title: 'Ziele',
            tabBarIcon: ({ focused, size }) => <TabIcon icon="◎" focused={focused} size={size} />,
          }}
        />
      </Tabs>

      <SettingsModal
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onReplayOnboarding={() => setShowOnboarding(true)}
      />
      <OnboardingModal visible={showOnboarding} onDone={finishOnboarding} />
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThoughtsProvider>
      <TabsLayout />
    </ThoughtsProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  orb: { position: 'absolute', borderRadius: 999, opacity: 0.25 },
  orbTop: { width: 320, height: 320, backgroundColor: COLORS.accent, top: -140, right: -90 },
  orbBottom: {
    width: 260,
    height: 260,
    backgroundColor: COLORS.accent2,
    bottom: -110,
    left: -80,
    opacity: 0.15,
  },
  header: {
    paddingTop: 52,
    paddingHorizontal: 20,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  gearButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearIcon: { fontSize: 18 },
  tabBar: {
    backgroundColor: 'rgba(13,18,32,0.94)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    height: 68,
    paddingBottom: 10,
    paddingTop: 8,
  },
  tabLabel: { fontSize: 11, fontWeight: '600' },
});