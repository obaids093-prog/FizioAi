import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * FizioAI brand logo:
 * - onDark: white rounded square with royal blue (#1E3FAE) aligned spine & motion arc
 * - default (on light surface): royal blue (#1E3FAE) rounded square with white spine & arc
 */
export default function Logo({ size = 40, onDark = false, style }) {
  const bgFill = onDark ? '#FFFFFF' : '#1E3FAE';
  const fgFill = onDark ? '#1E3FAE' : '#FFFFFF';

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style}>
      <Rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="26"
        fill={bgFill}
      />
      <Circle cx="38" cy="27" r="7.5" fill={fgFill} />
      <Circle cx="38" cy="50" r="7.5" fill={fgFill} />
      <Circle cx="38" cy="73" r="7.5" fill={fgFill} />
      <Path
        d="M 56 21 C 72 35, 72 65, 56 79"
        stroke={fgFill}
        strokeWidth="7.5"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}
