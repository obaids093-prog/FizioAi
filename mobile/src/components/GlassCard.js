import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { COLORS, RADIUS } from '../theme';

// Native RenderEffect blur is hardware-accelerated on iOS and Android 12+ (API 31+).
// Older Android devices use a clean solid translucent fallback for smooth 60fps scrolling.
const SUPPORTS_NATIVE_BLUR =
  Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 31);

/**
 * Reusable frosted glass card with moderate blur intensity and solid translucent fallback
 * on low-end / older Android devices.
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

  if (!SUPPORTS_NATIVE_BLUR) {
    return (
      <View
        style={[
          styles.shell,
          { borderRadius: radius, backgroundColor: variantBg, borderColor },
          style,
          contentStyle,
        ]}
      >
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.shell, { borderRadius: radius, borderColor }, style]}>
      <BlurView
        intensity={intensity}
        tint="light"
        experimentalBlurMethod="dimezisBlurView"
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.innerTint, { backgroundColor: variantBg }, contentStyle]}>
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
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
  },
  innerTint: {
    width: '100%',
  },
});
