import React, { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { 
  type SharedValue,
  useSharedValue, 
  useAnimatedStyle, 
  withTiming, 
  useAnimatedProps 
} from 'react-native-reanimated';
import { AmbientGlowView } from '../../../modules/expo-ambient-glow';
import { useReducedMotionFlag } from '../../utils/motion';
import type { VideoShotResponse } from '../../api/bilibili';

interface PredictiveAmbientGlowProps {
  data: VideoShotResponse | null;
  // 支持数字或 SharedValue，如果是 SharedValue 则可以实现零重渲染
  currentTime: SharedValue<number> | number;
  duration?: number; 
  predictSeconds?: number;
  width?: number;
}

const HEIGHT = 120;

// 使原生组件支持动画属性
const AnimatedAmbientGlowView = Animated.createAnimatedComponent(AmbientGlowView);

export const PredictiveAmbientGlow = React.memo(function PredictiveAmbientGlow({
  data,
  currentTime,
  predictSeconds = 5,
  width: propWidth,
}: PredictiveAmbientGlowProps) {
  const { width: screenWidth } = useWindowDimensions();
  const containerWidth = propWidth || screenWidth;
  const reduceMotion = useReducedMotionFlag();

  const opacity = useSharedValue(0);

  useEffect(() => {
    if (data) {
      opacity.value = withTiming(1, { duration: 1000 });
    } else {
      opacity.value = 0;
    }
  }, [!!data]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  // 使用 useAnimatedProps 将时间同步到原生端，不触发 JS 重渲染
  const animatedProps = useAnimatedProps(() => {
    const time = typeof currentTime === 'number' ? currentTime : currentTime.value;
    return {
      currentTime: time,
    };
  }) as any;

  if (reduceMotion) return null;

  return (
    <Animated.View style={[styles.container, animatedStyle]} pointerEvents="none">
      <AnimatedAmbientGlowView
        style={{ width: containerWidth, height: HEIGHT }}
        snapshotData={data}
        predictSeconds={predictSeconds}
        animatedProps={animatedProps}
      />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: -10, left: 0, right: 0,
    height: 120,
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
});
