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
import Svg, { Circle, Path } from 'react-native-svg';
import { COLORS, FONTS } from '../theme';
import GradientBackground from './GradientBackground';
import GlassCard from './GlassCard';

/**
 * Splash screen matching the Airy Mint & Peach Glassmorphism Stitch design:
 * - Diagonal mint (#BDE8DC) to warm peach (#FFC4A8) gradient with soft 3D orbs
 * - Concentric frosted halo rings
 * - 118x118 frosted glass icon card with teal (#1F8F7E) spine & coral (#FF7F61) arc
 * - Real progress bar tied to app startup steps + safe area insets
 */
export default function SplashView({
  progress = 0,
  statusText = 'Preparing your workspace',
  fontsLoaded = true,
}) {
  const insets = useSafeAreaInsets();

  const logoScale = useRef(new Animated.Value(0.84)).current;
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
        duration: 520,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 580,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(80),
        Animated.parallel([
          Animated.timing(ringScale3, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(ringOp3, { toValue: 1, duration: 420, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(150),
        Animated.parallel([
          Animated.timing(ringScale2, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(ringOp2, { toValue: 1, duration: 420, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(220),
        Animated.parallel([
          Animated.timing(ringScale1, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(ringOp1, { toValue: 1, duration: 420, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(200),
        Animated.parallel([
          Animated.timing(textOpacity, { toValue: 1, duration: 450, useNativeDriver: true }),
          Animated.timing(textSlide, { toValue: 0, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(280),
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
    <GradientBackground>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.bgMint} />

      <View style={{ height: insets.top + 40 }} />

      <View style={styles.center}>
        <View style={styles.ringWrap}>
          <Animated.View style={[styles.ring, styles.ringOuter, { transform: [{ scale: ringScale1 }], opacity: ringOp1 }]} />
          <Animated.View style={[styles.ring, styles.ringMid, { transform: [{ scale: ringScale2 }], opacity: ringOp2 }]} />
          <Animated.View style={[styles.ring, styles.ringInner, { transform: [{ scale: ringScale3 }], opacity: ringOp3 }]} />

          <Animated.View style={{ transform: [{ scale: logoScale }], opacity: logoOpacity }}>
            <GlassCard variant="elevated" intensity={46} radius={32} style={styles.iconBoxShadow} contentStyle={styles.iconBox}>
              <Svg width={72} height={72} viewBox="0 0 72 72" fill="none">
                <Circle cx="26" cy="18" r="7" fill={COLORS.primary} />
                <Circle cx="26" cy="36" r="7" fill={COLORS.primary} />
                <Circle cx="26" cy="54" r="7" fill={COLORS.primary} />
                <Path
                  d="M44 16C54 25 54 47 44 56"
                  stroke={COLORS.coral}
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
              </Svg>
            </GlassCard>
          </Animated.View>
        </View>

        <Animated.View style={[styles.textWrap, { opacity: textOpacity, transform: [{ translateY: textSlide }] }]}>
          <Text
            key={fontsLoaded ? 'brand-loaded' : 'brand-wait'}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={[styles.brandTitle, !fontsLoaded && styles.fallbackBold]}
          >
            Fizio<Text style={styles.brandAccent}>AI</Text>
          </Text>
          <Text
            key={fontsLoaded ? 'ur-loaded' : 'ur-wait'}
            style={[styles.urduTagline, !fontsLoaded && styles.fallbackUrdu]}
          >
            آپ کی آواز، مریض کی شفا
          </Text>
          <Text
            key={fontsLoaded ? 'en-loaded' : 'en-wait'}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={[styles.enTagline, !fontsLoaded && styles.fallbackSemi]}
          >
            Your voice, your patient&apos;s recovery
          </Text>
        </Animated.View>
      </View>

      <Animated.View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(insets.bottom, 20) + 20,
            opacity: footerOpacity,
          },
        ]}
      >
        <GlassCard variant="pill" radius={24} contentStyle={styles.footerCard}>
          <View style={styles.track}>
            <Animated.View style={[styles.trackFill, { width: barWidth }]} />
          </View>
          <Text
            key={fontsLoaded ? 'status-loaded' : 'status-wait'}
            numberOfLines={2}
            style={[styles.footerLabel, !fontsLoaded && styles.fallbackSemi]}
          >
            {statusText}
          </Text>
        </GlassCard>
      </Animated.View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  ringWrap: {
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    borderWidth: 1.5,
  },
  ringOuter: {
    width: 260,
    height: 260,
    borderRadius: 130,
    borderColor: 'rgba(255, 255, 255, 0.50)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  ringMid: {
    width: 204,
    height: 204,
    borderRadius: 102,
    borderColor: 'rgba(31, 143, 126, 0.18)',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  ringInner: {
    width: 152,
    height: 152,
    borderRadius: 76,
    borderColor: 'rgba(255, 127, 97, 0.22)',
    backgroundColor: 'rgba(255, 255, 255, 0.32)',
  },
  iconBoxShadow: {
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  iconBox: {
    width: 118,
    height: 118,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    width: '100%',
    alignItems: 'center',
    marginTop: 22,
    paddingHorizontal: 8,
  },
  brandTitle: {
    width: '100%',
    textAlign: 'center',
    fontFamily: FONTS.extraBold,
    fontSize: 36,
    letterSpacing: 0,
    paddingHorizontal: 8,
    color: COLORS.text,
  },
  brandAccent: {
    color: COLORS.primary,
  },
  urduTagline: {
    width: '100%',
    fontFamily: FONTS.urduBold,
    fontSize: 21,
    lineHeight: 54,
    paddingVertical: 4,
    paddingHorizontal: 10,
    color: COLORS.primaryContainer,
    marginTop: 4,
    textAlign: 'center',
  },
  enTagline: {
    width: '100%',
    fontFamily: FONTS.semiBold,
    fontSize: 15,
    lineHeight: 22,
    paddingHorizontal: 8,
    color: COLORS.muted,
    marginTop: 2,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 32,
  },
  footerCard: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  track: {
    width: '100%',
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(31, 143, 126, 0.16)',
    overflow: 'hidden',
  },
  trackFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.primary,
  },
  footerLabel: {
    width: '100%',
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.muted,
    marginTop: 8,
    textAlign: 'center',
  },
  fallbackBold: {
    fontFamily: undefined,
    fontWeight: '800',
  },
  fallbackSemi: {
    fontFamily: undefined,
    fontWeight: '600',
  },
  fallbackUrdu: {
    fontFamily: undefined,
    fontWeight: '700',
    lineHeight: 36,
  },
});
