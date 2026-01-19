/**
 * 进度条组件
 * 支持拖拽跳转、上划取消
 * 使用 Reanimated SharedValue 实现平滑拖动（完全在 UI 线程）
 */

import React, { useCallback, useRef, memo, useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../constants';

// M3 颜色常量
const ACCENT_COLOR = COLORS.ACCENT;
const CANCEL_COLOR = COLORS.ACCENT_CANCEL;
const TRACK_BG = COLORS.TRACK_BG;
const CANCEL_TRACK_BG = 'rgba(255, 107, 107, 0.2)';

interface ProgressBarProps {
  currentTime: number;
  duration: number;
  containerWidth: number;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
}

export const ProgressBar: React.FC<ProgressBarProps> = memo(({
  currentTime,
  duration,
  containerWidth,
  onSeek,
  onSeekStart,
  onSeekEnd,
}) => {
  // 使用 SharedValue 实现平滑动画
  const progress = useSharedValue(0);
  const isSeeking = useSharedValue(false);
  const isCancel = useSharedValue(false);
  const startY = useSharedValue(0);
  const trackWidth = useSharedValue(containerWidth > 0 ? containerWidth : 300);
  const durationSV = useSharedValue(duration);
  // 用于存储播放进度，拖动时不更新
  const playbackProgress = useSharedValue(0);
  // JS 层的 seeking 标志，用于阻止 useEffect 更新
  const isSeekingRef = useRef(false);

  // 同步 containerWidth 到 SharedValue
  useEffect(() => {
    if (containerWidth > 0) {
      trackWidth.value = containerWidth;
    }
  }, [containerWidth, trackWidth]);

  // 同步 duration 到 SharedValue
  useEffect(() => {
    if (duration > 0) {
      durationSV.value = duration;
    }
  }, [duration, durationSV]);

  // 在 JS 层同步进度到 playbackProgress
  useEffect(() => {
    if (duration > 0) {
      const newProgress = currentTime / duration;
      playbackProgress.value = newProgress;
      // 使用 JS ref 判断，避免 SharedValue 读取延迟
      if (!isSeekingRef.current) {
        progress.value = newProgress;
      } else {
        console.log('[ProgressBar] Skipped progress update during seeking:', {
          currentTime,
          newProgress,
          isSeekingRef: isSeekingRef.current,
        });
      }
    }
  }, [currentTime, duration, playbackProgress, progress]);

  // 设置 seeking 标志 - 必须在 notifySeekStart 之前调用
  const setSeekingTrue = useCallback(() => {
    console.log('[ProgressBar] setSeekingTrue called');
    isSeekingRef.current = true;
  }, []);

  // JS 回调函数
  const notifySeekStart = useCallback(() => {
    console.log('[ProgressBar] notifySeekStart');
    onSeekStart();
  }, [onSeekStart]);

  const notifySeekEnd = useCallback((cancelled: boolean, finalTime: number) => {
    console.log('[ProgressBar] notifySeekEnd:', { cancelled, finalTime });
    if (!cancelled) {
      onSeek(finalTime);
    }
    // 延迟重置标志，等待 seek 完成
    setTimeout(() => {
      isSeekingRef.current = false;
      console.log('[ProgressBar] isSeekingRef reset to false');
    }, 500);
    onSeekEnd();
  }, [onSeek, onSeekEnd]);

  // 拖动手势 - 完全在 UI 线程处理
  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      'worklet';
      const width = trackWidth.value;
      if (width <= 0) return;

      isSeeking.value = true;
      isCancel.value = false;
      startY.value = e.y;

      const newProgress = Math.max(0, Math.min(1, e.x / width));
      progress.value = newProgress;

      // 先设置标志，再通知开始
      runOnJS(setSeekingTrue)();
      runOnJS(notifySeekStart)();
    })
    .onUpdate((e) => {
      'worklet';
      const width = trackWidth.value;
      if (width <= 0) return;

      isCancel.value = e.y < startY.value - 40;
      const newProgress = Math.max(0, Math.min(1, e.x / width));
      progress.value = newProgress;
    })
    .onEnd(() => {
      'worklet';
      const cancelled = isCancel.value;
      const finalProgress = progress.value;
      const finalTime = finalProgress * durationSV.value;

      isSeeking.value = false;
      isCancel.value = false;

      if (cancelled) {
        // 取消时恢复到播放进度
        progress.value = playbackProgress.value;
      }

      runOnJS(notifySeekEnd)(cancelled, finalTime);
    });

  // 点击跳转
  const tapGesture = Gesture.Tap()
    .onEnd((e) => {
      'worklet';
      const width = trackWidth.value;
      if (width <= 0) return;

      const newProgress = Math.max(0, Math.min(1, e.x / width));
      progress.value = newProgress;
      const time = newProgress * durationSV.value;
      runOnJS(onSeek)(time);
    });

  const composedGesture = Gesture.Race(panGesture, tapGesture);

  // 动画样式 - 填充条
  const fillStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      width: `${progress.value * 100}%`,
      backgroundColor: isCancel.value ? CANCEL_COLOR : ACCENT_COLOR,
    };
  });

  // 动画样式 - 滑块
  const thumbStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      left: `${progress.value * 100}%`,
      transform: [
        { scale: withTiming(isSeeking.value ? 1.4 : 1, { duration: 100 }) },
      ],
      backgroundColor: isCancel.value ? CANCEL_COLOR : COLORS.WHITE,
    };
  });

  // 动画样式 - 轨道
  const trackStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      height: withTiming(isSeeking.value ? 8 : 6, { duration: 100 }),
      backgroundColor: isCancel.value ? CANCEL_TRACK_BG : TRACK_BG,
    };
  });

  return (
    <GestureDetector gesture={composedGesture}>
      <View style={localStyles.container}>
        <Animated.View style={[localStyles.track, trackStyle]}>
          <Animated.View style={[localStyles.fill, fillStyle]} />
        </Animated.View>
        <Animated.View style={[localStyles.thumb, thumbStyle]} />
      </View>
    </GestureDetector>
  );
});

ProgressBar.displayName = 'ProgressBar';

// 本地样式
const localStyles = StyleSheet.create({
  container: {
    flex: 1,
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 6,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 4,
    top: '50%',
    marginTop: -7,
    marginLeft: -7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 4,
  },
});
