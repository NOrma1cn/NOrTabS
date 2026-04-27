/**
 * 全屏播放 Hook（带推挤侧边栏动画）
 *
 * 注意：尽量把动画放在 UI 线程（shared values）上，避免进入/退出全屏瞬间 JS 卡顿导致掉帧。
 */

import { useCallback, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const TIMING_CONFIG = {
  duration: 400,
  easing: Easing.bezier(0.25, 0.1, 0.25, 1),
};

interface UseFullscreenOptions {
  initialWidth: number;
  initialHeight: number;
}

export function useFullscreen({ initialWidth, initialHeight }: UseFullscreenOptions) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  // 使用 ref 存储动画状态，避免 setState 触发重渲染和 effect 重新执行
  const animatingRef = useRef(false);
  // 使用 ref 存储状态，让回调函数引用保持稳定
  const isFullscreenRef = useRef(false);
  const showSidebarRef = useRef(false);

  // 0..1 progress
  const isFull = useSharedValue(0);
  const showSidebarAnim = useSharedValue(0);

  const endAnimation = useCallback((toFullscreen?: boolean, toSidebar?: boolean) => {
    animatingRef.current = false;

    // 动画结束后才更新 state，避免动画期间的组件树变化
    if (typeof toFullscreen === 'boolean') {
      setIsFullscreen(toFullscreen);
      if (toFullscreen) {
        setShowSidebar(false);
      }
    }
    if (typeof toSidebar === 'boolean') {
      setShowSidebar(toSidebar);
    }
  }, []);

  // 使用 ref 保持函数引用稳定，避免每次 isFullscreen 变化都触发依赖更新
  const toggleFullscreen = useCallback(() => {
    if (animatingRef.current) return;

    const toFullscreen = !isFullscreenRef.current;
    animatingRef.current = true;
    isFullscreenRef.current = toFullscreen;

    if (toFullscreen) {
      showSidebarRef.current = false;
    }

    // 只启动动画，不触发任何 setState
    requestAnimationFrame(() => {
      if (toFullscreen) {
        showSidebarAnim.value = 0;
      }
      isFull.value = withTiming(toFullscreen ? 1 : 0, TIMING_CONFIG, (finished) => {
        if (!finished) return;
        // 动画结束后才更新 state
        runOnJS(endAnimation)(toFullscreen, undefined);
      });
    });
  }, [endAnimation, isFull, showSidebarAnim]);

  const toggleSidebar = useCallback(() => {
    if (!isFullscreenRef.current) return;
    if (animatingRef.current) return;

    const nextState = !showSidebarRef.current;
    showSidebarRef.current = nextState;
    animatingRef.current = true;

    requestAnimationFrame(() => {
      showSidebarAnim.value = withTiming(nextState ? 1 : 0, TIMING_CONFIG, (finished) => {
        if (!finished) return;
        runOnJS(endAnimation)(undefined, nextState);
      });
    });
  }, [endAnimation, showSidebarAnim]);

  // 提供一个检查动画状态的方法，供外部使用
  const isAnimatingFn = useCallback(() => animatingRef.current, []);

  const playerAnimatedStyle = useAnimatedStyle(() => {
    const fullscreenW = interpolate(showSidebarAnim.value, [0, 1], [screenWidth, screenWidth * 0.75]);
    const w = interpolate(isFull.value, [0, 1], [initialWidth, fullscreenW]);
    const h = interpolate(isFull.value, [0, 1], [initialHeight, screenHeight]);

    return {
      position: 'absolute' as const,
      width: w,
      height: h,
      top: 0,
      left: 0,
      zIndex: isFull.value > 0.01 ? 100 : 10,
    };
  });

  const uiInverseStyle = useAnimatedStyle(() => {
    const fullscreenW = interpolate(showSidebarAnim.value, [0, 1], [screenWidth, screenWidth * 0.75]);
    const w = interpolate(isFull.value, [0, 1], [initialWidth, fullscreenW]);
    const h = interpolate(isFull.value, [0, 1], [initialHeight, screenHeight]);

    return {
      position: 'absolute' as const,
      top: 0,
      left: 0,
      width: w,
      height: h,
    };
  });

  const sidebarAnimatedStyle = useAnimatedStyle(() => {
    const sidebarFullWidth = screenWidth * 0.25;
    const translateXFull = interpolate(showSidebarAnim.value, [0, 1], [sidebarFullWidth, 0]);
    const translateX = interpolate(isFull.value, [0, 1], [0, translateXFull]);

    return {
      transform: [{ translateX }],
    };
  });

  const metadataAnimatedStyle = useAnimatedStyle(() => {
    const expandHeight = screenHeight - initialHeight;
    const translateY = interpolate(isFull.value, [0, 1], [0, expandHeight]);

    return {
      transform: [{ translateY }],
    };
  });

  return {
    isFullscreen,
    isAnimatingFn,
    showSidebar,
    toggleFullscreen,
    toggleSidebar,
    progress: isFull,
    sidebarProgress: showSidebarAnim,
    playerAnimatedStyle,
    uiInverseStyle,
    sidebarAnimatedStyle,
    metadataAnimatedStyle,
  };
}
