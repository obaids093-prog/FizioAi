import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
import { COLORS, GRADIENTS } from '../theme';
import ScaleButton from './ScaleButton';

const BAR_FACTORS = [0.42, 0.78, 1.0, 0.64, 0.92, 0.56, 0.74];

/**
 * Animated breathing 3D Coral Mic Orb with pulsing concentric halo rings for PhysioHome.
 */
export function HeroMicOrb({ onPress, accessibilityLabel }) {
  const reducedMotion = useReducedMotion();
  const pulseOuter = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.45);
  const pulseInner = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) return;
    pulseOuter.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 1500, easing: Easing.out(Easing.cubic) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.cubic) })
      ),
      -1,
      false
    );
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.14, { duration: 1500, easing: Easing.out(Easing.cubic) }),
        withTiming(0.46, { duration: 1500, easing: Easing.inOut(Easing.cubic) })
      ),
      -1,
      false
    );
    pulseInner.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [reducedMotion, pulseOuter, pulseOpacity, pulseInner]);

  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseOuter.value }],
    opacity: pulseOpacity.value,
  }));

  const midRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseInner.value }],
  }));

  return (
    <ScaleButton onPress={onPress} accessibilityLabel={accessibilityLabel} depth={4} style={styles.orbRoot}>
      <Animated.View style={[styles.orbOuterRing, outerRingStyle]} pointerEvents="none" />
      <Animated.View style={[styles.orbGlowRing, midRingStyle]} pointerEvents="none" />
      <View style={styles.orbBase3d}>
        <LinearGradient
          colors={GRADIENTS.coralButton}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={styles.orbCap}
        >
          <View style={styles.orbTopGloss} pointerEvents="none" />
          <Ionicons name="mic" size={38} color={COLORS.text} />
        </LinearGradient>
      </View>
    </ScaleButton>
  );
}

function WaveBar({ index, active, factor }) {
  const reducedMotion = useReducedMotion();
  const scaleY = useSharedValue(0.28);

  useEffect(() => {
    if (!active || reducedMotion) {
      scaleY.value = withSpring(0.28, { damping: 16, stiffness: 180 });
      return;
    }
    const baseDur = 240 + (index % 3) * 75;
    scaleY.value = withDelay(
      index * 55,
      withRepeat(
        withSequence(
          withTiming(factor, { duration: baseDur, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.25 + (index % 2) * 0.12, { duration: baseDur, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      )
    );
  }, [active, reducedMotion, index, factor, scaleY]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scaleY.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.waveBar,
        { backgroundColor: active ? COLORS.coralText : COLORS.primaryContainer },
        barStyle,
      ]}
    />
  );
}

/**
 * Compact equalizer strip visualizing active audio recording without needing raw PCM buffers.
 */
export function AudioWaveformBars({ active = false }) {
  return (
    <View style={styles.waveRow} pointerEvents="none">
      {BAR_FACTORS.map((factor, idx) => (
        <WaveBar key={idx} index={idx} active={active} factor={factor} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  orbRoot: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbOuterRing: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 2,
    borderColor: 'rgba(255, 127, 97, 0.45)',
    backgroundColor: 'rgba(255, 127, 97, 0.14)',
  },
  orbGlowRing: {
    position: 'absolute',
    width: 102,
    height: 102,
    borderRadius: 51,
    backgroundColor: 'rgba(255, 127, 97, 0.24)',
  },
  orbBase3d: {
    width: 84,
    height: 86,
    borderRadius: 43,
    backgroundColor: COLORS.coralDepth,
    paddingBottom: 4,
    shadowColor: COLORS.coral,
    shadowOpacity: 0.44,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 9,
  },
  orbCap: {
    flex: 1,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 2,
    borderTopColor: 'rgba(255, 255, 255, 0.65)',
    overflow: 'hidden',
  },
  orbTopGloss: {
    position: 'absolute',
    top: 4,
    left: 16,
    right: 16,
    height: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
  },
  waveBar: {
    width: 3.5,
    height: 22,
    borderRadius: 3,
  },
});
