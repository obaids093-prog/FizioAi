import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { COLORS, GRADIENTS } from '../theme';
import { logLoginAnim } from '../utils/loginAnimDebug';

function clampParallax(val) {
  'worklet';
  return Math.max(-12, Math.min(12, val));
}

/**
 * Login-only animated background:
 * - Mint-to-peach gradient
 * - 3 large blurred soft circles drifting in 12s / 15s / 18s loops
 * - 2 small glossy spheres floating in the top-right corner area away from title/card
 * - Gyroscope tilt parallax (max 12px) with spring smoothing + Accelerometer fallback
 * - Full-screen mint ripple on real auth success
 */
export default function LoginAmbientBackground({
  children,
  success = false,
  onRippleComplete,
}) {
  const reducedMotion = useReducedMotion();

  // Parallax offsets (clamped max 12px)
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);

  // 3 large drift loops (12s, 15s, 18s)
  const mintDrift = useSharedValue(0);
  const aquaDrift = useSharedValue(0);
  const peachDrift = useSharedValue(0);

  // 2 small glossy sphere float loops
  const sphere1Float = useSharedValue(0);
  const sphere2Float = useSharedValue(0);

  // Success ripple from logo across whole screen
  const rippleScale = useSharedValue(0);
  const rippleOpacity = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      mintDrift.value = 0;
      aquaDrift.value = 0;
      peachDrift.value = 0;
      sphere1Float.value = 0;
      sphere2Float.value = 0;
      return;
    }

    logLoginAnim('background_blobs_drift', 'loops 12s / 15s / 18s');
    mintDrift.value = withRepeat(
      withTiming(1, { duration: 12000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    aquaDrift.value = withRepeat(
      withTiming(1, { duration: 15000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    peachDrift.value = withRepeat(
      withTiming(1, { duration: 18000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );

    logLoginAnim('glossy_spheres_float', 'top-right corner safe zone');
    sphere1Float.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4200, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
    sphere2Float.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 5100, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 5100, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [reducedMotion, mintDrift, aquaDrift, peachDrift, sphere1Float, sphere2Float]);

  useEffect(() => {
    if (reducedMotion || Platform.OS === 'web') {
      tiltX.value = 0;
      tiltY.value = 0;
      return undefined;
    }

    let sub = null;
    let active = true;
    let accX = 0;
    let accY = 0;

    (async () => {
      try {
        const gyroAvail = await Gyroscope.isAvailableAsync();
        if (!active) return;
        if (gyroAvail) {
          logLoginAnim('gyroscope_tilt_parallax', 'Gyroscope active (max 12px)');
          Gyroscope.setUpdateInterval(50);
          sub = Gyroscope.addListener(({ x, y }) => {
            accX = Math.max(-12, Math.min(12, accX * 0.96 + y * 9.5));
            accY = Math.max(-12, Math.min(12, accY * 0.96 + x * 9.5));
            tiltX.value = withSpring(accX, { damping: 20, stiffness: 100 });
            tiltY.value = withSpring(accY, { damping: 20, stiffness: 100 });
          });
          return;
        }

        const accelAvail = await Accelerometer.isAvailableAsync();
        if (!active || !accelAvail) return;
        logLoginAnim('gyroscope_tilt_parallax', 'Accelerometer tilt fallback (max 12px)');
        Accelerometer.setUpdateInterval(50);
        sub = Accelerometer.addListener(({ x, y }) => {
          const targetX = Math.max(-12, Math.min(12, x * 18));
          const targetY = Math.max(-12, Math.min(12, (y + 0.5) * 14));
          tiltX.value = withSpring(targetX, { damping: 20, stiffness: 100 });
          tiltY.value = withSpring(targetY, { damping: 20, stiffness: 100 });
        });
      } catch {
        // Sensor unavailable on this device
      }
    })();

    return () => {
      active = false;
      if (sub) sub.remove();
    };
  }, [reducedMotion, tiltX, tiltY]);

  useEffect(() => {
    if (!success) {
      rippleScale.value = 0;
      rippleOpacity.value = 0;
      return;
    }
    logLoginAnim('success_mint_ripple', 'expanding from logo');
    if (reducedMotion) {
      if (onRippleComplete) onRippleComplete();
      return;
    }

    rippleOpacity.value = withSequence(
      withTiming(0.45, { duration: 140 }),
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) })
    );
    rippleScale.value = withTiming(
      24,
      { duration: 540, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished && onRippleComplete) {
          runOnJS(onRippleComplete)();
        }
      }
    );
  }, [success, reducedMotion, rippleScale, rippleOpacity, onRippleComplete]);

  const mintOrbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -18 + mintDrift.value * 36 + clampParallax(tiltX.value * 0.85) },
      { translateY: -14 + mintDrift.value * 26 + clampParallax(tiltY.value * 0.85) },
    ],
  }));

  const aquaOrbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: 20 - aquaDrift.value * 38 + clampParallax(tiltX.value * 0.65) },
      { translateY: -12 + aquaDrift.value * 28 + clampParallax(tiltY.value * 0.65) },
    ],
  }));

  const peachOrbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: 16 - peachDrift.value * 32 + clampParallax(tiltX.value) },
      { translateY: 18 - peachDrift.value * 34 + clampParallax(tiltY.value) },
    ],
  }));

  // Glossy spheres constrained to +/-5px vertical float and max +/-12px tilt inside top-right corner
  const sphere1Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: sphere1Float.value * 4 + clampParallax(tiltX.value * 0.8) },
      { translateY: -4 + sphere1Float.value * 8 + clampParallax(tiltY.value * 0.8) },
    ],
  }));

  const sphere2Style = useAnimatedStyle(() => ({
    transform: [
      { translateX: -sphere2Float.value * 4 + clampParallax(tiltX.value * 0.6) },
      { translateY: 4 - sphere2Float.value * 8 + clampParallax(tiltY.value * 0.6) },
    ],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: rippleOpacity.value,
    transform: [{ scale: rippleScale.value }],
  }));

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={GRADIENTS.mintToPeach}
        locations={GRADIENTS.mintToPeachLocations}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* 3 large drifting blurred circles + 2 small top-right glossy spheres */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[styles.largeOrbWrap, styles.mintPos, mintOrbStyle]}>
          <Svg width={290} height={290} viewBox="0 0 290 290">
            <Defs>
              <RadialGradient id="lgMint" cx="45%" cy="45%" r="50%">
                <Stop offset="0%" stopColor={COLORS.primary} stopOpacity="0.22" />
                <Stop offset="60%" stopColor="#65CBB9" stopOpacity="0.10" />
                <Stop offset="100%" stopColor="#D9F3EE" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="145" cy="145" r="145" fill="url(#lgMint)" />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.largeOrbWrap, styles.aquaPos, aquaOrbStyle]}>
          <Svg width={270} height={270} viewBox="0 0 270 270">
            <Defs>
              <RadialGradient id="lgAqua" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#5EEAD4" stopOpacity="0.22" />
                <Stop offset="62%" stopColor="#BDE8DC" stopOpacity="0.11" />
                <Stop offset="100%" stopColor="#D9F3EE" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="135" cy="135" r="135" fill="url(#lgAqua)" />
          </Svg>
        </Animated.View>

        <Animated.View style={[styles.largeOrbWrap, styles.peachPos, peachOrbStyle]}>
          <Svg width={310} height={310} viewBox="0 0 310 310">
            <Defs>
              <RadialGradient id="lgPeach" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor={COLORS.coral} stopOpacity="0.24" />
                <Stop offset="60%" stopColor="#FFC4A8" stopOpacity="0.11" />
                <Stop offset="100%" stopColor="#FFD9C2" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="155" cy="155" r="155" fill="url(#lgPeach)" />
          </Svg>
        </Animated.View>

        {/* Glossy sphere 1: tucked cleanly in extreme top-right corner above language pill */}
        <Animated.View style={[styles.glossyWrap, styles.sphere1Pos, sphere1Style]}>
          <Svg width={44} height={44} viewBox="0 0 44 44">
            <Defs>
              <RadialGradient id="gloss1" cx="32%" cy="28%" r="65%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <Stop offset="45%" stopColor="#BDE8DC" stopOpacity="0.52" />
                <Stop offset="100%" stopColor="#1F8F7E" stopOpacity="0.18" />
              </RadialGradient>
            </Defs>
            <Circle cx="22" cy="22" r="19" fill="url(#gloss1)" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
          </Svg>
        </Animated.View>

        {/* Glossy sphere 2: tucked on far-right edge clear of HeroLogo and centered title */}
        <Animated.View style={[styles.glossyWrap, styles.sphere2Pos, sphere2Style]}>
          <Svg width={30} height={30} viewBox="0 0 30 30">
            <Defs>
              <RadialGradient id="gloss2" cx="32%" cy="28%" r="65%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                <Stop offset="48%" stopColor="#FFD9C2" stopOpacity="0.52" />
                <Stop offset="100%" stopColor="#FF7F61" stopOpacity="0.20" />
              </RadialGradient>
            </Defs>
            <Circle cx="15" cy="15" r="13" fill="url(#gloss2)" stroke="rgba(255,255,255,0.65)" strokeWidth="1" />
          </Svg>
        </Animated.View>
      </View>

      {children}

      {/* Full-screen mint success ripple expanding from logo */}
      <View style={styles.rippleLayer} pointerEvents="none">
        <Animated.View style={[styles.successRipple, rippleStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#D9F3EE',
  },
  largeOrbWrap: {
    position: 'absolute',
  },
  mintPos: {
    top: -60,
    left: -70,
  },
  aquaPos: {
    top: 220,
    right: -95,
  },
  peachPos: {
    bottom: -70,
    right: -60,
  },
  glossyWrap: {
    position: 'absolute',
  },
  sphere1Pos: {
    top: -12,
    right: 6,
  },
  sphere2Pos: {
    top: 124,
    right: -14,
  },
  rippleLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingTop: 105,
  },
  successRipple: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.primary,
  },
});
