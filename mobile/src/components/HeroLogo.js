import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { COLORS } from '../theme';
import { logLoginAnim } from '../utils/loginAnimDebug';

/**
 * Animated FizioAI Login Hero Logo (100% UI-thread transforms/opacity for Android, iOS & Web):
 * - Enters with soft scale + fade
 * - 3-second breathing glow ring behind the logo + gentle coral arc shimmer
 * - Spine dots start offset like a bent spine and straighten live:
 *   - Dot 1 straightens on valid email
 *   - Dot 2 straightens on 8+ char password
 *   - Dot 3 aligns & glow brightens when both are valid (or on auth success)
 * - Gentle wave while real auth request runs; short horizontal shake on error
 */
export default function HeroLogo({
  emailValid = false,
  passwordValid = false,
  loading = false,
  success = false,
  shakeKey = 0,
}) {
  const reducedMotion = useReducedMotion();

  // Entrance
  const enterScale = useSharedValue(reducedMotion ? 1 : 0.84);
  const enterOpacity = useSharedValue(reducedMotion ? 1 : 0);

  // 3-second breathing glow loop & coral arc shimmer
  const glowScale = useSharedValue(1);
  const glowBreathOpacity = useSharedValue(0.32);
  const glowBoost = useSharedValue(0);
  const arcShimmer = useSharedValue(0.85);

  // Spine dots alignment progress (0 = bent spine curve, 1 = aligned vertical line)
  const dot1 = useSharedValue(0);
  const dot2 = useSharedValue(0);
  const dot3 = useSharedValue(0);

  // Loading wave & error shake
  const wavePhase = useSharedValue(0);
  const waveActive = useSharedValue(0);
  const dotsShakeX = useSharedValue(0);

  useEffect(() => {
    logLoginAnim('logo_entrance', 'scale 0.84->1 + fade');
    if (reducedMotion) {
      enterScale.value = 1;
      enterOpacity.value = 1;
      return;
    }
    enterScale.value = withSpring(1, { damping: 14, stiffness: 150 });
    enterOpacity.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [reducedMotion, enterScale, enterOpacity]);

  useEffect(() => {
    if (reducedMotion) {
      glowScale.value = 1;
      glowBreathOpacity.value = 0.34;
      arcShimmer.value = 0.95;
      return;
    }

    logLoginAnim('logo_glow_breathing', '3s loop');
    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.98, { duration: 1500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    glowBreathOpacity.value = withRepeat(
      withSequence(
        withTiming(0.58, { duration: 1500, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.24, { duration: 1500, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    logLoginAnim('logo_coral_arc_shimmer', 'gentle opacity pulse');
    arcShimmer.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1350, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.68, { duration: 1350, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, glowScale, glowBreathOpacity, arcShimmer]);

  useEffect(() => {
    const d1 = success || emailValid ? 1 : 0;
    const d2 = success || passwordValid ? 1 : 0;
    const allAligned = success || (emailValid && passwordValid);
    const d3 = allAligned ? 1 : 0;

    logLoginAnim('logo_dots_align', `email=${Boolean(d1)} pw=${Boolean(d2)} all=${Boolean(d3)}`);

    if (reducedMotion) {
      dot1.value = d1;
      dot2.value = d2;
      dot3.value = d3;
      glowBoost.value = allAligned ? 1 : 0;
      return;
    }

    const springCfg = { damping: 14, stiffness: 150 };
    dot1.value = withSpring(d1, springCfg);
    dot2.value = withSpring(d2, springCfg);
    dot3.value = withDelay(allAligned ? 60 : 0, withSpring(d3, springCfg));
    glowBoost.value = withTiming(allAligned ? 1 : 0, { duration: 280 });
  }, [emailValid, passwordValid, success, reducedMotion, dot1, dot2, dot3, glowBoost]);

  useEffect(() => {
    if (!loading || reducedMotion) {
      waveActive.value = withTiming(0, { duration: 160 });
      return;
    }
    logLoginAnim('logo_loading_wave', 'dots wave during request');
    waveActive.value = withTiming(1, { duration: 160 });
    wavePhase.value = 0;
    wavePhase.value = withRepeat(
      withTiming(Math.PI * 2, { duration: 1000, easing: Easing.linear }),
      -1,
      false
    );
  }, [loading, reducedMotion, waveActive, wavePhase]);

  useEffect(() => {
    if (shakeKey === 0 || reducedMotion) return;
    dotsShakeX.value = withSequence(
      withTiming(-5, { duration: 45 }),
      withTiming(5, { duration: 45 }),
      withTiming(-4, { duration: 45 }),
      withTiming(4, { duration: 45 }),
      withTiming(0, { duration: 40 })
    );
  }, [shakeKey, reducedMotion, dotsShakeX]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [{ scale: enterScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value + glowBoost.value * 0.14 }],
    opacity: Math.min(0.95, glowBreathOpacity.value + glowBoost.value * 0.36),
    backgroundColor: interpolateColor(
      glowBoost.value,
      [0, 1],
      ['rgba(255, 255, 255, 0.78)', 'rgba(189, 232, 220, 0.95)']
    ),
  }));

  // 3 spine dots: bent curve (+3.5, -4.5, +3.5) -> aligned straight line (0, 0, 0)
  const dot1Style = useAnimatedStyle(() => {
    const offset = 3.5 * (1 - dot1.value);
    const wave = waveActive.value * Math.sin(wavePhase.value) * 3.0;
    return {
      transform: [
        { translateX: offset + dotsShakeX.value + wave },
        { scale: 0.92 + 0.08 * dot1.value },
      ],
    };
  });

  const dot2Style = useAnimatedStyle(() => {
    const offset = -4.5 * (1 - dot2.value);
    const wave = waveActive.value * Math.sin(wavePhase.value + 1.1) * 3.0;
    return {
      transform: [
        { translateX: offset + dotsShakeX.value + wave },
        { scale: 1.06 - 0.06 * dot2.value },
      ],
    };
  });

  const dot3Style = useAnimatedStyle(() => {
    const offset = 3.5 * (1 - dot3.value);
    const wave = waveActive.value * Math.sin(wavePhase.value + 2.2) * 3.0;
    return {
      transform: [
        { translateX: offset + dotsShakeX.value + wave },
        { scale: 0.92 + 0.08 * dot3.value },
      ],
    };
  });

  const arcStyle = useAnimatedStyle(() => ({
    opacity: arcShimmer.value,
  }));

  return (
    <Animated.View style={[styles.wrap, containerStyle]}>
      <Animated.View style={[styles.glowHalo, glowStyle]} />
      <View style={styles.box}>
        <View style={styles.markRow}>
          <View style={styles.dotsCol}>
            <Animated.View style={[styles.dot, dot1Style]} />
            <Animated.View style={[styles.dot, dot2Style]} />
            <Animated.View style={[styles.dot, dot3Style]} />
          </View>
          <Animated.View style={arcStyle}>
            <Svg width={18} height={38} viewBox="0 0 18 38" fill="none">
              <Path
                d="M4 4C14 12 14 26 4 34"
                stroke={COLORS.coral}
                strokeWidth={5.2}
                strokeLinecap="round"
              />
            </Svg>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 72,
    height: 72,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  glowHalo: {
    position: 'absolute',
    width: 86,
    height: 86,
    borderRadius: 28,
  },
  box: {
    width: 70,
    height: 70,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.90)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  markRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dotsCol: {
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 36,
    paddingHorizontal: 5,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: COLORS.primary,
  },
});
