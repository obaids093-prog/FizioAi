import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { COLORS } from '../theme';

export default function SkeletonCard({ height = 96 }) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={{
        height,
        borderRadius: 28,
        backgroundColor: 'rgba(255, 255, 255, 0.56)',
        borderWidth: 1,
        borderColor: COLORS.glassBorder,
        opacity,
        marginBottom: 12,
        padding: 18,
        justifyContent: 'center',
        gap: 10,
      }}
    >
      <View style={{ width: '55%', height: 14, borderRadius: 8, backgroundColor: COLORS.primaryTintStrong }} />
      <View style={{ width: '85%', height: 12, borderRadius: 8, backgroundColor: COLORS.primaryTint }} />
    </Animated.View>
  );
}
