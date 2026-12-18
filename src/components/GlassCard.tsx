import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { hapticImpact } from '../utils/haptics';
import { COLORS } from '../constants/theme';

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  haptic?: boolean;
}

export function GlassCard({
  children,
  style,
  onPress,
  onLongPress,
  haptic = true,
}: GlassCardProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const isInteractive = Boolean(onPress || onLongPress);

  const animateTo = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 30,
      bounciness: 6,
    }).start();
  };

  const handlePressIn = () => {
    if (!isInteractive) return;
    animateTo(0.97);
    if (haptic) hapticImpact();
  };

  const handlePressOut = () => {
    if (!isInteractive) return;
    animateTo(1);
  };

  const handleLongPress = () => {
    if (!onLongPress) return;
    if (haptic) hapticImpact();
    onLongPress();
  };

  const cardContent = (
    <Animated.View style={{ transform: [{ scale }] }}>
      <View style={[styles.container, style]}>
        <LinearGradient
          colors={['rgba(255,255,255,0.12)', 'rgba(255,255,255,0.04)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.inner}>{children}</View>
      </View>
    </Animated.View>
  );

  if (!isInteractive) {
    return cardContent;
  }

  return (
    <Pressable
      onPress={onPress}
      onLongPress={handleLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      delayLongPress={350}
    >
      {cardContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  inner: {
    padding: 16,
  },
});