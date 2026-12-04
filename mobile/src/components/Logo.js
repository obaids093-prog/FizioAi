import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { COLORS } from '../theme';

/**
 * FizioAI brand logo in the Mint & Peach system:
 * - White/frosted rounded square with teal (#1F8F7E) aligned spine dots & coral (#FF7F61) motion arc
 * - `onDark` kept for backwards compatibility, rendering deep teal (#166E61) square with white dots & coral arc
 */
export default function Logo({ size = 40, onDark = false, style }) {
  const bgFill = onDark ? '#FFFFFF' : '#FFFFFF';
  const dotFill = COLORS.primary;
  const arcStroke = COLORS.coral;
  const borderStroke = onDark ? 'rgba(255,255,255,0.9)' : COLORS.primaryTintStrong;

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style}>
      <Rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="28"
        fill={bgFill}
        stroke={borderStroke}
        strokeWidth="3"
      />
      <Circle cx="38" cy="27" r="7.5" fill={dotFill} />
      <Circle cx="38" cy="50" r="7.5" fill={dotFill} />
      <Circle cx="38" cy="73" r="7.5" fill={dotFill} />
      <Path
        d="M 56 21 C 72 35, 72 65, 56 79"
        stroke={arcStroke}
        strokeWidth="8"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}
