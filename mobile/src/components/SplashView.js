import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, Text, View } from 'react-native';
import { COLORS, FONTS } from '../theme';
import Logo from './Logo';

/**
 * Advanced 3D-perspective animated splash screen for FizioAI.
 * Uses native-driver 3D transforms (perspective, rotateY, rotateX, scale)
 * and pulsing depth rings around the brand mark.
 */
export default function SplashView() {
  const spinY = useRef(new Animated.Value(0)).current;
  const tiltX = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.65)).current;
  const floatY = useRef(new Animated.Value(0)).current;
  const ringPulse = useRef(new Animated.Value(0)).current;
  const textFade = useRef(new Animated.Value(0)).current;
  const textSlide = useRef(new Animated.Value(18)).current;
  const barProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 6,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(spinY, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tiltX, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(250),
        Animated.parallel([
          Animated.timing(textFade, { toValue: 1, duration: 550, useNativeDriver: true }),
          Animated.timing(textSlide, {
            toValue: 0,
            duration: 550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.timing(barProgress, {
        toValue: 1,
        duration: 1650,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    ]).start();

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -8,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(ringPulse, {
          toValue: 1,
          duration: 1500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(ringPulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    floatLoop.start();
    pulseLoop.start();

    return () => {
      floatLoop.stop();
      pulseLoop.stop();
    };
  }, [barProgress, floatY, ringPulse, scale, spinY, textFade, textSlide, tiltX]);

  const rotateY = spinY.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['-75deg', '14deg', '0deg'],
  });
  const rotateX = tiltX.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['24deg', '-8deg', '0deg'],
  });
  const ringScale = ringPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.95, 1.55],
  });
  const ringOpacity = ringPulse.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.45, 0.22, 0],
  });
  const barWidth = barProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['12%', '100%'],
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <View style={styles.bgOrbTop} />
      <View style={styles.bgOrbBottom} />

      <View style={styles.stage}>
        <Animated.View
          style={[
            styles.pulseRing,
            { transform: [{ scale: ringScale }], opacity: ringOpacity },
          ]}
        />
        <View style={styles.staticHalo} />

        <Animated.View
          style={[
            styles.logoCard3D,
            {
              transform: [
                { perspective: 900 },
                { translateY: floatY },
                { rotateY },
                { rotateX },
                { scale },
              ],
            },
          ]}
        >
          <Logo size={96} onDark />
        </Animated.View>
      </View>

      <Animated.View style={[styles.textWrap, { opacity: textFade, transform: [{ translateY: textSlide }] }]}>
        <Text style={styles.brand}>FizioAI</Text>
        <Text style={styles.taglineEn}>Physiotherapy Home-Care Translator</Text>
        <Text style={styles.taglineUr}>آپ کی آواز، مریض کی شفا</Text>
      </Animated.View>

      <View style={styles.loaderTrack}>
        <Animated.View style={[styles.loaderFill, { width: barWidth }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  bgOrbTop: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  bgOrbBottom: {
    position: 'absolute',
    bottom: -110,
    left: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  stage: {
    width: 170,
    height: 170,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  pulseRing: {
    position: 'absolute',
    width: 136,
    height: 136,
    borderRadius: 42,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  staticHalo: {
    position: 'absolute',
    width: 128,
    height: 128,
    borderRadius: 38,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  logoCard3D: {
    padding: 10,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.32)',
    elevation: 14,
    shadowColor: '#09143A',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  textWrap: { alignItems: 'center' },
  brand: {
    fontFamily: FONTS.extraBold,
    fontSize: 36,
    color: '#fff',
    letterSpacing: 0.6,
  },
  taglineEn: {
    fontFamily: FONTS.semiBold,
    fontSize: 13,
    color: COLORS.primaryTint,
    marginTop: 4,
  },
  taglineUr: {
    fontFamily: FONTS.urduRegular,
    fontSize: 18,
    color: '#fff',
    marginTop: 6,
  },
  loaderTrack: {
    position: 'absolute',
    bottom: 64,
    width: 150,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  loaderFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#fff',
  },
});
