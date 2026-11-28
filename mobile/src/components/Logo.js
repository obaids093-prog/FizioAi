import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * FizioAI brand logo: royal blue (#1E3FAE) rounded square with a white
 * abstract spine (three rounded dots) and a curved motion arc.
 */
export default function Logo({ size = 40, onDark = false, style }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={style}>
      <Rect
        x="4"
        y="4"
        width="92"
        height="92"
        rx="24"
        fill="#1E3FAE"
        stroke={onDark ? 'rgba(255,255,255,0.35)' : 'none'}
        strokeWidth={onDark ? 3 : 0}
      />
      {/* Three rounded dots forming an abstract spine */}
      <Circle cx="39" cy="27" r="7.5" fill="#FFFFFF" />
      <Circle cx="34" cy="50" r="8" fill="#FFFFFF" />
      <Circle cx="40" cy="73" r="7.5" fill="#FFFFFF" />
      {/* Curved motion arc */}
      <Path
        d="M 55 21 C 74 35, 74 65, 55 79"
        stroke="#FFFFFF"
        strokeWidth="7.5"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}
