import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

let autofillInjected = false;
export function ensureWebAutofillFix() {
  if (Platform.OS !== 'web' || autofillInjected || typeof document === 'undefined') return;
  autofillInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    input:-webkit-autofill,
    input:-webkit-autofill:hover,
    input:-webkit-autofill:focus,
    input:-webkit-autofill:active {
      -webkit-box-shadow: 0 0 0 1000px transparent inset !important;
      box-shadow: 0 0 0 1000px transparent inset !important;
      -webkit-text-fill-color: #101A3A !important;
      transition: background-color 99999s ease-in-out 0s !important;
      background-color: transparent !important;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Segmented Log In | Create Account switch with spring-animated sliding pill.
 */
export function SlidingAuthSwitch({ mode, loginLabel, signupLabel, onSwitch }) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const pillX = useSharedValue(mode === 'signup' ? 1 : 0);

  useEffect(() => {
    const target = mode === 'signup' ? 1 : 0;
    pillX.value = reducedMotion
      ? target
      : withSpring(target, { damping: 18, stiffness: 180 });
  }, [mode, reducedMotion, pillX]);

  const pillWidth = trackWidth > 8 ? (trackWidth - 8) / 2 : 0;

  const pillStyle = useAnimatedStyle(() => ({
    width: pillWidth,
    transform: [{ translateX: pillX.value * pillWidth }],
  }));

  return (
    <View
      style={styles.switchTrack}
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
    >
      {pillWidth > 0 && <Animated.View style={[styles.switchPill, pillStyle]} />}
      <Pressable style={styles.switchBtn} onPress={() => onSwitch('login')}>
        <Text style={[styles.switchText, mode === 'login' && styles.switchTextActive]}>
          {loginLabel}
        </Text>
      </Pressable>
      <Pressable style={styles.switchBtn} onPress={() => onSwitch('signup')}>
        <Text style={[styles.switchText, mode === 'signup' && styles.switchTextActive]}>
          {signupLabel}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * 60px floating-label input with animated focus border/glow, error shake, and autofill fix.
 */
export function AuthInput({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize = 'sentences',
  secureTextEntry = false,
  hasError = false,
  shakeKey = 0,
  staggerIndex = 0,
  isUr = false,
  rightToggle,
}) {
  const reducedMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);

  const focusAnim = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const enterOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const enterY = useSharedValue(reducedMotion ? 0 : 12);

  useEffect(() => {
    ensureWebAutofillFix();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const delay = staggerIndex * 60;
    enterOpacity.value = withDelay(delay, withTiming(1, { duration: 260 }));
    enterY.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 160 }));
  }, [reducedMotion, staggerIndex, enterOpacity, enterY]);

  useEffect(() => {
    const target = focused ? 1 : 0;
    focusAnim.value = reducedMotion
      ? target
      : withTiming(target, { duration: 150 });
  }, [focused, reducedMotion, focusAnim]);

  useEffect(() => {
    if (!hasError || shakeKey === 0 || reducedMotion) return;
    shakeX.value = withSequence(
      withTiming(-8, { duration: 45 }),
      withTiming(8, { duration: 45 }),
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 45 }),
      withTiming(-3, { duration: 40 }),
      withTiming(0, { duration: 40 })
    );
  }, [hasError, shakeKey, reducedMotion, shakeX]);

  const shellStyle = useAnimatedStyle(() => {
    const borderColor = hasError
      ? COLORS.error
      : interpolateColor(focusAnim.value, [0, 1], [COLORS.outline, COLORS.primary]);
    const backgroundColor = interpolateColor(focusAnim.value, [0, 1], [COLORS.bg, COLORS.card]);
    return {
      borderColor,
      borderWidth: hasError || focused ? 1.8 : 1.2,
      backgroundColor,
      opacity: enterOpacity.value,
      transform: [{ translateY: enterY.value }, { translateX: shakeX.value }],
    };
  });

  const iconColor = hasError ? COLORS.error : COLORS.primary;
  const labelColor = hasError ? COLORS.errorText : COLORS.muted;

  return (
    <Animated.View style={[styles.inputShell, focused && styles.inputFocusGlow, shellStyle]}>
      <Ionicons name={icon} size={20} color={iconColor} />
      <View style={styles.inputCol}>
        <Text style={[styles.floatingLabel, { color: labelColor }, isUr && styles.rtlText]}>
          {label}
        </Text>
        <TextInput
          style={[
            styles.inputControl,
            isUr && { textAlign: 'right' },
            Platform.OS === 'web' && styles.webInputReset,
          ]}
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          placeholderTextColor={COLORS.muted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          secureTextEntry={secureTextEntry}
          underlineColorAndroid="transparent"
        />
      </View>
      {rightToggle || null}
    </Animated.View>
  );
}

