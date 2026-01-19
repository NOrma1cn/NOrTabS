/**
 * 手势指示器组件
 * Material 3 无彩色风格
 * 显示音量、亮度、快进/快退的反馈
 */

import React, { useEffect } from 'react';
import { Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import type { GestureIndicatorProps } from '../types';
import { indicatorStyles as styles } from '../styles';
import { TIMING, COLORS } from '../constants';

export const GestureIndicator: React.FC<GestureIndicatorProps> = ({
  type,
  value,
  seekDelta = 0,
  visible,
}) => {
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, {
      duration: TIMING.ANIMATION_DURATION * 0.75,
    });
  }, [visible, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!type) return null;

  const getIcon = (): keyof typeof Ionicons.glyphMap => {
    if (type === 'volume') {
      if (value <= 0) return 'volume-mute';
      if (value < 0.5) return 'volume-low';
      return 'volume-high';
    }
    if (type === 'brightness') {
      return 'sunny';
    }
    if (type === 'seek') {
      return seekDelta >= 0 ? 'play-forward' : 'play-back';
    }
    return 'help';
  };

  const getText = (): string => {
    if (type === 'volume') {
      return `音量 ${Math.round(value * 100)}%`;
    }
    if (type === 'brightness') {
      return `亮度 ${Math.round(value * 100)}%`;
    }
    if (type === 'seek') {
      const sign = seekDelta >= 0 ? '+' : '';
      return `${sign}${Math.round(seekDelta)}s`;
    }
    return '';
  };

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      <Ionicons name={getIcon()} size={28} color={COLORS.TEXT_PRIMARY} />
      <Text style={styles.text}>{getText()}</Text>
    </Animated.View>
  );
};
