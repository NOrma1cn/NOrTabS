/**
 * 全屏进度条组件
 * YouTube 风格 - 横跨整个底部宽度，简洁设计
 */

import React, { useCallback, useRef, memo, useEffect } from 'react';
import { View, StyleSheet, LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../../constants';

interface FullscreenProgressBarProps {
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
}

export const FullscreenProgressBar: React.FC<FullscreenProgressBarProps> = memo(({
  currentTime,
  duration,
  onSeek,
  onSeekStart,
  onSeekEnd,
}) => {
  const progress = useSharedValue(0);
  const isSeeking = useSharedValue(false);
  const trackWidth = useSharedValue(300);
  const durationSV = useSharedValue(duration);
  const isSeekingRef = useRef(false);

  // 布局变化时更新轨道宽度
  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0) {
      trackWidth.value = width;
    }
  }, [trackWidth]);

  useEffect(() => {
    if (duration > 0) {
      durationSV.value = duration;
    }
  }, [duration, durationSV]);

  useEffect(() => {
    if (duration > 0 && !isSeekingRef.current) {
      progress.value = currentTime / duration;
    }
  }, [currentTime, duration, progress]);

  const setSeekingTrue = useCallback(() => {
    isSeekingRef.current = true;
  }, []);

  const notifySeekStart = useCallback(() => {
    onSeekStart();
  }, [onSeekStart]);

  const notifySeekEnd = useCallback((finalTime: number) => {
    onSeek(finalTime);
    setTimeout(() => {
      isSeekingRef.current = false;
    }, 500);
    onSeekEnd();
  }, [onSeek, onSeekEnd]);

  // 拖动手势
  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      'worklet';
      const width = trackWidth.value;
      if (width <= 0) return;

      isSeeking.value = true;
      const newProgress = Math.max(0, Math.min(1, e.x / width));
      progress.value = newProgress;

      runOnJS(setSeekingTrue)();
      runOnJS(notifySeekStart)();
    })
    .onUpdate((e) => {
      'worklet';
      const width = trackWidth.value;
      if (width <= 0) return;

      const newProgress = Math.max(0, Math.min(1, e.x / width));
      progress.value = newProgress;
    })
    .onEnd(() => {
      'worklet';
      const finalTime = progress.value * durationSV.value;
      isSeeking.value = false;
      runOnJS(notifySeekEnd)(finalTime);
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

  // 填充条样式
  const fillStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      width: `${progress.value * 100}%`,
    };
  });

  // 滑块样式
  const thumbStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      left: `${progress.value * 100}%`,
      transform: [
        { scale: withTiming(isSeeking.value ? 1.4 : 1, { duration: 100 }) },
      ],
    };
  });

  // 轨道样式（拖动时变粗）
  const trackStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      height: withTiming(isSeeking.value ? 6 : 3, { duration: 100 }),
    };
  });

  return (
    <GestureDetector gesture={composedGesture}>
      <View style={styles.container} onLayout={handleLayout}>
        <Animated.View style={[styles.track, trackStyle]}>
          <Animated.View style={[styles.fill, fillStyle]} />
        </Animated.View>
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </View>
    </GestureDetector>
  );
});

FullscreenProgressBar.displayName = 'FullscreenProgressBar';

const styles = StyleSheet.create({
  container: {
    height: 24,
    justifyContent: 'center',
    position: 'relative',
  },

  track: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 2,
    overflow: 'hidden',
  },

  fill: {
    height: '100%',
    backgroundColor: COLORS.ACCENT,
    borderRadius: 2,
  },

  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 4,
    backgroundColor: COLORS.WHITE,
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
