import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useReducedMotion } from 'react-native-reanimated';
import { COLORS, FONTS } from '../theme';

/**
 * Smooth animated circular SVG completion ring.
 */
export default function ProgressRing({
  pct = 0,
  size = 86,
  strokeWidth = 9,
  color = COLORS.primary,
  trackColor = COLORS.primaryTint,
}) {
  const reducedMotion = useReducedMotion();
  const target = Math.max(0, Math.min(100, pct));
  const [animatedPct, setAnimatedPct] = useState(reducedMotion ? target : 0);
  const currentRef = useRef(reducedMotion ? target : 0);

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = target;
      setAnimatedPct(target);
      return;
    }

    const startVal = currentRef.current;
    if (Math.abs(target - startVal) < 0.5) {
      currentRef.current = target;
      setAnimatedPct(target);
      return;
    }

    let rafId = null;
    const duration = 480;
    const startTs = Date.now();

    const step = () => {
      const elapsed = Date.now() - startTs;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (target - startVal) * eased;
      currentRef.current = next;
      setAnimatedPct(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setAnimatedPct(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [target, reducedMotion]);

  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (animatedPct / 100) * c;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          fontFamily: FONTS.extraBold,
          fontSize: size >= 72 ? 17 : 13,
          color: COLORS.text,
        }}
      >
        {Math.round(animatedPct)}%
      </Text>
    </View>
  );
}
