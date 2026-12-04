import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme';
import { ShimmerSweep } from './AnimatedPrimitives';

/**
 * Frosted glass skeleton placeholder with diagonal shimmer wave.
 */
export default function SkeletonCard({ height = 96 }) {
  return (
    <View style={[styles.card, { height }]}>
      <ShimmerSweep active width={130} duration={1150} pauseMs={450} tint="rgba(255, 255, 255, 0.62)" />
      <View style={styles.barWide} />
      <View style={styles.barFull} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1,
    borderTopWidth: 1.5,
    borderColor: COLORS.glassBorder,
    borderTopColor: COLORS.bevelHighlight,
    marginBottom: 12,
    padding: 18,
    justifyContent: 'center',
    gap: 10,
    overflow: 'hidden',
  },
  barWide: {
    width: '55%',
    height: 14,
    borderRadius: 8,
    backgroundColor: COLORS.primaryTintStrong,
  },
  barFull: {
    width: '85%',
    height: 12,
    borderRadius: 8,
    backgroundColor: COLORS.primaryTint,
  },
});
