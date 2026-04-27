import { requireNativeViewManager } from 'expo-modules-core';
import * as React from 'react';
import { ViewStyle, StyleProp } from 'react-native';

export interface AmbientGlowProps {
  /**
   * 6个颜色的数组，每个颜色是 [r, g, b]
   */
  colors?: number[][] | null;

  /**
   * 视频分镜 / 取色数据（由 bilibili API 提供）
   */
  snapshotData?: any;

  /**
   * 当前播放时间（秒）
   */
  currentTime?: number;

  /**
   * 预测时间窗口（秒）
   */
  predictSeconds?: number;
  style?: StyleProp<ViewStyle>;
}

const NativeView = requireNativeViewManager('ExpoAmbientGlow');

export function AmbientGlowView(props: AmbientGlowProps) {
  return <NativeView {...props} />;
}

export default AmbientGlowView;
