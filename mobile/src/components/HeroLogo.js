import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Animated FizioAI hero logo mark:
 * - Gentle floating loop + soft glow pulse (disabled if Reduce Motion is on)
 * - Spine dots start slightly curved (cx: 26, 19, 26) and animate to a
 *   perfectly straight aligned line (cx: 24, 24, 24) when `aligned` is true.
 */
export default function HeroLogo({ aligned = false }) {
  const reducedMotion = useReducedMotion();

  const floatY = useSharedValue(0);
  const glowScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0.28);
  const alignProgress = useSharedValue(aligned ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      floatY.value = 0;
      glowScale.value = 1;
      glowOpacity.value = 0.28;
      return;
    }

    floatY.value = withRepeat(
      withSequence(
        withTiming(-4, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(3, { duration: 1800, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.14, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.98, { duration: 1600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );

    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.42, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.2, { duration: 1600, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      true
    );
  }, [reducedMotion, floatY, glowScale, glowOpacity]);

  useEffect(() => {
    const target = aligned ? 1 : 0;
    if (reducedMotion) {
      alignProgress.value = target;
    } else {
      alignProgress.value = withSpring(target, { damping: 14, stiffness: 140 });
    }
  }, [aligned, reducedMotion, alignProgress]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
    opacity: glowOpacity.value,
  }));

  const topDotProps = useAnimatedProps(() => ({
    cx: 26 - 2 * alignProgress.value,
    r: 5.5 + 0.5 * alignProgress.value,
  }));

  const midDotProps = useAnimatedProps(() => ({
    cx: 19 + 5 * alignProgress.value,
    r: 6.5 - 0.5 * alignProgress.value,
  }));

  const botDotProps = useAnimatedProps(() => ({
    cx: 26 - 2 * alignProgress.value,
    r: 5.5 + 0.5 * alignProgress.value,
  }));

  return (
    <Animated.View style={[styles.wrap, containerStyle]}>
      <Animated.View style={[styles.glowHalo, glowStyle]} />
      <View style={styles.box}>
        <Svg width={42} height={42} viewBox="0 0 64 64" fill="none">
          <AnimatedCircle cy={16} fill="#1E3FAE" animatedProps={topDotProps} />
          <AnimatedCircle cy={32} fill="#1E3FAE" animatedProps={midDotProps} />
          <AnimatedCircle cy={48} fill="#1E3FAE" animatedProps={botDotProps} />
          <Path
            d="M40 14C49 23 49 41 40 50"
            stroke="#1E3FAE"
            strokeWidth={6}
            strokeLinecap="round"
          />
        </Svg>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  glowHalo: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
  },
  box: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#122A7A',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
});
