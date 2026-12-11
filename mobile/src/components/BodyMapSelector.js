import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { BODY_AREAS, COLORS, FONTS } from '../theme';
import ScaleButton from './ScaleButton';

// Coordinates aligned directly with the 160x200 anatomical SVG silhouette below.
const JOINT_PINS = [
  { id: 'neck', left: 80, top: 43, side: 'right' },
  { id: 'shoulder', left: 112, top: 56, side: 'right' },
  { id: 'wrist', left: 32, top: 108, side: 'left' },
  { id: 'back', left: 80, top: 93, side: 'right' },
  { id: 'knee', left: 95, top: 142, side: 'right' },
  { id: 'ankle', left: 65, top: 180, side: 'left' },
];

function JointHotspot({ pin, active, label, onSelect }) {
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.42);

  useEffect(() => {
    if (!active || reducedMotion) {
      pulse.value = 1;
      pulseOpacity.value = 0;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.65, { duration: 1050, easing: Easing.out(Easing.cubic) }),
        withTiming(1, { duration: 0 })
      ),
      -1,
      false
    );
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 1050, easing: Easing.out(Easing.cubic) }),
        withTiming(0.55, { duration: 0 })
      ),
      -1,
      false
    );
  }, [active, reducedMotion, pulse, pulseOpacity]);

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
    opacity: pulseOpacity.value,
  }));

  return (
    <ScaleButton
      onPress={() => onSelect(pin.id)}
      accessibilityLabel={label}
      scaleTo={0.9}
      containerStyle={[
        styles.pinAnchor,
        { left: pin.left - 16, top: pin.top - 16 },
      ]}
      style={styles.pinHit}
    >
      {active ? <Animated.View style={[styles.pinPulse, ringStyle]} pointerEvents="none" /> : null}
      <View style={[styles.pinCore, active && styles.pinCoreActive]}>
        <View style={[styles.pinInnerDot, active && styles.pinInnerDotActive]} />
      </View>
    </ScaleButton>
  );
}

/**
 * Interactive anatomical SVG body-map selector synced with FizioAI BODY_AREAS.
 */
export default function BodyMapSelector({ selectedArea = 'knee', onSelectArea, lang = 'en' }) {
  const isUr = lang === 'ur';
  const activeMeta = BODY_AREAS.find((b) => b.id === selectedArea) || BODY_AREAS[0];

  return (
    <View style={styles.cardWrap}>
      <View style={[styles.topRow, isUr && styles.rowReverse]}>
        <View style={styles.hintCol}>
          <Text style={styles.kicker}>
            {isUr ? 'جسم کا مقام منتخب کریں' : 'TAP JOINT TO SELECT'}
          </Text>
          <Text style={[styles.selectedTitle, isUr && styles.urduTitle]}>
            {isUr ? activeMeta.ur : activeMeta.en}
          </Text>
          <Text style={[styles.helperSub, isUr && styles.urduSub]}>
            {isUr
              ? 'نیچے دیے گئے نقشے پر درد والے حصے پر ٹچ کریں'
              : 'Tap any glowing node to target exercises & AI plan'}
          </Text>
        </View>

        <View style={styles.selectedPill}>
          <View style={styles.liveDot} />
          <Text style={styles.selectedPillText}>{activeMeta.en.toUpperCase()}</Text>
        </View>
      </View>

      <View style={styles.stage}>
        <View style={styles.figureBox}>
          <Svg width={160} height={200} viewBox="0 0 160 200" fill="none">
            {/* Soft clinical halo behind torso */}
            <Circle cx="80" cy="96" r="68" fill="rgba(31, 143, 126, 0.08)" />
            {/* Head */}
            <Circle cx="80" cy="24" r="14" fill="rgba(255, 255, 255, 0.85)" stroke={COLORS.primary} strokeWidth="2.5" />
            {/* Neck */}
            <Line x1="80" y1="38" x2="80" y2="50" stroke={COLORS.primary} strokeWidth="6" strokeLinecap="round" />
            {/* Shoulders + Torso silhouette */}
            <Path
              d="M52 54 C52 50 64 48 80 48 C96 48 108 50 108 54 L102 106 C101 112 95 116 80 116 C65 116 59 112 58 106 Z"
              fill="rgba(255, 255, 255, 0.82)"
              stroke={COLORS.primary}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Lumbar Spine Guide */}
            <Line x1="80" y1="54" x2="80" y2="104" stroke="rgba(31, 143, 126, 0.35)" strokeWidth="2.5" strokeDasharray="4 4" strokeLinecap="round" />
            {/* Arms */}
            <Path d="M52 56 L38 82 L32 108" stroke={COLORS.primary} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M108 56 L122 82 L128 108" stroke={COLORS.primary} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
            {/* Legs */}
            <Path d="M68 115 L66 144 L65 182" stroke={COLORS.primary} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            <Path d="M92 115 L94 144 L95 182" stroke={COLORS.primary} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
            {/* Feet base */}
            <Rect x="54" y="182" width="18" height="7" rx="3.5" fill={COLORS.primaryContainer} />
            <Rect x="88" y="182" width="18" height="7" rx="3.5" fill={COLORS.primaryContainer} />
          </Svg>

          {JOINT_PINS.map((pin) => {
            const meta = BODY_AREAS.find((b) => b.id === pin.id);
            const label = isUr ? meta?.ur : meta?.en;
            return (
              <JointHotspot
                key={pin.id}
                pin={pin}
                active={selectedArea === pin.id}
                label={label || pin.id}
                onSelect={onSelectArea}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardWrap: {
    backgroundColor: 'rgba(255, 255, 255, 0.66)',
    borderRadius: 22,
    borderWidth: 1,
    borderTopWidth: 1.5,
    borderColor: COLORS.glassBorder,
    borderTopColor: COLORS.bevelHighlight,
    padding: 12,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 6,
  },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  hintCol: {
    flex: 1,
  },
  kicker: {
    fontFamily: FONTS.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: COLORS.primaryContainer,
  },
  selectedTitle: {
    fontFamily: FONTS.extraBold,
    fontSize: 18,
    color: COLORS.text,
    marginTop: 1,
  },
  urduTitle: {
    fontFamily: FONTS.urduBold,
    fontSize: 17,
    lineHeight: 36,
    textAlign: 'right',
  },
  helperSub: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: COLORS.muted,
    marginTop: 2,
  },
  urduSub: {
    fontFamily: FONTS.urduRegular,
    textAlign: 'right',
    lineHeight: 24,
  },
  selectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 127, 97, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.coral,
  },
  selectedPillText: {
    fontFamily: FONTS.bold,
    fontSize: 11,
    color: COLORS.coralText,
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  figureBox: {
    width: 160,
    height: 200,
    position: 'relative',
  },
  pinAnchor: {
    position: 'absolute',
    width: 32,
    height: 32,
  },
  pinHit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinPulse: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 127, 97, 0.35)',
    borderWidth: 1.5,
    borderColor: COLORS.coral,
  },
  pinCore: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 2,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pinCoreActive: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderColor: COLORS.coralDark,
    backgroundColor: COLORS.coral,
    transform: [{ scale: 1.06 }],
  },
  pinInnerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },
  pinInnerDotActive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
});
