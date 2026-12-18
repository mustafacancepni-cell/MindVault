import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../constants/theme';
import { hapticImpact } from '../utils/haptics';

const { width } = Dimensions.get('window');

interface OnboardingModalProps {
  visible: boolean;
  onDone: () => void;
}

export function OnboardingModal({ visible, onDone }: OnboardingModalProps) {
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(36)).current;
  const pulse = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    if (!visible) return;
    fade.setValue(0);
    slide.setValue(36);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, speed: 14, bounciness: 6, useNativeDriver: true }),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.08, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.92, duration: 1100, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [visible, fade, slide, pulse]);

  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <LinearGradient colors={['#0B0F1A', '#16153A', '#0B0F1A']} style={styles.root}>
        <Animated.View
          style={{
            opacity: fade,
            transform: [{ translateY: slide }],
            alignItems: 'center',
          }}
        >
          <Animated.View style={[styles.orbWrap, { transform: [{ scale: pulse }] }]}>
            <LinearGradient
              colors={[COLORS.accent, COLORS.accent2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.orb}
            >
              <Text style={styles.orbIcon}>🧠</Text>
            </LinearGradient>
          </Animated.View>

          <Text style={styles.title}>MindVault</Text>
          <Text style={styles.tagline}>Vom Gedanken zum fertigen Plan, Kalender & Erinnerung.</Text>

          <View style={styles.features}>
            <Feature
              icon="📋"
              title="Abhakbare Pläne & Listen"
              desc="Meal Prep, Workout, Einkauf – direkt als Checkliste."
            />
            <Feature
              icon="📅"
              title="Termine automatisch"
              desc="Zeiten im Text werden erkannt und in den Kalender gelegt."
            />
            <Feature
              icon="🔔"
              title="Erinnerungen & Tagesimpuls"
              desc="Push-Benachrichtigungen für Termine und deine Routine."
            />
          </View>

          <Pressable
            style={styles.cta}
            onPress={() => {
              hapticImpact();
              onDone();
            }}
          >
            <LinearGradient
              colors={[COLORS.accent, COLORS.accent2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.ctaInner}
            >
              <Text style={styles.ctaText}>Los geht’s</Text>
            </LinearGradient>
          </Pressable>
        </Animated.View>
      </LinearGradient>
    </Modal>
  );
}

function Feature({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <View style={styles.featureCard}>
      <Text style={styles.featureIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureDesc}>{desc}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  orbWrap: { marginBottom: 22 },
  orb: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbIcon: { fontSize: 50 },
  title: { fontSize: 34, fontWeight: '800', color: '#fff', letterSpacing: -0.8 },
  tagline: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 8,
    marginBottom: 26,
    textAlign: 'center',
    lineHeight: 21,
  },
  features: { width: width - 48, gap: 12, marginBottom: 28 },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  featureIcon: { fontSize: 26 },
  featureTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  featureDesc: { color: COLORS.textSecondary, fontSize: 13, marginTop: 2, lineHeight: 18 },
  cta: { width: width - 48, borderRadius: 18, overflow: 'hidden' },
  ctaInner: { paddingVertical: 16, alignItems: 'center' },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});