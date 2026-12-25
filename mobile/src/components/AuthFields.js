import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS } from '../theme';
import { logLoginAnim } from '../utils/loginAnimDebug';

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
      -webkit-text-fill-color: #12363A !important;
      transition: background-color 99999s ease-in-out 0s !important;
      background-color: transparent !important;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Segmented Log In | Create Account switch with spring-animated sliding pill.
 */
export function SlidingAuthSwitch({ mode, loginLabel, signupLabel, onSwitch, staggerIndex = 0 }) {
  const reducedMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const pillX = useSharedValue(mode === 'signup' ? 1 : 0);
  const enterOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const enterY = useSharedValue(reducedMotion ? 0 : 12);

  useEffect(() => {
    if (reducedMotion) return;
    const delay = staggerIndex * 60;
    logLoginAnim('form_stagger_item', `switch delay=${delay}ms`);
    enterOpacity.value = withDelay(delay, withTiming(1, { duration: 240 }));
    enterY.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 160 }));
  }, [reducedMotion, staggerIndex, enterOpacity, enterY]);

  useEffect(() => {
    const target = mode === 'signup' ? 1 : 0;
    pillX.value = reducedMotion
      ? target
      : withSpring(target, { damping: 18, stiffness: 180 });
  }, [mode, reducedMotion, pillX]);

  const pillWidth = trackWidth > 8 ? (trackWidth - 8) / 2 : 0;

  const trackAnimStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [{ translateY: enterY.value }],
  }));

  const pillStyle = useAnimatedStyle(() => ({
    width: pillWidth,
    transform: [{ translateX: pillX.value * pillWidth }],
  }));

  return (
    <Animated.View
      style={[styles.switchTrack, trackAnimStyle]}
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
    </Animated.View>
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
  const coralFlash = useSharedValue(0);
  const enterOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const enterY = useSharedValue(reducedMotion ? 0 : 12);

  useEffect(() => {
    ensureWebAutofillFix();
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const delay = staggerIndex * 60;
    logLoginAnim('form_stagger_item', `input(${icon}) delay=${delay}ms`);
    enterOpacity.value = withDelay(delay, withTiming(1, { duration: 260 }));
    enterY.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 160 }));
  }, [reducedMotion, staggerIndex, icon, enterOpacity, enterY]);

  useEffect(() => {
    const target = focused ? 1 : 0;
    focusAnim.value = reducedMotion
      ? target
      : withTiming(target, { duration: 150 });
  }, [focused, reducedMotion, focusAnim]);

  useEffect(() => {
    if (!hasError || shakeKey === 0) return;
    if (reducedMotion) {
      coralFlash.value = 0.6;
      return;
    }
    coralFlash.value = withSequence(
      withTiming(1, { duration: 90 }),
      withTiming(0.25, { duration: 420, easing: Easing.out(Easing.cubic) })
    );
    shakeX.value = withSequence(
      withTiming(-8, { duration: 45 }),
      withTiming(8, { duration: 45 }),
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 45 }),
      withTiming(-3, { duration: 40 }),
      withTiming(0, { duration: 40 })
    );
  }, [hasError, shakeKey, reducedMotion, shakeX, coralFlash]);

  const shellStyle = useAnimatedStyle(() => {
    const baseBorder = interpolateColor(focusAnim.value, [0, 1], [COLORS.outlineVariant, COLORS.primary]);
    const borderColor = hasError
      ? interpolateColor(coralFlash.value, [0, 1], [COLORS.coral, '#FF5C39'])
      : baseBorder;
    const normalBg = interpolateColor(focusAnim.value, [0, 1], [COLORS.surfaceLow, '#FFFFFF']);
    const backgroundColor = hasError
      ? interpolateColor(coralFlash.value, [0, 1], [normalBg, 'rgba(255, 232, 226, 0.96)'])
      : normalBg;
    return {
      borderColor,
      borderWidth: hasError || focused ? 2 : 1.2,
      backgroundColor,
      opacity: enterOpacity.value,
      transform: [{ translateY: enterY.value }, { translateX: shakeX.value }],
    };
  });

  const iconColor = hasError ? COLORS.errorText : COLORS.primaryContainer;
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
export function AnimatedCtaButton({
  label,
  loadingLabel,
  loading,
  onPress,
  staggerIndex = 3,
  variant = 'teal', // 'teal' | 'coral'
}) {
  const reducedMotion = useReducedMotion();
  const press = useSharedValue(0);
  const spin = useSharedValue(0);
  const enterOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const enterY = useSharedValue(reducedMotion ? 0 : 12);
  const isCoral = variant === 'coral';
  const fg = isCoral ? COLORS.text : '#FFFFFF';
  const bg = isCoral ? COLORS.coral : COLORS.primaryContainer;
  const depthBg = isCoral ? COLORS.coralDepth : COLORS.primaryDepth;
  const badgeBg = isCoral ? 'rgba(18, 54, 58, 0.12)' : 'rgba(255, 255, 255, 0.2)';

  useEffect(() => {
    if (reducedMotion) return;
    const delay = staggerIndex * 60;
    logLoginAnim('form_stagger_item', `cta delay=${delay}ms`);
    enterOpacity.value = withDelay(delay, withTiming(1, { duration: 260 }));
    enterY.value = withDelay(delay, withSpring(0, { damping: 18, stiffness: 160 }));
  }, [reducedMotion, staggerIndex, enterOpacity, enterY]);

  useEffect(() => {
    if (!loading || reducedMotion) {
      spin.value = 0;
      return;
    }
    logLoginAnim('button_loading_spinner', label);
    spin.value = withRepeat(
      withTiming(360, { duration: 900, easing: Easing.linear }),
      -1,
      false
    );
  }, [loading, reducedMotion, spin, label]);

  const outerStyle = useAnimatedStyle(() => ({
    opacity: loading ? 0.95 : enterOpacity.value,
    transform: [{ translateY: enterY.value }],
  }));

  const capStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: press.value * 3.5 },
      { scale: 1 - press.value * 0.015 },
    ],
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  const handlePressIn = () => {
    if (loading) return;
    logLoginAnim('button_press_scale', 'scale=0.985 + 3d depression + haptic');
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (!reducedMotion) press.value = withSpring(1, { damping: 16, stiffness: 360 });
  };
  const handlePressOut = () => {
    if (!reducedMotion) press.value = withSpring(0, { damping: 14, stiffness: 280 });
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading}
      accessibilityLabel={loading ? loadingLabel : label}
    >
      <Animated.View style={[styles.ctaSlot, outerStyle]}>
        <View pointerEvents="none" style={[styles.ctaDepthBase, { backgroundColor: depthBg }]} />
        <Animated.View style={[styles.ctaBtn, { backgroundColor: bg }, capStyle]}>
          {loading ? (
            <>
              <Animated.View style={[styles.spinnerRing, { borderTopColor: fg }, spinnerStyle]} />
              <Text style={[styles.ctaText, { color: fg }]}>{loadingLabel}</Text>
            </>
          ) : (
            <>
              <Text style={[styles.ctaText, { color: fg }]}>{label}</Text>
              <View style={[styles.ctaArrowBadge, { backgroundColor: badgeBg }]}>
                <Ionicons name="arrow-forward" size={16} color={fg} />
              </View>
            </>
          )}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

