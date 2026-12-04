import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, GRADIENTS } from '../theme';
import ScaleButton from './ScaleButton';

/**
 * Reusable pill CTA button matching the Mint & Peach Glassmorphism system:
 * - 'teal': #1F8F7E -> #166E61 gradient with white text (WCAG AA >= 5.9:1)
 * - 'coral': #FF947A -> #FF7F61 gradient with #12363A dark teal text (WCAG AA >= 5.5:1)
 * - 'glass': frosted translucent pill with #166E61 border & text
 * - 'danger': soft coral #FFE8E2 pill with #8C2914 text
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
  const isGradient = variant === 'teal' || variant === 'coral';
  const gradColors = variant === 'coral' ? GRADIENTS.coralButton : GRADIENTS.tealButton;

  const fgColor = {
    teal: '#FFFFFF',
    coral: COLORS.text,
    glass: COLORS.primaryContainer,
    danger: COLORS.coralText,
  }[variant] || '#FFFFFF';

  const containerStyle = [
    styles.base,
    variant === 'teal' && styles.tealShadow,
    variant === 'coral' && styles.coralShadow,
    variant === 'glass' && styles.glassSurface,
    variant === 'danger' && styles.dangerSurface,
    style,
  ];

  const renderContent = () => (
    <View style={styles.innerRow}>
      {loading ? (
        <ActivityIndicator size="small" color={fgColor} />
      ) : (
        icon && iconPosition === 'left' && <Ionicons name={icon} size={20} color={fgColor} />
      )}
      <Text numberOfLines={1} style={[styles.label, { color: fgColor }, textStyle]}>
        {title}
      </Text>
      {!loading && icon && iconPosition === 'right' && (
        <Ionicons name={icon} size={20} color={fgColor} />
      )}
    </View>
  );

  return (
    <ScaleButton
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityLabel={accessibilityLabel || title}
      style={containerStyle}
    >
      {isGradient ? (
        <LinearGradient
          colors={gradColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradFill}
        >
          {renderContent()}
        </LinearGradient>
      ) : (
        renderContent()
      )}
    </ScaleButton>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    minHeight: 56,
    borderRadius: 28,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  gradFill: {
    width: '100%',
    minHeight: 56,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    minHeight: 56,
  },
  label: {
    fontFamily: FONTS.bold,
    fontSize: 16,
  },
  tealShadow: {
    backgroundColor: COLORS.primaryContainer,
    shadowColor: COLORS.primaryContainer,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  coralShadow: {
    backgroundColor: COLORS.coral,
    shadowColor: COLORS.coral,
    shadowOpacity: 0.34,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  glassSurface: {
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  dangerSurface: {
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 127, 97, 0.35)',
  },
});
