import React from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

/**
 * UI-thread tactile spring button supporting optional 3D vertical press depth.
 */
export default function ScaleButton({
  children,
  onPress,
  onLayout,
  containerStyle,
  style,
  scaleTo = 0.96,
  depth = 0,
  disabled = false,
  accessibilityLabel,
  accessibilityRole = 'button',
}) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressProgress = useSharedValue(0);

  const handlePressIn = () => {
    if (disabled) return;
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (reducedMotion) return;
    scale.value = withSpring(scaleTo, { damping: 16, stiffness: 320 });
    pressProgress.value = withSpring(1, { damping: 18, stiffness: 360 });
  };

  const handlePressOut = () => {
    if (reducedMotion) return;
    scale.value = withSpring(1, { damping: 14, stiffness: 260 });
    pressProgress.value = withSpring(0, { damping: 15, stiffness: 280 });
  };

  const animStyle = useAnimatedStyle(() => {
    const ty = depth > 0 ? pressProgress.value * Math.min(depth, 5) : 0;
    return {
      opacity: disabled ? 0.55 : 1 - pressProgress.value * 0.1,
      transform: [{ translateY: ty }, { scale: scale.value }],
    };
  });

  const flat = style ? StyleSheet.flatten(style) : null;
  const pressableStyle = [flat?.flex !== undefined ? { flex: flat.flex } : null, containerStyle];

  return (
    <Pressable
      onPress={onPress}
      onLayout={onLayout}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      style={pressableStyle}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );
}