/**
 * 4-segment password strength meter animated smoothly on UI thread.
 */
export function PasswordStrengthMeter({ password, strength, isUr }) {
  const reducedMotion = useReducedMotion();
  const scoreAnim = useSharedValue(0);

  useEffect(() => {
    scoreAnim.value = reducedMotion
      ? strength.score
      : withSpring(strength.score, { damping: 16, stiffness: 160 });
  }, [strength.score, reducedMotion, scoreAnim]);

  if (!password) return null;

  return (
    <View style={styles.strengthBox}>
      <View style={styles.strengthGrid}>
        {[1, 2, 3, 4].map((idx) => (
          <StrengthSegment
            key={idx}
            index={idx}
            scoreAnim={scoreAnim}
            activeColor={strength.color}
          />
        ))}
      </View>
      <View style={styles.strengthMeta}>
        <Text style={[styles.strengthLabel, { color: strength.color }]}>
          {isUr ? strength.labelUr : strength.label}
        </Text>
        <Text style={styles.strengthHint}>
          {isUr ? 'کم از کم 8 حروف' : '8+ characters'}
        </Text>
      </View>
    </View>
  );
}

function StrengthSegment({ index, scoreAnim, activeColor }) {
  const segStyle = useAnimatedStyle(() => {
    const active = scoreAnim.value >= index - 0.35;
    return {
      backgroundColor: active ? activeColor : COLORS.surfaceLow,
      transform: [{ scaleY: active ? 1 : 0.85 }],
    };
  });
  return <Animated.View style={[styles.strengthSeg, segStyle]} />;
}

/**
 * 58px primary CTA button with 0.97 press scale and spinning ring loading state.
 */
export function AnimatedCtaButton({ label, loadingLabel, loading, onPress }) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!loading || reducedMotion) {
      spin.value = 0;
      return;
    }
    spin.value = withRepeat(
      withTiming(360, { duration: 900, easing: Easing.linear }),
      -1,
      false
    );
  }, [loading, reducedMotion, spin]);

  const btnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: loading ? 0.95 : 1,
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const handlePressIn = () => {
    if (!reducedMotion && !loading) scale.value = withSpring(0.97, { damping: 16, stiffness: 300 });
  };
  const handlePressOut = () => {
    if (!reducedMotion) scale.value = withSpring(1, { damping: 16, stiffness: 300 });
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading}
      accessibilityLabel={loading ? loadingLabel : label}
    >
      <Animated.View style={[styles.ctaBtn, btnStyle]}>
        {loading ? (
          <>
            <Animated.View style={[styles.spinnerRing, spinnerStyle]} />
            <Text style={styles.ctaText}>{loadingLabel}</Text>
          </>
        ) : (
          <>
            <Text style={styles.ctaText}>{label}</Text>
            <Ionicons name="arrow-forward" size={20} color="#fff" />
          </>
        )}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Stitch Screen 15 Auth Success Card with animated SVG check draw.
 */
