import React, { useRef, useState } from 'react';
import { Animated, Pressable } from 'react-native';
import * as Haptics from 'expo-haptics';

export default function ScaleButton({
  children,
  onPress,
  style,
  scaleTo = 0.96,
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);

  const handlePressIn = () => {
    if (disabled) return;
    setPressed(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Animated.spring(scale, { toValue: scaleTo, useNativeDriver: true, speed: 35, bounciness: 6 }).start();
  };

  const handlePressOut = () => {
    setPressed(false);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 28, bounciness: 10 }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.55 : pressed ? 0.86 : 1 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
