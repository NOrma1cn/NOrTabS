/**
 * 飞入动画 Hook
 * 负责从列表页到详情页的封面飞入动画
 */

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, Animated } from 'react-native';
import {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing as REasing,
  runOnJS,
} from 'react-native-reanimated';
import type { SourceLayout } from '../../../navigation/RootNavigator';

interface UseFlyAnimationOptions {
  sourceLayout?: SourceLayout;
  rootRef: React.RefObject<View | null>;
  videoContainerRef: React.RefObject<View | null>;
}

export function useFlyAnimation({
  sourceLayout,
  rootRef,
  videoContainerRef,
}: UseFlyAnimationOptions) {
  const [rootOffset, setRootOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rootMeasured, setRootMeasured] = useState(false);
  const [targetLayout, setTargetLayout] = useState<SourceLayout | null>(null);
  const [flyAnimDone, setFlyAnimDone] = useState(!sourceLayout);
  const flyMeasureTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Reanimated shared values
  const flyProgress = useSharedValue(0);
  const flySourceX = useSharedValue(sourceLayout?.x ?? 0);
  const flySourceY = useSharedValue(sourceLayout?.y ?? 0);
  const flySourceW = useSharedValue(sourceLayout?.width ?? 0);
  const flySourceH = useSharedValue(sourceLayout?.height ?? 0);
  const flyTargetX = useSharedValue(0);
  const flyTargetY = useSharedValue(0);
  const flyTargetW = useSharedValue(0);
  const flyTargetH = useSharedValue(0);

  // 旧的 Animated API（备用）
  const flyAnim = useRef(new Animated.Value(0)).current;

  // 测量根容器位置
  const handleRootLayout = useCallback(() => {
    if (!rootRef.current) return;
    rootRef.current.measureInWindow((x, y) => {
      setRootOffset({ x, y });
      setRootMeasured(true);
    });
  }, [rootRef]);

  // 测量目标位置并执行飞入动画
  useEffect(() => {
    if (!sourceLayout || flyAnimDone || !rootMeasured) return;

    const measureAndAnimate = () => {
      if (!videoContainerRef.current) return;
      videoContainerRef.current.measureInWindow((x, y, w, h) => {
        if (w <= 0 || h <= 0) {
          flyMeasureTimerRef.current = setTimeout(measureAndAnimate, 16);
          return;
        }
        const targetX = x - rootOffset.x;
        const targetY = y - rootOffset.y;
        setTargetLayout({ x: targetX, y: targetY, width: w, height: h });

        // 设置 Reanimated shared values
        flySourceX.value = sourceLayout.x - rootOffset.x;
        flySourceY.value = sourceLayout.y - rootOffset.y;
        flySourceW.value = sourceLayout.width;
        flySourceH.value = sourceLayout.height;
        flyTargetX.value = targetX;
        flyTargetY.value = targetY;
        flyTargetW.value = w;
        flyTargetH.value = h;

        // 执行动画
        flyProgress.value = withTiming(1, {
          duration: 280,
          easing: REasing.out(REasing.cubic),
        }, (finished) => {
          if (finished) {
            runOnJS(setFlyAnimDone)(true);
          }
        });
      });
    };

    measureAndAnimate();

    return () => {
      if (flyMeasureTimerRef.current) {
        clearTimeout(flyMeasureTimerRef.current);
        flyMeasureTimerRef.current = null;
      }
    };
  }, [
    sourceLayout,
    flyAnimDone,
    rootMeasured,
    rootOffset.x,
    rootOffset.y,
    flyProgress,
    flySourceX,
    flySourceY,
    flySourceW,
    flySourceH,
    flyTargetX,
    flyTargetY,
    flyTargetW,
    flyTargetH,
    videoContainerRef,
  ]);

  // Reanimated 动画样式
  const flyingCoverAnimStyle = useAnimatedStyle(() => {
    const progress = flyProgress.value;
    return {
      position: 'absolute',
      zIndex: 100,
      top: flySourceY.value + (flyTargetY.value - flySourceY.value) * progress,
      left: flySourceX.value + (flyTargetX.value - flySourceX.value) * progress,
      width: flySourceW.value + (flyTargetW.value - flySourceW.value) * progress,
      height: flySourceH.value + (flyTargetH.value - flySourceH.value) * progress,
      borderRadius: 16 * (1 - progress),
      overflow: 'hidden' as const,
    };
  });

  // 标准化源布局
  const normalizedSourceLayout = useMemo(() => {
    if (!sourceLayout) return null;
    return {
      x: sourceLayout.x - rootOffset.x,
      y: sourceLayout.y - rootOffset.y,
      width: sourceLayout.width,
      height: sourceLayout.height,
    };
  }, [sourceLayout, rootOffset.x, rootOffset.y]);

  // 备用动画样式（使用旧 Animated API）
  const flyingCoverStyle = useMemo(() => {
    if (!normalizedSourceLayout || !targetLayout) return null;
    return {
      position: 'absolute' as const,
      zIndex: 100,
      top: flyAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [normalizedSourceLayout.y, targetLayout.y],
      }),
      left: flyAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [normalizedSourceLayout.x, targetLayout.x],
      }),
      width: flyAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [normalizedSourceLayout.width, targetLayout.width],
      }),
      height: flyAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [normalizedSourceLayout.height, targetLayout.height],
      }),
      borderRadius: flyAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [16, 0],
      }),
    };
  }, [normalizedSourceLayout, targetLayout, flyAnim]);

  // 强制完成动画（导航离开时调用）
  const forceComplete = useCallback(() => {
    flyProgress.value = 1;
    setFlyAnimDone(true);
    if (flyMeasureTimerRef.current) {
      clearTimeout(flyMeasureTimerRef.current);
      flyMeasureTimerRef.current = null;
    }
  }, [flyProgress]);

  return {
    flyAnimDone,
    flyingCoverAnimStyle,
    flyingCoverStyle,
    handleRootLayout,
    forceComplete,
  };
}
