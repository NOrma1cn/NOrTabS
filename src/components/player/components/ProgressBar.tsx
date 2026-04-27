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
import { useResponsive } from '../../../utils/responsive';

// M3 颜色常量
const ACCENT_COLOR = COLORS.ACCENT;
const CANCEL_COLOR = COLORS.ACCENT_CANCEL;
const TRACK_BG = COLORS.TRACK_BG;
const CANCEL_TRACK_BG = 'rgba(255, 107, 107, 0.2)';

interface ProgressBarProps {
  currentTime: number;
  duration: number;
  bufferedTime?: number;
  containerWidth: number;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
}

export const ProgressBar: React.FC<ProgressBarProps> = memo(({
  currentTime,
  duration,
  bufferedTime = 0,
  containerWidth,
  onSeek,
  onSeekStart,
  onSeekEnd,
}) => {
  const { moderateScale } = useResponsive();
  
  // EXTREME COMPACT constants
  const containerHeight = moderateScale(20, 0.1);
  const trackHeight = moderateScale(4, 0.1);
  const trackHeightActive = moderateScale(6, 0.1); 
  const thumbSize = moderateScale(10, 0.1);

  const progress = useSharedValue(0);
  const bufferedProgress = useSharedValue(0);
  const isSeeking = useSharedValue(false);
  const isCancel = useSharedValue(false);
  const startY = useSharedValue(0);
  const trackWidth = useSharedValue(containerWidth > 0 ? containerWidth : 300);
  const durationSV = useSharedValue(duration);
  const playbackProgress = useSharedValue(0);
  const isSeekingRef = useRef(false);

  useEffect(() => { if (containerWidth > 0) trackWidth.value = containerWidth; }, [containerWidth, trackWidth]);
  useEffect(() => { if (duration > 0) durationSV.value = duration; }, [duration, durationSV]);
  useEffect(() => { if (duration > 0) bufferedProgress.value = Math.max(0, Math.min(1, bufferedTime / duration)); }, [bufferedTime, duration, bufferedProgress]);
  useEffect(() => {
    if (duration > 0) {
      const newProgress = currentTime / duration;
      playbackProgress.value = newProgress;
      if (!isSeekingRef.current) progress.value = newProgress;
    }
  }, [currentTime, duration, playbackProgress, progress]);

  const notifySeekStart = useCallback(() => { isSeekingRef.current = true; onSeekStart(); }, [onSeekStart]);
  const notifySeekEnd = useCallback((cancelled: boolean, finalTime: number) => {
    if (!cancelled) onSeek(finalTime);
    setTimeout(() => { isSeekingRef.current = false; }, 500);
    onSeekEnd();
  }, [onSeek, onSeekEnd]);

  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      'worklet';
      if (trackWidth.value <= 0) return;
      isSeeking.value = true;
      isCancel.value = false;
      startY.value = e.y;
      progress.value = Math.max(0, Math.min(1, e.x / trackWidth.value));
      runOnJS(notifySeekStart)();
    })
    .onUpdate((e) => {
      'worklet';
      if (trackWidth.value <= 0) return;
      isCancel.value = e.y < startY.value - 40;
      progress.value = Math.max(0, Math.min(1, e.x / trackWidth.value));
    })
    .onEnd(() => {
      'worklet';
      const cancelled = isCancel.value;
      const finalTime = progress.value * durationSV.value;
      isSeeking.value = false;
      isCancel.value = false;
      if (cancelled) progress.value = playbackProgress.value;
      runOnJS(notifySeekEnd)(cancelled, finalTime);
    });

  const tapGesture = Gesture.Tap().onEnd((e) => {
    'worklet';
    if (trackWidth.value <= 0) return;
    const newProgress = Math.max(0, Math.min(1, e.x / trackWidth.value));
    progress.value = newProgress;
    runOnJS(onSeek)(newProgress * durationSV.value);
  });

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
    backgroundColor: isCancel.value ? CANCEL_COLOR : ACCENT_COLOR,
  }));

  const bufferedStyle = useAnimatedStyle(() => ({
    width: `${bufferedProgress.value * 100}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    left: `${progress.value * 100}%`,
    transform: [{ scale: withTiming(isSeeking.value ? 1.4 : 1, { duration: 100 }) }],
    backgroundColor: isCancel.value ? CANCEL_COLOR : COLORS.WHITE,
  }));

  const trackStyle = useAnimatedStyle(() => ({
    height: withTiming(isSeeking.value ? trackHeightActive : trackHeight, { duration: 100 }),
    backgroundColor: isCancel.value ? CANCEL_TRACK_BG : TRACK_BG,
  }));

  return (
    <GestureDetector gesture={Gesture.Race(panGesture, tapGesture)}>
      <View style={[localStyles.container, { height: containerHeight }]}>
        <Animated.View style={[localStyles.track, { borderRadius: trackHeight / 2 }, trackStyle]}>
          <Animated.View style={[localStyles.buffered, bufferedStyle]} />
          <Animated.View style={[localStyles.fill, fillStyle]} />
        </Animated.View>
        <Animated.View style={[localStyles.thumb, { width: thumbSize, height: thumbSize, marginTop: -thumbSize / 2, marginLeft: -thumbSize / 2, borderRadius: 2 }, thumbStyle]} />
      </View>
    </GestureDetector>
  );
});

ProgressBar.displayName = 'ProgressBar';

const localStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', position: 'relative' },
  track: { overflow: 'hidden' },
  fill: { height: '100%', position: 'absolute', left: 0 },
  buffered: { height: '100%', backgroundColor: 'rgba(255, 255, 255, 0.3)', position: 'absolute', left: 0 },
  thumb: { position: 'absolute', top: '50%', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.5, shadowRadius: 6, elevation: 4 },
});
