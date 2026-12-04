import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/**
 * Smooth 60fps staggered spring-up entrance container using UI-thread shared values.
 * Caps delay so long lists feel snappy immediately.
 */
export function AnimatedEnter({
  children,
  index = 0,
  offsetY = 16,
  delayStep = 48,
  maxDelay = 320,
  style,
}) {
  const reducedMotion = useReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : offsetY);
  const scale = useSharedValue(reducedMotion ? 1 : 0.975);

  useEffect(() => {
    if (reducedMotion) {
      opacity.value = 1;
      translateY.value = 0;
      scale.value = 1;
      return;
    }
    const delay = Math.min(index * delayStep, maxDelay);
    opacity.value = withDelay(delay, withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }));
    translateY.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 170 }));
    scale.value = withDelay(delay, withSpring(1, { damping: 20, stiffness: 185 }));
  }, [reducedMotion, index, delayStep, maxDelay, opacity, translateY, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

/**
 * Diagonal glossy shimmer light sweep overlay for 3D buttons and skeleton cards.
 */
export function ShimmerSweep({
  active = true,
  width = 110,
  duration = 1200,
  pauseMs = 3200,
  tint = 'rgba(255, 255, 255, 0.32)',
}) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(-1);

  useEffect(() => {
    if (!active || reducedMotion) {
      progress.value = -1;
      return;
    }
    progress.value = -1;
    progress.value = withRepeat(
      withSequence(
        withTiming(2.2, { duration, easing: Easing.inOut(Easing.cubic) }),
        withDelay(pauseMs, withTiming(-1, { duration: 0 }))
      ),
      -1,
      false
    );
  }, [active, reducedMotion, duration, pauseMs, progress]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.value * 210 }, { skewX: '-22deg' }],
  }));

  if (!active || reducedMotion) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.sheenStrip, { width }, shimmerStyle]}>
        <LinearGradient
          colors={['transparent', tint, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheenStrip: {
    position: 'absolute',
    top: -12,
    bottom: -12,
    left: 0,
  },
});
