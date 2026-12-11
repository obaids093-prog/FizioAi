import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../theme';
import { resolveExerciseImage } from '../services/exerciseImages';

function renderStaticBase(area, stroke) {
  if (area === 'back') {
    return (
      <>
        <Line x1="14" y1="46" x2="50" y2="46" stroke={COLORS.primaryTintStrong} strokeWidth="3.5" strokeLinecap="round" />
        <Circle cx="20" cy="24" r="5" fill={stroke} />
      </>
    );
  }
  if (area === 'shoulder' || area === 'neck') {
    return (
      <>
        <Circle cx="32" cy="18" r="6" fill={stroke} />
        <Line x1="32" y1="24" x2="32" y2="46" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
      </>
    );
  }
  if (area === 'ankle' || area === 'wrist') {
    return <Line x1="20" y1="18" x2="26" y2="40" stroke={stroke} strokeWidth="4.5" strokeLinecap="round" />;
  }
  return (
    <>
      <Circle cx="20" cy="19" r="5" fill={stroke} />
      <Line x1="16" y1="42" x2="34" y2="42" stroke={stroke} strokeWidth="4.5" strokeLinecap="round" />
    </>
  );
}

function renderMovingLimb(area, accent) {
  if (area === 'back') {
    return <Path d="M24 28 C30 34 38 34 46 32" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" />;
  }
  if (area === 'shoulder' || area === 'neck') {
    return <Path d="M20 32 L32 28 L46 21" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" />;
  }
  if (area === 'ankle' || area === 'wrist') {
    return (
      <>
        <Line x1="26" y1="40" x2="46" y2="38" stroke={accent} strokeWidth="4.5" strokeLinecap="round" />
        <Circle cx="26" cy="40" r="4" fill={accent} />
      </>
    );
  }
  return (
    <>
      <Line x1="34" y1="42" x2="45" y2="27" stroke={accent} strokeWidth="4.5" strokeLinecap="round" />
      <Circle cx="34" cy="42" r="4" fill={accent} />
    </>
  );
}

/**
 * Motion-loop anatomical guide per body region using UI-thread View transforms over crisp SVGs.
 */
export function ExerciseIllustration({ area = 'knee', size = 64 }) {
  const reducedMotion = useReducedMotion();
  const motion = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      motion.value = 0;
      return;
    }
    motion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1150, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1150, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, motion]);

  const limbMotionStyle = useAnimatedStyle(() => {
    if (area === 'back') {
      return { transform: [{ translateY: -motion.value * 4 }] };
    }
    if (area === 'shoulder' || area === 'neck') {
      return { transform: [{ rotate: `${-motion.value * 14}deg` }] };
    }
    if (area === 'ankle' || area === 'wrist') {
      return { transform: [{ rotate: `${motion.value * 16}deg` }] };
    }
    return { transform: [{ rotate: `${-motion.value * 12}deg` }] };
  });

  const pulseDotStyle = useAnimatedStyle(() => ({
    opacity: 0.45 + motion.value * 0.55,
    transform: [{ scale: 0.9 + motion.value * 0.25 }],
  }));

  return (
    <View
      style={[
        styles.frame,
        { width: size, height: size, borderRadius: Math.round(size * 0.28) },
      ]}
    >
      <Svg width={size * 0.82} height={size * 0.82} viewBox="0 0 64 64">
        <Rect x="4" y="4" width="56" height="56" rx="14" fill={COLORS.primaryTint} />
        {renderStaticBase(area, COLORS.primary)}
      </Svg>

      <Animated.View style={[StyleSheet.absoluteFill, styles.centerOverlay, limbMotionStyle]} pointerEvents="none">
        <Svg width={size * 0.82} height={size * 0.82} viewBox="0 0 64 64">
          {renderMovingLimb(area, COLORS.coral)}
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.liveMotionDot, pulseDotStyle]} pointerEvents="none" />
    </View>
  );
}

export function ExerciseMedia({ exercise, bodyArea, size = 72 }) {
  const [failed, setFailed] = useState(false);
  const uri = resolveExerciseImage(exercise);

  if (!uri || failed) {
    return <ExerciseIllustration area={bodyArea} size={size} />;
  }

  return (
    <View style={{ width: size, height: size, borderRadius: 18, overflow: 'hidden' }}>
      <Image
        source={{ uri }}
        style={{ width: size, height: size, backgroundColor: COLORS.primaryTint }}
        resizeMode="cover"
        onError={() => setFailed(true)}
      />
      <View style={styles.photoBevel} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.primaryTintStrong,
    position: 'relative',
    overflow: 'hidden',
  },
  centerOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveMotionDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.coral,
  },
  photoBevel: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.72)',
  },
});
