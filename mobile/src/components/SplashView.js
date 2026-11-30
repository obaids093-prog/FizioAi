import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { COLORS, FONTS } from '../theme';

/**
 * Splash screen matching the Stitch design:
 * - Vertical blue gradient (#1E3FAE -> #122A7A)
 * - Concentric faint light-blue ripple circles
 * - 120x120 white rounded-square icon card with #1E3FAE spine logo
 * - Gentle fade + scale-in animation
 * - Real progress bar tied to app startup steps
 */
export default function SplashView({
  progress = 0,
  statusText = 'Preparing your workspace',
}) {
  const insets = useSafeAreaInsets();

  const logoScale = useRef(new Animated.Value(0.82)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textSlide = useRef(new Animated.Value(12)).current;
  const footerOpacity = useRef(new Animated.Value(0)).current;
  const ringScale1 = useRef(new Animated.Value(0.88)).current;
  const ringScale2 = useRef(new Animated.Value(0.88)).current;
  const ringScale3 = useRef(new Animated.Value(0.88)).current;
  const ringOp1 = useRef(new Animated.Value(0)).current;
  const ringOp2 = useRef(new Animated.Value(0)).current;
  const ringOp3 = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 550,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(80),
        Animated.parallel([
          Animated.timing(ringScale3, {
            toValue: 1,
            duration: 550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringOp3, { toValue: 1, duration: 450, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(150),
        Animated.parallel([
          Animated.timing(ringScale2, {
            toValue: 1,
            duration: 550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringOp2, { toValue: 1, duration: 450, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(220),
        Animated.parallel([
          Animated.timing(ringScale1, {
            toValue: 1,
            duration: 550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringOp1, { toValue: 1, duration: 450, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(220),
        Animated.parallel([
          Animated.timing(textOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
          Animated.timing(textSlide, {
            toValue: 0,
            duration: 450,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(300),
        Animated.timing(footerOpacity, { toValue: 1, duration: 350, useNativeDriver: true }),
      ]),
    ]).start();
  }, [
    logoScale,
    logoOpacity,
    textOpacity,
    textSlide,
    footerOpacity,
    ringScale1,
    ringScale2,
    ringScale3,
    ringOp1,
    ringOp2,
    ringOp3,
  ]);

  useEffect(() => {
    const clamped = Math.min(1, Math.max(0, progress));
    Animated.timing(barAnim, {
      toValue: clamped,
      duration: 240,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [progress, barAnim]);

  const barWidth = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor="#1E3FAE" />

      {/* Vertical gradient matching Stitch design: #1E3FAE -> #122A7A */}
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="splashBgGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#1E3FAE" />
            <Stop offset="1" stopColor="#122A7A" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill="url(#splashBgGrad)" />
      </Svg>

      {/* Top spacer to position logo slightly above vertical center */}
      <View style={{ height: insets.top + 48 }} />

      {/* Centerpiece */}
      <View style={styles.center}>
        <View style={styles.ringWrap}>
          <Animated.View
            style={[
              styles.ring,
              styles.ringOuter,
              { transform: [{ scale: ringScale1 }], opacity: ringOp1 },
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              styles.ringMid,
              { transform: [{ scale: ringScale2 }], opacity: ringOp2 },
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              styles.ringInner,
              { transform: [{ scale: ringScale3 }], opacity: ringOp3 },
            ]}
          />

          {/* 120x120 white rounded square with #1E3FAE abstract spine logo */}
          <Animated.View
            style={[
              styles.iconBox,
              {
                transform: [{ scale: logoScale }],
                opacity: logoOpacity,
              },
            ]}
          >
            <Svg width={72} height={72} viewBox="0 0 72 72" fill="none">
              <Circle cx="27" cy="18" r="7" fill="#1E3FAE" />
              <Circle cx="23" cy="36" r="8" fill="#1E3FAE" />
              <Circle cx="27" cy="54" r="7" fill="#1E3FAE" />
              <Path
                d="M44 15C55 25 55 47 44 57"
                stroke="#1E3FAE"
                strokeWidth="7"
                strokeLinecap="round"
              />
            </Svg>
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.textWrap,
            {
              opacity: textOpacity,
              transform: [{ translateY: textSlide }],
            },
          ]}
        >
          <Text style={styles.brandTitle}>FizioAI</Text>
          <Text style={styles.urduTagline}>آپ کی آواز، مریض کی شفا</Text>
          <Text style={styles.enTagline}>Your voice, your patient&apos;s recovery</Text>
        </Animated.View>
      </View>

      {/* Footer with real progress bar + safe area bottom padding */}
      <Animated.View
        style={[
          styles.footer,
          { opacity: footerOpacity, paddingBottom: Math.max(insets.bottom, 16) + 32 },
        ]}
      >
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: barWidth }]} />
        </View>

        <Text style={styles.statusLabel}>{statusText}</Text>
        <Text style={styles.disclaimer}>
          Reviewed by physiotherapists, not a medical diagnosis
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#1E3FAE',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringWrap: {
    width: 340,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  ring: {
    position: 'absolute',
    borderRadius: 9999,
    borderWidth: 1,
  },
  ringOuter: {
    width: 340,
    height: 340,
    borderColor: 'rgba(220, 230, 250, 0.08)',
  },
  ringMid: {
    width: 256,
    height: 256,
    borderColor: 'rgba(220, 230, 250, 0.14)',
  },
  ringInner: {
    width: 180,
    height: 180,
    borderColor: 'rgba(220, 230, 250, 0.18)',
    backgroundColor: 'rgba(220, 230, 250, 0.08)',
  },
  iconBox: {
    width: 120,
    height: 120,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
    elevation: 18,
  },
  textWrap: {
    alignItems: 'center',
    gap: 8,
  },
  brandTitle: {
    fontFamily: FONTS.bold,
    fontSize: 40,
    lineHeight: 48,
    color: '#FFFFFF',
    letterSpacing: -0.6,
  },
  urduTagline: {
    fontFamily: FONTS.urduBold,
    fontSize: 22,
    lineHeight: 46,
    color: '#FFFFFF',
  },
  enTagline: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.primaryTint,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
  },
  progressTrack: {
    width: 200,
    height: 4,
    borderRadius: 9999,
    backgroundColor: 'rgba(220, 230, 250, 0.25)',
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 9999,
    backgroundColor: '#FFFFFF',
  },
  statusLabel: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.primaryTint,
    marginBottom: 16,
  },
  disclaimer: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    lineHeight: 16,
    color: COLORS.primaryTint,
    textAlign: 'center',
  },
});
