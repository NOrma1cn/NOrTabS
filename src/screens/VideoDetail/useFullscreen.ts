/**
 * 全屏播放 Hook（带收缩动画功能）
 */

import { useState, useCallback } from 'react';
import { StatusBar, useWindowDimensions } from 'react-native';
import {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import * as NavigationBar from 'expo-navigation-bar';
import type { WebView } from 'react-native-webview';

// 动画配置
const TIMING_CONFIG = {
  duration: 400,
  easing: Easing.bezier(0.25, 0.1, 0.25, 1),
};

const PIP_SIZE = 200;
const PIP_MARGIN = 16;

interface UseFullscreenOptions {
  playerRef: React.RefObject<WebView | null>;
  initialWidth: number;
  initialHeight: number;
  sidebarWidth: number;
  metadataHeight: number;
}

export function useFullscreen({ playerRef, initialWidth, initialHeight, sidebarWidth, metadataHeight }: UseFullscreenOptions) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPlayerUI, setShowPlayerUI] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [isPipActive, setIsPipActive] = useState(false);
  const [isPipCompact, setIsPipCompact] = useState(false);
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const playerAspectRatio = initialWidth / initialHeight;
  const pipHeight = PIP_SIZE / playerAspectRatio;
  const pipTargetX = screenWidth - PIP_SIZE - PIP_MARGIN;
  const pipTargetY = screenHeight - pipHeight - PIP_MARGIN;

  // 0 = 常规, 1 = 全屏
  const isFull = useSharedValue(0);
  // 全屏模式下侧边栏是否显示
  const showSidebarAnim = useSharedValue(0);
  // Pip 裁剪进度
  const pipProgress = useSharedValue(0);
  // Pip 缩放进度（裁剪结束后才开始）
  const pipScale = useSharedValue(0);
  // 切换全屏（原有逻辑）
  const toggleFullscreen = useCallback(async () => {

    if (isAnimating) return;
    const toFullscreen = !isFullscreen;

    // 标记动画开始，隐藏 UI
    setIsAnimating(true);
    setShowPlayerUI(false);

    // 重置侧边栏状态
    if (toFullscreen) {
      setShowSidebar(false);
      showSidebarAnim.value = 0;
    }

    // 设置全屏状态
    setIsFullscreen(toFullscreen);

    // 触发动画
    isFull.value = toFullscreen ? 1 : 0;

    // 动画结束后显示 UI
    setTimeout(() => {
      setIsAnimating(false);
      setShowPlayerUI(true);
    }, 500);

    playerRef.current?.postMessage(JSON.stringify({
      type: 'set_fullscreen',
      state: toFullscreen,
    }));

    if (toFullscreen) {
      StatusBar.setHidden(true);
      NavigationBar.setVisibilityAsync('hidden');
    } else {
      setTimeout(() => {
        StatusBar.setHidden(false);
        NavigationBar.setVisibilityAsync('visible');
      }, 500);
    }
  }, [isAnimating, isFullscreen, playerRef, isFull, showSidebarAnim]);

  const toggleSidebar = useCallback(() => {
    if (!isFullscreen) return;
    
    // 动画期间禁止重复点击
    if (isAnimating) return;
    
    const nextState = !showSidebar;
    setShowSidebar(nextState);
    
    // 隐藏控制层 UI，避免动画期间被反复点击
    setIsAnimating(true);
    setShowPlayerUI(false);
    
    // 触发动画
    showSidebarAnim.value = nextState ? 1 : 0;
    
    // 动画结束后恢复 UI
    setTimeout(() => {
      setIsAnimating(false);
      setShowPlayerUI(true);
    }, 500);
  }, [isFullscreen, showSidebar, showSidebarAnim, isAnimating]);

  const enterPip = useCallback(() => {
    if (isAnimating || isFullscreen || isPipActive) return;

    setIsAnimating(true);
    setShowPlayerUI(false);
    setIsPipActive(true);
    setIsPipCompact(false);

    pipScale.value = 0;
    pipProgress.value = withTiming(1, { ...TIMING_CONFIG, duration: 320 }, (finished) => {
      if (!finished) return;
      pipScale.value = withTiming(1, { ...TIMING_CONFIG, duration: 220 }, (scaleDone) => {
        if (scaleDone) {
          runOnJS(setIsPipCompact)(true);
          runOnJS(setIsAnimating)(false);
          runOnJS(setShowPlayerUI)(true);
        }
      });
    });
  }, [isAnimating, isFullscreen, isPipActive, pipProgress, pipScale]);

  const exitPip = useCallback(() => {
    if (isAnimating || !isPipActive) return;

    setIsAnimating(true);
    setShowPlayerUI(false);
    setIsPipCompact(false);

    pipScale.value = withTiming(0, { ...TIMING_CONFIG, duration: 200 }, (scaleDone) => {
      if (!scaleDone) return;
      pipProgress.value = withTiming(0, { ...TIMING_CONFIG, duration: 260 }, (finished) => {
        if (finished) {
          runOnJS(setIsPipActive)(false);
          runOnJS(setIsAnimating)(false);
          runOnJS(setShowPlayerUI)(true);
        }
      });
    });
  }, [isAnimating, isPipActive, pipProgress, pipScale]);

  const handleFullscreenExitComplete = useCallback(() => {}, []);

  // 播放器动画样式 - 支持全屏侧边栏模式
  const playerAnimatedStyle = useAnimatedStyle(() => {
    // 计算播放器宽度：全屏时默认全宽，显示侧边栏时 75%
    const playerWidth = isFull.value 
      ? (showSidebarAnim.value ? screenWidth * 0.75 : screenWidth)
      : initialWidth;
    return {
      position: 'absolute' as const,
      width: withTiming(playerWidth, TIMING_CONFIG),
      height: withTiming(isFull.value ? screenHeight : initialHeight, TIMING_CONFIG),
      top: withTiming(isFull.value ? 0 : 0, TIMING_CONFIG),
      left: withTiming(isFull.value ? 0 : 0, TIMING_CONFIG),
      zIndex: isFull.value > 0 ? 100 : 10,
    };
  });

  const uiInverseStyle = useAnimatedStyle(() => {
    const playerWidth = isFull.value 
      ? (showSidebarAnim.value ? screenWidth * 0.75 : screenWidth)
      : initialWidth;
    return {
      position: 'absolute' as const,
      top: 0,
      left: 0,
      width: withTiming(playerWidth, TIMING_CONFIG),
      height: withTiming(isFull.value ? screenHeight : initialHeight, TIMING_CONFIG),
    };
  });

  // 侧边栏动画样式 - 支持全屏侧边栏模式
  const sidebarAnimatedStyle = useAnimatedStyle(() => {
    if (isFull.value === 0) {
      // 小窗模式：translateX = 0（显示在右侧）
      return {
        transform: [{ translateX: withTiming(0, TIMING_CONFIG) }],
        pointerEvents: 'auto' as const,
      };
    } else {
      // 全屏模式
      const sidebarFullWidth = screenWidth * 0.25;
      return {
        transform: [
          { translateX: withTiming(showSidebarAnim.value ? 0 : sidebarFullWidth, TIMING_CONFIG) }
        ],
        pointerEvents: showSidebarAnim.value > 0.5 ? 'auto' as const : 'none' as const,
      };
    }
  });

  // 元数据动画样式 - translate 推出
  const metadataAnimatedStyle = useAnimatedStyle(() => {
    const expandHeight = screenHeight - initialHeight;
    return {
      transform: [
        { translateY: withTiming(isFull.value ? expandHeight : 0, TIMING_CONFIG) }
      ],
      pointerEvents: isFull.value > 0.5 ? 'none' : 'auto',
    };
  });

  const pipContainerStyle = useAnimatedStyle(() => {
    const progress = pipProgress.value;
    const clipWidth = interpolate(progress, [0, 1], [screenWidth, initialWidth]);
    const clipHeight = clipWidth / playerAspectRatio;
    const left = screenWidth - clipWidth;
    const top = screenHeight - clipHeight;
    const scale = interpolate(pipScale.value, [0, 1], [1, PIP_SIZE / initialWidth]);
    const translateX = interpolate(pipScale.value, [0, 1], [0, pipTargetX - (screenWidth - initialWidth)]);
    const translateY = interpolate(pipScale.value, [0, 1], [0, pipTargetY - (screenHeight - initialHeight)]);

    return {
      position: 'absolute' as const,
      width: clipWidth,
      height: clipHeight,
      left,
      top,
      overflow: 'hidden',
      transform: [{ scale }, { translateX }, { translateY }],
      zIndex: progress > 0 ? 200 : 10,
    };
  });

  const pipContentStyle = useAnimatedStyle(() => {
    const progress = pipProgress.value;
    const translateX = interpolate(progress, [0, 1], [0, screenWidth - initialWidth]);
    const translateY = interpolate(progress, [0, 1], [0, screenHeight - initialHeight]);

    return {
      width: screenWidth,
      height: screenHeight,
      transform: [{ translateX }, { translateY }],
    };
  });

  return {
    isFullscreen,
    isPipActive,
    isPipCompact,
    showPlayerUI,
    isAnimating,
    showSidebar,
    toggleFullscreen,
    toggleSidebar,
    enterPip,
    exitPip,
    handleFullscreenExitComplete,
    progress: isFull,
    playerAnimatedStyle,
    uiInverseStyle,
    sidebarAnimatedStyle,
    metadataAnimatedStyle,
    pipContainerStyle,
    pipContentStyle,
  };
}
