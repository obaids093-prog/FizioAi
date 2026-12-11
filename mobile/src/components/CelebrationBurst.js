import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONTS } from '../theme';

const PARTICLES = [
  { id: 'p1', dx: -95, dy: -110, rot: -35, color: COLORS.coral, size: 11, delay: 0 },
  { id: 'p2', dx: -48, dy: -135, rot: 40, color: COLORS.primary, size: 9, delay: 40 },
  { id: 'p3', dx: 0, dy: -145, rot: -20, color: COLORS.coralDark, size: 12, delay: 20 },
  { id: 'p4', dx: 52, dy: -132, rot: 55, color: COLORS.primaryContainer, size: 10, delay: 50 },
  { id: 'p5', dx: 98, dy: -105, rot: -45, color: COLORS.coral, size: 11, delay: 30 },
  { id: 'p6', dx: -115, dy: -55, rot: 25, color: COLORS.primaryTintStrong, size: 9, delay: 70 },
  { id: 'p7', dx: 115, dy: -52, rot: -30, color: COLORS.peachStrong, size: 10, delay: 60 },
  { id: 'p8', dx: -68, dy: -82, rot: 65, color: COLORS.primary, size: 8, delay: 90 },
  { id: 'p9', dx: 72, dy: -84, rot: -60, color: COLORS.coral, size: 8, delay: 80 },
];

function ConfettiDot({ item, trigger }) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!trigger || reducedMotion) {
      progress.value = 0;
      opacity.value = 0;
      return;
    }
    progress.value = 0;
    opacity.value = 0;
    progress.value = withDelay(
      item.delay,
      withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })
    );
    opacity.value = withDelay(
      item.delay,
      withSequence(
        withTiming(1, { duration: 140 }),
        withDelay(580, withTiming(0, { duration: 380 }))
      )
    );
  }, [trigger, reducedMotion, item.delay, progress, opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: progress.value * item.dx },
      { translateY: progress.value * item.dy },
      { rotate: `${progress.value * item.rot}deg` },
      { scale: 0.6 + (1 - progress.value * 0.4) },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: item.size,
          height: item.size,
          borderRadius: item.id.endsWith('2') || item.id.endsWith('6') ? item.size / 2 : 3,
          backgroundColor: item.color,
        },
        animStyle,
      ]}
    />
  );
}

/**
 * Non-blocking Mint & Coral celebration burst shown when patient hits 100% daily completion.
 */
export default function CelebrationBurst({ visible, isUr = false }) {
  const badgeScale = useSharedValue(0.8);
  const badgeOpacity = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      badgeScale.value = 0.8;
      badgeOpacity.value = 0;
      return;
    }
    badgeOpacity.value = withSequence(
      withTiming(1, { duration: 180 }),
      withDelay(1800, withTiming(0, { duration: 320 }))
    );
    badgeScale.value = withSequence(
      withSpring(1, { damping: 12, stiffness: 210 }),
      withDelay(1800, withTiming(0.92, { duration: 300 }))
    );
  }, [visible, badgeScale, badgeOpacity]);

  const bannerStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [{ scale: badgeScale.value }],
  }));

  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <View style={styles.origin}>
        {PARTICLES.map((item) => (
          <ConfettiDot key={item.id} item={item} trigger={visible} />
        ))}
      </View>

      <Animated.View style={[styles.banner, bannerStyle]}>
        <Ionicons name="trophy" size={22} color={COLORS.coral} />
        <Text style={[styles.bannerText, isUr && styles.urdu]}>
          {isUr ? 'شاباش! آج کی تمام ورزشیں مکمل' : "100% Complete — Great Job Today!"}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 40,
  },
  origin: {
    position: 'relative',
    width: 1,
    height: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    position: 'absolute',
  },
  banner: {
    marginTop: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  bannerText: {
    fontFamily: FONTS.extraBold,
    fontSize: 14,
    color: COLORS.text,
  },
  urdu: {
    fontFamily: FONTS.urduBold,
    lineHeight: 28,
  },
});
