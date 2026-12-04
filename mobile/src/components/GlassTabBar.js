import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, FONTS, GRADIENTS } from '../theme';
import GlassCard from './GlassCard';
import ScaleButton from './ScaleButton';

/**
 * Floating frosted-glass bottom pill tab bar supporting optional raised center CTA mic button.
 */
export default function GlassTabBar({ tabs, activeTabId, onTabPress, bottomInset = 0, isRtl = false }) {
  const orderedTabs = isRtl ? [...tabs].reverse() : tabs;

  return (
    <View style={[styles.wrap, { bottom: Math.max(bottomInset, 10) + 8 }]}>
      <View style={styles.innerFrame}>
        <GlassCard variant="pill" intensity={44} radius={34} style={styles.barShadow} contentStyle={styles.barRow}>
          {orderedTabs.map((item) => {
            const active = activeTabId === item.id;
            if (item.center) {
              return (
                <ScaleButton
                  key={item.id}
                  style={styles.centerSlot}
                  onPress={() => onTabPress(item.id)}
                  accessibilityLabel={item.label}
                >
                  <LinearGradient
                    colors={active ? GRADIENTS.coralButton : GRADIENTS.tealButton}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[styles.centerFab, active && styles.centerFabActive]}
                  >
                    <Ionicons name={item.icon || 'mic'} size={24} color={COLORS.onPrimary} />
                  </LinearGradient>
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
                style={[styles.tabItem, active && styles.tabItemActive]}
                onPress={() => onTabPress(item.id)}
                accessibilityLabel={item.label}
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
        </GlassCard>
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
  barShadow: {
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 9,
  },
  barRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 2,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 5,
    paddingHorizontal: 2,
    borderRadius: 24,
  },
  tabItemActive: {
    backgroundColor: COLORS.primaryTint,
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
  centerSlot: {
    flex: 1.15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    gap: 2,
  },
  centerFab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.92)',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  centerFabActive: {
    transform: [{ scale: 1.04 }],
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
