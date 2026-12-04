import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONTS, GRADIENTS } from '../theme';
import GlassCard from './GlassCard';
import ScaleButton from './ScaleButton';

/**
 * Floating frosted-glass bottom pill tab bar with spring-sliding active pill
 * and raised 3D domed center CTA mic button.
 */
export default function GlassTabBar({ tabs, activeTabId, onTabPress, bottomInset = 0, isRtl = false }) {
  const orderedTabs = isRtl ? [...tabs].reverse() : tabs;
  const reducedMotion = useReducedMotion();
  const layoutsRef = useRef({});
  const tabsRef = useRef(orderedTabs);
  tabsRef.current = orderedTabs;
  const hasMeasuredRef = useRef(false);

  const pillX = useSharedValue(0);
  const pillW = useSharedValue(0);
  const pillOpacity = useSharedValue(0);

  const movePillToTab = useCallback((tabId, animate = true) => {
    const activeTab = tabsRef.current.find((item) => item.id === tabId);
    if (!activeTab || activeTab.center) {
      pillOpacity.value = animate && !reducedMotion ? withTiming(0, { duration: 150 }) : 0;
      return;
    }
    const box = layoutsRef.current[tabId];
    if (!box || box.width <= 0) return;

    if (!animate || reducedMotion || !hasMeasuredRef.current) {
      pillX.value = box.x;
      pillW.value = box.width;
      pillOpacity.value = 1;
      hasMeasuredRef.current = true;
      return;
    }

    pillX.value = withSpring(box.x, { damping: 20, stiffness: 230 });
    pillW.value = withSpring(box.width, { damping: 20, stiffness: 230 });
    pillOpacity.value = withTiming(1, { duration: 150 });
  }, [pillOpacity, pillW, pillX, reducedMotion]);

  useEffect(() => {
    movePillToTab(activeTabId, true);
  }, [activeTabId, isRtl, tabs.length, movePillToTab]);

  const slidingPillStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    width: pillW.value,
    transform: [{ translateX: pillX.value }],
  }));

  return (
    <View style={[styles.wrap, { bottom: Math.max(bottomInset, 12) + 8 }]}>
      <View style={styles.innerFrame}>
        <View style={[styles.barShell, styles.barShadow]}>
          <GlassCard
            variant="pill"
            intensity={44}
            radius={34}
            style={StyleSheet.absoluteFill}
            contentStyle={styles.glassFill}
          />
          <View style={styles.barRow}>
            <Animated.View pointerEvents="none" style={[styles.slidingPill, slidingPillStyle]} />

            {orderedTabs.map((item) => {
              const active = activeTabId === item.id;
              if (item.center) {
                return (
                  <ScaleButton
                    key={item.id}
                    containerStyle={styles.centerSlotWrap}
                    style={styles.centerSlot}
                    onPress={() => onTabPress(item.id)}
                    depth={3}
                    scaleTo={0.94}
                    accessibilityLabel={item.label}
                  >
                    <View
                      style={[
                        styles.centerHalo,
                        active && styles.centerHaloActive,
                      ]}
                    >
                      <View
                        style={[
                          styles.centerBase3d,
                          { backgroundColor: active ? COLORS.coralDepth : COLORS.primaryDepth },
                        ]}
                      >
                        <LinearGradient
                          colors={active ? GRADIENTS.coralButton : GRADIENTS.tealButton}
                          start={{ x: 0.12, y: 0 }}
                          end={{ x: 0.88, y: 1 }}
                          style={[styles.centerFab, active && styles.centerFabActive]}
                        >
                          <View pointerEvents="none" style={styles.centerDomeGloss} />
                          <Ionicons
                            name={item.icon || 'mic'}
                            size={24}
                            color={active ? COLORS.text : COLORS.onPrimary}
                          />
                        </LinearGradient>
                      </View>
                    </View>
                    <Text
                      numberOfLines={1}
                      style={[styles.centerLabel, active && styles.centerLabelActive]}
                    >
                      {item.label}
                    </Text>
                  </ScaleButton>
                );
              }

              return (
                <ScaleButton
                  key={item.id}
                  containerStyle={styles.tabItemWrap}
                  style={styles.tabItem}
                  onPress={() => onTabPress(item.id)}
                  accessibilityLabel={item.label}
                  onLayout={(e) => {
                    const { x, width } = e.nativeEvent.layout;
                    layoutsRef.current[item.id] = { x, width };
                    if (activeTabId === item.id) {
                      movePillToTab(item.id, hasMeasuredRef.current);
                    }
                  }}
                >
                  <Ionicons
                    name={active ? item.icon : `${item.icon}-outline`}
                    size={21}
                    color={active ? COLORS.primaryContainer : COLORS.muted}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.tabLabel, active && styles.tabLabelActive]}
                  >
                    {item.label}
                  </Text>
                </ScaleButton>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  innerFrame: {
    width: '100%',
    maxWidth: 480,
  },
  barShell: {
    position: 'relative',
    borderRadius: 34,
    overflow: 'visible',
  },
  glassFill: {
    flex: 1,
  },
  barShadow: {
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  barRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 2,
    position: 'relative',
    overflow: 'visible',
  },
  slidingPill: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 0,
    borderRadius: 24,
    backgroundColor: COLORS.primaryTint,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.9)',
  },
  tabItemWrap: {
    flex: 1,
  },
  tabItem: {
    width: '100%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 5,
    paddingHorizontal: 2,
    borderRadius: 24,
  },
  tabLabel: {
    fontFamily: FONTS.semiBold,
    fontSize: 10.5,
    color: COLORS.muted,
  },
  tabLabelActive: {
    color: COLORS.primaryContainer,
    fontFamily: FONTS.bold,
  },
  centerSlotWrap: {
    flex: 1.15,
  },
  centerSlot: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    gap: 3,
  },
  centerHalo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    padding: 3.5,
    shadowColor: COLORS.primaryContainer,
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 11,
  },
  centerHaloActive: {
    shadowColor: COLORS.coral,
    shadowOpacity: 0.38,
  },
  centerBase3d: {
    flex: 1,
    borderRadius: 27,
    paddingBottom: 3.5,
    overflow: 'hidden',
  },
  centerFab: {
    flex: 1,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.55)',
    overflow: 'hidden',
    position: 'relative',
  },
  centerDomeGloss: {
    position: 'absolute',
    top: 3,
    left: 11,
    right: 11,
    height: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.26)',
  },
  centerFabActive: {
    transform: [{ scale: 1.02 }],
  },
  centerLabel: {
    fontFamily: FONTS.bold,
    fontSize: 10.5,
    color: COLORS.primaryContainer,
  },
  centerLabelActive: {
    color: COLORS.coralText,
  },
});