/**
 * Envelope illustration for the Reset Password modal.
 */
export function ForgotEnvelopeIllustration() {
  return (
    <View style={styles.envWrap}>
      <Svg width={64} height={64} viewBox="0 0 64 64" fill="none">
        <Rect x={8} y={16} width={48} height={34} rx={8} fill="#D9F3EE" />
        <Path
          d="M8 24C8 19.5817 11.5817 16 16 16H48C52.4183 16 56 19.5817 56 24V26L34.5 39.4C32.96 40.36 31.04 40.36 29.5 39.4L8 26V24Z"
          fill="#1F8F7E"
        />
        <Circle cx={49} cy={17} r={7} fill="#FF7F61" />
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
    backgroundColor: COLORS.surfaceLow,
    borderRadius: 999,
    padding: 4,
  },
  switchPill: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 999,
    backgroundColor: COLORS.primaryContainer,
    shadowColor: COLORS.primaryContainer,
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
  ctaSlot: {
    width: '100%',
    minHeight: 60,
    paddingBottom: 4,
    position: 'relative',
  },
  ctaDepthBase: {
    position: 'absolute',
    left: 1,
    right: 1,
    top: 5,
    bottom: 0,
    borderRadius: 999,
  },
  ctaBtn: {
    width: '100%',
    minHeight: 56,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.42)',
    shadowColor: COLORS.primaryContainer,
    shadowOpacity: 0.24,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  ctaArrowBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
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
