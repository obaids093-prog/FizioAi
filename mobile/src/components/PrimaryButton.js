import React from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { COLORS, FONTS, GRADIENTS } from '../theme';
import { ShimmerSweep } from './AnimatedPrimitives';

const VARIANT_META = {
  teal: {
    fg: '#FFFFFF',
    depthBg: COLORS.primaryDepth,
    topHighlight: 'rgba(255, 255, 255, 0.45)',
    gradient: GRADIENTS.tealButton,
  },
  coral: {
    fg: COLORS.text,
    depthBg: COLORS.coralDepth,
    topHighlight: 'rgba(255, 255, 255, 0.58)',
    gradient: GRADIENTS.coralButton,
  },
  glass: {
    fg: COLORS.primaryContainer,
    depthBg: COLORS.glassDepth,
    topHighlight: 'rgba(255, 255, 255, 0.92)',
    gradient: null,
  },
  danger: {
    fg: COLORS.coralText,
    depthBg: 'rgba(201, 78, 50, 0.35)',
    topHighlight: 'rgba(255, 255, 255, 0.72)',
    gradient: null,
  },
};

/**
 * 3D tactile pill CTA button with fixed-footprint depth cushion, top specular gloss,
 * animated press depression, and subtle diagonal light shimmer on primary CTAs.
 */
export default function PrimaryButton({
  title,
  onPress,
  icon,
  iconPosition = 'left',
  variant = 'teal', // 'teal' | 'coral' | 'glass' | 'danger'
  loading = false,
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
}) {
  const reducedMotion = useReducedMotion();
  const press = useSharedValue(0);
  const meta = VARIANT_META[variant] || VARIANT_META.teal;
  const isGradient = Boolean(meta.gradient);
  const isDisabled = disabled || loading;
  const flatStyle = style ? StyleSheet.flatten(style) : null;
  const hasExplicitWidthOrFlex = Boolean(
    flatStyle && (flatStyle.flex !== undefined || flatStyle.width !== undefined)
  );

  const handlePressIn = () => {
    if (isDisabled) return;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (!reducedMotion) {
      press.value = withSpring(1, { damping: 16, stiffness: 360 });
    }
  };

  const handlePressOut = () => {
    if (!reducedMotion) {
      press.value = withSpring(0, { damping: 14, stiffness: 280 });
    }
  };

  const capAnimStyle = useAnimatedStyle(() => ({
    opacity: isDisabled ? 0.62 : 1,
    transform: [
      { translateY: press.value * 3.5 },
      { scale: 1 - press.value * 0.015 },
    ],
  }));

  const renderContent = () => {
    const showRightBadge = !loading && icon && iconPosition === 'right' && (variant === 'teal' || variant === 'coral');
    return (
      <View style={styles.innerRow}>
        {loading ? (
          <ActivityIndicator size="small" color={meta.fg} />
        ) : (
          icon && iconPosition === 'left' && <Ionicons name={icon} size={20} color={meta.fg} />
        )}
        <Text numberOfLines={1} style={[styles.label, { color: meta.fg }, textStyle]}>
          {title}
        </Text>
        {!loading && icon && iconPosition === 'right' && (
          showRightBadge ? (
            <View
              style={[
                styles.trailingBadge,
                { backgroundColor: variant === 'teal' ? 'rgba(255,255,255,0.2)' : 'rgba(18,54,58,0.12)' },
              ]}
            >
              <Ionicons name={icon} size={16} color={meta.fg} />
            </View>
          ) : (
            <Ionicons name={icon} size={20} color={meta.fg} />
          )
        )}
      </View>
    );
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isDisabled}
      accessibilityLabel={accessibilityLabel || title}
      accessibilityRole="button"
      style={[
        styles.outerSlot,
        !hasExplicitWidthOrFlex && styles.fullWidth,
        variant === 'teal' && styles.tealShadow,
        variant === 'coral' && styles.coralShadow,
        style,
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          styles.depthBase,
          { backgroundColor: meta.depthBg, opacity: isDisabled ? 0.45 : 1 },
        ]}
      />
      <Animated.View
        style={[
          styles.capShell,
          { borderTopColor: meta.topHighlight },
          variant === 'glass' && styles.glassSurface,
          variant === 'danger' && styles.dangerSurface,
          capAnimStyle,
        ]}
      >
        {isGradient ? (
          <LinearGradient
            colors={meta.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradFill}
          >
            <View pointerEvents="none" style={styles.topGlossBand} />
            <ShimmerSweep active={!isDisabled} />
            {renderContent()}
          </LinearGradient>
        ) : (
          renderContent()
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outerSlot: {
    minHeight: 58,
    paddingBottom: 4,
    position: 'relative',
  },
  fullWidth: {
    width: '100%',
  },
  depthBase: {
    position: 'absolute',
    left: 1,
    right: 1,
    top: 5,
    bottom: 0,
    borderRadius: 28,
  },
  capShell: {
    width: '100%',
    minHeight: 54,
    borderRadius: 27,
    overflow: 'hidden',
    justifyContent: 'center',
    borderTopWidth: 1.5,
  },
  gradFill: {
    width: '100%',
    minHeight: 54,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topGlossBand: {
    position: 'absolute',
    top: 2,
    left: 20,
    right: 20,
    height: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 18,
    minHeight: 54,
  },
  trailingBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  tealShadow: {
    shadowColor: COLORS.primaryContainer,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  coralShadow: {
    shadowColor: COLORS.coral,
    shadowOpacity: 0.34,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 5,
  },
  glassSurface: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: COLORS.outlineVariant,
  },
  dangerSurface: {
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 127, 97, 0.38)',
  },
});
