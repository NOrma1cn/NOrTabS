/**
 * 迷你进度条组件
 * 控件隐藏时显示在底部
 */

import React, { memo } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import type { MiniProgressProps } from '../types';
import { miniProgressStyles as styles } from '../styles';
import { TIMING } from '../constants';

export const MiniProgress: React.FC<MiniProgressProps> = memo(({
  progress,
  visible,
}) => {
  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(visible ? 1 : 0, {
      duration: TIMING.ANIMATION_DURATION,
    }),
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <View style={[styles.fill, { width: `${progress * 100}%` }]} />
    </Animated.View>
  );
});

MiniProgress.displayName = 'MiniProgress';