export function AuthSuccessCard({ isUr, onContinue }) {
  const reducedMotion = useReducedMotion();
  const checkOffset = useSharedValue(reducedMotion ? 0 : 40);
  const circleScale = useSharedValue(reducedMotion ? 1 : 0.7);
  const barProgress = useSharedValue(reducedMotion ? 1 : 0.15);

  useEffect(() => {
    if (reducedMotion) return;
    circleScale.value = withSpring(1, { damping: 12, stiffness: 150 });
    checkOffset.value = withDelay(
      140,
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) })
    );
    barProgress.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [reducedMotion, circleScale, checkOffset, barProgress]);

  const circleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: circleScale.value }],
  }));

  const checkProps = useAnimatedProps(() => ({
    strokeDashoffset: checkOffset.value,
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${Math.round(barProgress.value * 100)}%`,
  }));

  return (
    <View style={styles.successCard}>
      <Animated.View style={[styles.successOuterRing, circleStyle]}>
        <View style={styles.successInnerCircle}>
          <Svg width={34} height={34} viewBox="0 0 34 34" fill="none">
            <AnimatedPath
              d="M8 17.5L14 23.5L26 11.5"
              stroke="#FFFFFF"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="40"
              animatedProps={checkProps}
            />
          </Svg>
        </View>
      </Animated.View>

      <Text style={[styles.successTitle, isUr && styles.rtlText]}>
        {isUr ? 'خوش آمدید، شروع کرنے کے لیے تیار' : 'Welcome, ready to start'}
      </Text>
      <Text style={[styles.successSub, isUr && styles.rtlText]}>
        {isUr
          ? 'آپ کے مریضوں اور اردو ورزش پلانز لوڈ ہو رہے ہیں۔'
          : 'Loading your patients and Urdu voice exercise plans.'}
      </Text>

      <View style={styles.successBarTrack}>
        <Animated.View style={[styles.successBarFill, barStyle]} />
      </View>
      <Text style={styles.successProgressLbl}>
        {isUr ? 'ڈیش بورڈ کھل رہا ہے...' : 'Opening clinic dashboard...'}
      </Text>

      <TouchableOpacity style={styles.ctaBtn} onPress={onContinue} activeOpacity={0.9}>
        <Text style={styles.ctaText}>{isUr ? 'ہوم پر جائیں' : 'Continue to Home'}</Text>
        <Ionicons name="arrow-forward" size={20} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

/**
 * Stitch Screen 13 Envelope illustration in royal blue tones.
 */
export function ForgotEnvelopeIllustration() {
  return (
    <View style={styles.envWrap}>
      <Svg width={64} height={64} viewBox="0 0 64 64" fill="none">
        <Rect x={8} y={16} width={48} height={34} rx={8} fill="#DCE6FA" />
        <Path
          d="M8 24C8 19.5817 11.5817 16 16 16H48C52.4183 16 56 19.5817 56 24V26L34.5 39.4C32.96 40.36 31.04 40.36 29.5 39.4L8 26V24Z"
          fill="#1E3FAE"
        />
        <Circle cx={49} cy={17} r={7} fill="#3256C7" />
        <Path
          d="M46 17L48.2 19.2L52.5 14.8"
          stroke="#FFFFFF"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  switchTrack: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 999,
    padding: 4,
  },
  switchPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  switchBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  switchText: {
    fontFamily: FONTS.bold,
    fontSize: 13,
    color: COLORS.muted,
  },
  switchTextActive: {
    color: '#FFFFFF',
  },
  inputShell: {
    height: 60,
    borderRadius: 18,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inputFocusGlow: {
    shadowColor: COLORS.primary,
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 2,
  },
  inputCol: {
    flex: 1,
    justifyContent: 'center',
    minWidth: 0,
  },
  floatingLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 11,
    lineHeight: 15,
  },
  inputControl: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 0,
    marginTop: 2,
    backgroundColor: 'transparent',
  },
  webInputReset: {
    outlineStyle: 'none',
  },
  rtlText: {
    textAlign: 'right',
    fontFamily: FONTS.urduRegular,
  },
  strengthBox: {
    gap: 6,
  },
  strengthGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  strengthSeg: {
    flex: 1,
    height: 6,
    borderRadius: 999,
  },
  strengthMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  strengthLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
  },
  strengthHint: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.muted,
  },
  ctaBtn: {
    width: '100%',
    minHeight: 58,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  ctaText: {
    fontFamily: FONTS.bold,
    fontSize: 15,
    color: '#FFFFFF',
  },
  spinnerRing: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: COLORS.primaryTint,
    borderTopColor: '#FFFFFF',
  },
  successCard: {
    alignItems: 'center',
    paddingVertical: 8,
    gap: 16,
  },
  successOuterRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successInnerCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  successTitle: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    color: COLORS.text,
    textAlign: 'center',
  },
  successSub: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 22,
  },
  successBarTrack: {
    width: '100%',
    height: 6,
    borderRadius: 999,
    backgroundColor: COLORS.primaryTint,
    overflow: 'hidden',
  },
  successBarFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  successProgressLbl: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    color: COLORS.muted,
    marginTop: -6,
  },
  envWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
});
