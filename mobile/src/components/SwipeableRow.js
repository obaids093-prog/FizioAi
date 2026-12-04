import React, { useMemo, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS } from '../theme';
import ScaleButton from './ScaleButton';

const ACTION_WIDTH = 148;

/**
 * Lightweight gesture-handler-free swipeable container revealing Edit & Archive/Restore actions.
 */
export default function SwipeableRow({
  children,
  onEdit,
  onArchiveOrRestore,
  editLabel = 'Edit',
  archiveLabel = 'Archive',
  isArchived = false,
  isRtl = false,
}) {
  const translateX = useRef(new Animated.Value(0)).current;
  const openOffset = useRef(0);

  const snapTo = (target) => {
    openOffset.current = target;
    Animated.spring(translateX, {
      toValue: target,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderMove: (_, g) => {
          const raw = openOffset.current + g.dx;
          const clamped = isRtl
            ? Math.max(0, Math.min(ACTION_WIDTH, raw))
            : Math.min(0, Math.max(-ACTION_WIDTH, raw));
          translateX.setValue(clamped);
        },
        onPanResponderRelease: (_, g) => {
          const threshold = ACTION_WIDTH * 0.42;
          const shouldOpen = isRtl
            ? openOffset.current + g.dx > threshold || g.vx > 0.35
            : openOffset.current + g.dx < -threshold || g.vx < -0.35;
          snapTo(shouldOpen ? (isRtl ? ACTION_WIDTH : -ACTION_WIDTH) : 0);
        },
        onPanResponderTerminate: () => {
          snapTo(0);
        },
      }),
    [isRtl]
  );

  const handleAction = (fn) => {
    snapTo(0);
    if (fn) fn();
  };

  return (
    <View style={styles.container}>
      <View style={[styles.actionsWrap, isRtl ? styles.actionsLeft : styles.actionsRight]}>
        <ScaleButton
          style={[styles.actionBtn, styles.editBtn]}
          onPress={() => handleAction(onEdit)}
          accessibilityLabel={editLabel}
        >
          <Ionicons name="create-outline" size={18} color={COLORS.onPrimary} />
          <Text style={styles.actionText}>{editLabel}</Text>
        </ScaleButton>

        <ScaleButton
          style={[styles.actionBtn, isArchived ? styles.restoreBtn : styles.archiveBtn]}
          onPress={() => handleAction(onArchiveOrRestore)}
          accessibilityLabel={archiveLabel}
        >
          <Ionicons
            name={isArchived ? 'refresh-outline' : 'archive-outline'}
            size={18}
            color={COLORS.onPrimary}
          />
          <Text style={styles.actionText}>{archiveLabel}</Text>
        </ScaleButton>
      </View>

      <Animated.View style={{ transform: [{ translateX }] }} {...panResponder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
  },
  actionsWrap: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    width: ACTION_WIDTH - 4,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
    paddingHorizontal: 4,
  },
  actionsRight: {
    right: 0,
  },
  actionsLeft: {
    left: 0,
  },
  actionBtn: {
    flex: 1,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  editBtn: {
    backgroundColor: COLORS.primaryContainer,
  },
  archiveBtn: {
    backgroundColor: COLORS.coral,
  },
  restoreBtn: {
    backgroundColor: COLORS.primary,
  },
  actionText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.onPrimary,
  },
});
