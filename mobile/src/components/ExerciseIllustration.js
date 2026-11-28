import React, { useState } from 'react';
import { Image, View } from 'react-native';
import Svg, { Circle, Path, Line, Rect } from 'react-native-svg';
import { COLORS } from '../theme';
import { resolveExerciseImage } from '../services/exerciseImages';

export function ExerciseIllustration({ area = 'knee', size = 64 }) {
  const stroke = COLORS.primary;
  const accent = COLORS.primaryContainer;

  const renderShape = () => {
    switch (area) {
      case 'back':
        return (
          <>
            <Circle cx="24" cy="22" r="5" fill={stroke} />
            <Path d="M24 28 C28 36 36 38 44 36" stroke={stroke} strokeWidth="4" fill="none" strokeLinecap="round" />
            <Line x1="16" y1="46" x2="48" y2="46" stroke={accent} strokeWidth="3" strokeLinecap="round" />
          </>
        );
      case 'shoulder':
      case 'neck':
        return (
          <>
            <Circle cx="32" cy="18" r="6" fill={stroke} />
            <Line x1="32" y1="24" x2="32" y2="44" stroke={stroke} strokeWidth="4" strokeLinecap="round" />
            <Path d="M18 32 L32 28 L46 22" stroke={accent} strokeWidth="4" fill="none" strokeLinecap="round" />
          </>
        );
      case 'ankle':
      case 'wrist':
        return (
          <>
            <Path d="M20 20 L28 40 L44 40" stroke={stroke} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx="28" cy="40" r="4" fill={accent} />
          </>
        );
      default:
        return (
          <>
            <Circle cx="22" cy="20" r="5" fill={stroke} />
            <Path d="M16 42 L34 42 L44 28" stroke={stroke} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx="44" cy="28" r="3.5" fill={accent} />
          </>
        );
    }
  };

  return (
    <View style={{ width: size, height: size, borderRadius: 16, backgroundColor: COLORS.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size * 0.8} height={size * 0.8} viewBox="0 0 64 64">
        <Rect x="4" y="4" width="56" height="56" rx="14" fill={COLORS.primaryTint} />
        {renderShape()}
      </Svg>
    </View>
  );
}

export function ExerciseMedia({ exercise, bodyArea, size = 72 }) {
  const [failed, setFailed] = useState(false);
  const uri = resolveExerciseImage(exercise);

  if (!uri || failed) {
    return <ExerciseIllustration area={bodyArea} size={size} />;
  }

  return (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: 16, backgroundColor: COLORS.primaryTint }}
      resizeMode="cover"
      onError={() => setFailed(true)}
    />
  );
}
