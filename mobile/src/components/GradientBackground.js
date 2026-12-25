import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { GRADIENTS } from '../theme';

/**
 * Full-screen diagonal Mint (#BDE8DC) -> Aqua (#D9F3EE) -> Peach (#FFD9C2 / #FFC4A8)
 * ambient gradient with soft, low-contrast blurred 3D decorative spheres.
 */
export default function GradientBackground({ children, style, showOrbs = true }) {
  return (
    <View style={[styles.root, style]}>
      <LinearGradient
        colors={['#EBF7F4', '#F4F8F7', '#FFF4EE', '#FFE7DA']}
        locations={[0, 0.36, 0.72, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {showOrbs && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
            <Defs>
              <RadialGradient id="mintOrb" cx="45%" cy="45%" r="50%">
                <Stop offset="0%" stopColor="#1F8F7E" stopOpacity="0.22" />
                <Stop offset="55%" stopColor="#52C4B1" stopOpacity="0.10" />
                <Stop offset="100%" stopColor="#D9F3EE" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="peachOrb" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FF7F61" stopOpacity="0.26" />
                <Stop offset="55%" stopColor="#FFC4A8" stopOpacity="0.12" />
                <Stop offset="100%" stopColor="#FFD9C2" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="softGlowOrb" cx="50%" cy="50%" r="50%">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                <Stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.12" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            {/* Top-left soft 3D mint sphere */}
            <Circle cx="36" cy="96" r="145" fill="url(#mintOrb)" />
            {/* Mid-right subtle luminous sphere */}
            <Circle cx="350" cy="310" r="115" fill="url(#softGlowOrb)" />
            {/* Bottom-right soft 3D peach/coral sphere */}
            <Circle cx="336" cy="688" r="165" fill="url(#peachOrb)" />
            {/* Bottom-left faint mint cushion */}
            <Circle cx="42" cy="760" r="110" fill="url(#mintOrb)" />
          </Svg>
        </View>
      )}

      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F4F8F7',
  },
});
