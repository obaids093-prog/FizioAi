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
  intensity = 34,
  variant = 'default', // 'default' | 'elevated' | 'pill' | 'tint' | 'warning' | 'featured'
  radius = RADIUS.card,
}) {
  const variantBg = {
    default: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 255, 255, 0.88)' : '#FFFFFF',
    elevated: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 255, 255, 0.95)' : '#FFFFFF',
    pill: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 255, 255, 0.92)' : '#FFFFFF',
    tint: SUPPORTS_NATIVE_BLUR ? 'rgba(227, 244, 241, 0.92)' : '#E3F4F1',
    warning: SUPPORTS_NATIVE_BLUR ? 'rgba(255, 232, 226, 0.94)' : '#FFE8E2',
    featured: COLORS.primaryContainer,
  }[variant] || '#FFFFFF';

  const borderColor = variant === 'warning'
    ? 'rgba(255, 127, 97, 0.42)'
    : variant === 'featured'
      ? COLORS.primaryDepth
      : COLORS.outlineVariant;

  const bevelStyle = {
    borderRadius: radius,
    borderColor,
    borderTopWidth: 1.5,
    borderTopColor: variant === 'warning'
      ? 'rgba(255, 235, 228, 0.95)'
      : variant === 'featured'
        ? 'rgba(255, 255, 255, 0.24)'
        : COLORS.bevelHighlight,
    borderBottomWidth: variant === 'featured' ? 3 : 1,
    borderBottomColor: variant === 'warning'
      ? 'rgba(201, 78, 50, 0.22)'
      : variant === 'featured'
        ? COLORS.primaryDepth
        : COLORS.bevelBottom,
  };

  if (!SUPPORTS_NATIVE_BLUR || variant === 'featured') {
    return (
      <View
        style={[
          styles.shell,
          variant === 'featured' && styles.featuredShadow,
          bevelStyle,
          { backgroundColor: variantBg },
          style,
          contentStyle,
        ]}
      >
        {(variant === 'elevated' || variant === 'featured') && (
          <LinearGradient
            colors={[
              variant === 'featured' ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.55)',
              'rgba(255, 255, 255, 0)',
            ]}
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
      <View style={[styles.innerTint, variant !== 'pill' && styles.innerTintFull, { backgroundColor: variantBg }, contentStyle]}>
        {variant === 'elevated' && (
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.45)', 'rgba(255, 255, 255, 0)']}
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
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  featuredShadow: {
    shadowColor: COLORS.primaryContainer,
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  innerTint: {
    position: 'relative',
  },
  innerTintFull: {
    width: '100%',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 28,
  },
});
