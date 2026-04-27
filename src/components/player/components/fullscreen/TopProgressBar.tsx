/**
 * 全屏顶部进度条组件
 * 细长条设计，时间显示在两端
 */

import React, { useCallback, useRef, memo, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../../constants';
import { formatTime } from '../../utils';

interface TopProgressBarProps {
  currentTime: number;
  duration: number;
  containerWidth: number;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
}

export const TopProgressBar: React.FC<TopProgressBarProps> = memo(({
  currentTime,
  duration,
  containerWidth,
  onSeek,
  onSeekStart,
  onSeekEnd,
}) => {
  // Avoid a visible 0% -> X% jump on first paint when the fullscreen UI mounts.
  const initialProgress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const progress = useSharedValue(initialProgress);
  const isSeeking = useSharedValue(false);
  const trackWidth = useSharedValue(containerWidth > 0 ? containerWidth : 300);
  const durationSV = useSharedValue(duration);
  const playbackProgress = useSharedValue(0);
  const isSeekingRef = useRef(false);

  // 预览时间（拖动时显示）
  const previewTime = useSharedValue(0);

  useEffect(() => {
    if (containerWidth > 0) {
      trackWidth.value = containerWidth;
    }
  }, [containerWidth, trackWidth]);

  useEffect(() => {
    if (duration > 0) {
      durationSV.value = duration;
    }
  }, [duration, durationSV]);

  useEffect(() => {
    if (duration > 0) {
      const newProgress = currentTime / duration;
      playbackProgress.value = newProgress;
      if (!isSeekingRef.current) {
        progress.value = newProgress;
      }
    }
  }, [currentTime, duration, playbackProgress, progress]);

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
      previewTime.value = newProgress * durationSV.value;

      runOnJS(setSeekingTrue)();
      runOnJS(notifySeekStart)();
    })
    .onUpdate((e) => {
      'worklet';
      const width = trackWidth.value;
      if (width <= 0) return;

      const newProgress = Math.max(0, Math.min(1, e.x / width));
      progress.value = newProgress;
      previewTime.value = newProgress * durationSV.value;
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
        { scale: withTiming(isSeeking.value ? 1.5 : 1, { duration: 100 }) },
      ],
    };
  });

  // 轨道样式
  const trackStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      height: withTiming(isSeeking.value ? 6 : 4, { duration: 100 }),
    };
  });

  return (
    <View style={styles.container}>
      {/* 时间显示 */}
      <Text style={styles.timeText}>{formatTime(currentTime)}</Text>

      {/* 进度条 */}
      <GestureDetector gesture={composedGesture}>
        <View style={styles.progressContainer}>
          <Animated.View style={[styles.track, trackStyle]}>
            <Animated.View style={[styles.fill, fillStyle]} />
          </Animated.View>
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>

      {/* 总时长 */}
      <Text style={styles.timeText}>{formatTime(duration)}</Text>
    </View>
  );
});

TopProgressBar.displayName = 'TopProgressBar';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
  },

  timeText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 12,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    minWidth: 45,
  },

  progressContainer: {
    flex: 1,
    height: 24,
    justifyContent: 'center',
    position: 'relative',
  },

  track: {
    height: 4,
    backgroundColor: COLORS.TRACK_BG,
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
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.WHITE,
    top: '50%',
    marginTop: -6,
    marginLeft: -6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 2,
  },
});
