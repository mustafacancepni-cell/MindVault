import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThoughtsProvider, useThoughts } from '../context/ThoughtsContext';
import { COLORS } from '../constants/theme';

function TabIcon({ icon, focused, size }: { icon: string; focused: boolean; size: number }) {
  const color = focused ? COLORS.accent : COLORS.textSecondary;
  return <Text style={{ fontSize: size, color }}>{icon}</Text>;
}

function TabsLayout() {
  const { thoughts } = useThoughts();

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* Dekorative Farbflächen hinter dem Glas */}
      <View pointerEvents="none" style={[styles.orb, styles.orbTop]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottom]} />

      <View style={styles.header}>
        <Text style={styles.title}>MindVault</Text>
        <Text style={styles.subtitle}>
          {thoughts.length === 1 ? '1 Gedanke' : `${thoughts.length} Gedanken`} gespeichert
        </Text>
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
          name="ziele"
          options={{
            title: 'Ziele',
            tabBarIcon: ({ focused, size }) => <TabIcon icon="◎" focused={focused} size={size} />,
          }}
        />
      </Tabs>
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
  orb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.28,
  },
  orbTop: {
    width: 340,
    height: 340,
    backgroundColor: COLORS.accent,
    top: -150,
    right: -100,
  },
  orbBottom: {
    width: 280,
    height: 280,
    backgroundColor: COLORS.accent2,
    bottom: -120,
    left: -90,
    opacity: 0.16,
  },
  header: {
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginTop: 3 },
  tabBar: {
    backgroundColor: 'rgba(13,18,32,0.92)',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    height: 68,
    paddingBottom: 10,
    paddingTop: 8,
  },
  tabLabel: { fontSize: 12, fontWeight: '600' },
});
