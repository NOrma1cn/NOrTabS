/**
 * AmbientGlow - 原生辉光效果组件封装
 * 使用原生 Android View 实现，性能最佳
 */

import React, { memo } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { AmbientGlowView } from '../../../modules/expo-ambient-glow';

interface AmbientGlowProps {
  colors: number[][] | null; // [[r,g,b], [r,g,b], ...] 6个颜色
  reduceMotion?: boolean;
  width?: number;
}

const HEIGHT = 120;

export const AmbientGlow = memo(function AmbientGlow({ colors, reduceMotion, width: propWidth }: AmbientGlowProps) {
  const { width: screenWidth } = useWindowDimensions();
  const containerWidth = propWidth || screenWidth;

  // 减少动效时不渲染
  if (reduceMotion) {
    return null;
  }

  return (
    <View style={styles.container} pointerEvents="none">
      <AmbientGlowView
        colors={colors}
        style={{ width: containerWidth, height: HEIGHT }}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: -10,
    left: 0,
    right: 0,
    height: 120,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
});

export default AmbientGlow;
