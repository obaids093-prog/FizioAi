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
  }, []);

  return (
    <Animated.View
      style={{
        height,
        borderRadius: 20,
        backgroundColor: COLORS.primaryTint,
        opacity,
        marginBottom: 12,
        padding: 16,
        justifyContent: 'center',
        gap: 10,
      }}
    >
      <View style={{ width: '55%', height: 14, borderRadius: 8, backgroundColor: COLORS.primaryTintStrong }} />
      <View style={{ width: '85%', height: 12, borderRadius: 8, backgroundColor: COLORS.surfaceLow }} />
    </Animated.View>
  );
}
