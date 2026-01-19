import { requireNativeViewManager } from 'expo-modules-core';
import * as React from 'react';
import { ViewStyle, StyleProp } from 'react-native';

export interface AmbientGlowProps {
  /**
   * 6个颜色的数组，每个颜色是 [r, g, b]
   */
  colors?: number[][] | null;
  style?: StyleProp<ViewStyle>;
}

const NativeView = requireNativeViewManager('ExpoAmbientGlow');

export function AmbientGlowView(props: AmbientGlowProps) {
  return <NativeView {...props} />;
}

export default AmbientGlowView;
