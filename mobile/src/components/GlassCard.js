import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, RADIUS } from '../theme';

// Native RenderEffect blur is hardware-accelerated on iOS and Android 12+ (API 31+).
// Older Android devices use a clean solid translucent fallback for smooth 60fps scrolling.
const SUPPORTS_NATIVE_BLUR =
  Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 31);

/**
 * Reusable crystal-bevel frosted glass card with moderate blur intensity, top specular
 * highlight edge, and translucent fallback on older Android devices.
 */
export default function GlassCard({
  children,
  style,
  contentStyle,
  intensity = 38,
  variant = 'default', // 'default' | 'elevated' | 'pill' | 'tint' | 'warning'
  radius = RADIUS.card,
}) {
  const variantBg = {
    default: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 255, 255, 0.56)' : 'rgba(255, 255, 255, 0.84)',
    elevated: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 255, 255, 0.68)' : 'rgba(255, 255, 255, 0.90)',
    pill: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 255, 255, 0.66)' : 'rgba(255, 255, 255, 0.88)',
    tint: SUPPORTS_NATIVE_BLUR ? 'rgba(217, 243, 238, 0.72)' : 'rgba(217, 243, 238, 0.92)',
    warning: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 232, 226, 0.82)' : '#FFE8E2',
  }[variant] || 'rgba(255, 255, 255, 0.78)';

  const borderColor = variant === 'warning'
    ? 'rgba(255, 127, 97, 0.42)'
    : COLORS.glassBorder;

  const bevelStyle = {
    borderRadius: radius,
    borderColor,
    borderTopWidth: 1.5,
    borderTopColor: variant === 'warning' ? 'rgba(255, 235, 228, 0.95)' : COLORS.bevelHighlight,
    borderBottomColor: variant === 'warning' ? 'rgba(201, 78, 50, 0.25)' : COLORS.bevelBottom,
  };

  if (!SUPPORTS_NATIVE_BLUR) {
    return (
      <View
        style={[
          styles.shell,
          bevelStyle,
          { backgroundColor: variantBg },
          style,
          contentStyle,
        ]}
      >
        {variant === 'elevated' && (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.36)', 'rgba(255, 255, 255, 0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            pointerEvents="none"
            style={styles.topSheen}
          />
        )}
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.shell, bevelStyle, style]}>
      <BlurView
        intensity={intensity}
        tint="light"
        blurMethod="dimezisBlurView"
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.innerTint, { backgroundColor: variantBg }, contentStyle]}>
        {variant === 'elevated' && (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.34)', 'rgba(255, 255, 255, 0)']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            pointerEvents="none"
            style={styles.topSheen}
          />
        )}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    borderWidth: 1,
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  innerTint: {
    width: '100%',
    position: 'relative',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 28,
  },
});
