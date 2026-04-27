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
import { useResponsive } from '../../../../utils/responsive';

interface FullscreenProgressBarProps {
  currentTime: number;
  duration: number;
  bufferedTime?: number;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
}

export const FullscreenProgressBar: React.FC<FullscreenProgressBarProps> = memo(({
  currentTime,
  duration,
  bufferedTime = 0,
  onSeek,
  onSeekStart,
  onSeekEnd,
}) => {
  const { moderateScale } = useResponsive();
  
  // EXTREME COMPACT constants
  const containerHeight = moderateScale(16, 0.1);
  const trackHeight = moderateScale(2, 0.1);
  const trackHeightActive = moderateScale(4, 0.1); 
  const thumbSize = moderateScale(10, 0.1);

  const initialProgress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const progress = useSharedValue(initialProgress);
  const bufferedProgress = useSharedValue(0);
  const isSeeking = useSharedValue(false);
  const trackWidth = useSharedValue(300);
  const durationSV = useSharedValue(duration);
  const isSeekingRef = useRef(false);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    if (width > 0) trackWidth.value = width;
  }, [trackWidth]);

  useEffect(() => { if (duration > 0) durationSV.value = duration; }, [duration, durationSV]);
  useEffect(() => { if (duration > 0) bufferedProgress.value = Math.max(0, Math.min(1, bufferedTime / duration)); }, [bufferedTime, duration, bufferedProgress]);
  useEffect(() => {
    if (duration > 0 && !isSeekingRef.current) progress.value = currentTime / duration;
  }, [currentTime, duration, progress]);

  const notifySeekStart = useCallback(() => { isSeekingRef.current = true; onSeekStart(); }, [onSeekStart]);
  const notifySeekEnd = useCallback((finalTime: number) => {
    onSeek(finalTime);
    setTimeout(() => { isSeekingRef.current = false; }, 500);
    onSeekEnd();
  }, [onSeek, onSeekEnd]);

  const panGesture = Gesture.Pan()
    .minDistance(0)
    .onStart((e) => {
      'worklet';
      if (trackWidth.value <= 0) return;
      isSeeking.value = true;
      progress.value = Math.max(0, Math.min(1, e.x / trackWidth.value));
      runOnJS(notifySeekStart)();
    })
    .onUpdate((e) => {
      'worklet';
      if (trackWidth.value <= 0) return;
      progress.value = Math.max(0, Math.min(1, e.x / trackWidth.value));
    })
    .onEnd(() => {
      'worklet';
      const finalTime = progress.value * durationSV.value;
      isSeeking.value = false;
      runOnJS(notifySeekEnd)(finalTime);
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
  }));

  const bufferedStyle = useAnimatedStyle(() => ({
    width: `${bufferedProgress.value * 100}%`,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    left: `${progress.value * 100}%`,
    transform: [{ scale: withTiming(isSeeking.value ? 1.4 : 1, { duration: 100 }) }],
  }));

  const trackStyle = useAnimatedStyle(() => ({
    height: withTiming(isSeeking.value ? trackHeightActive : trackHeight, { duration: 100 }),
  }));

  return (
    <GestureDetector gesture={Gesture.Race(panGesture, tapGesture)}>
      <View style={[styles.container, { height: containerHeight }]} onLayout={handleLayout}>
        <Animated.View style={[styles.track, { borderRadius: trackHeight / 2 }, trackStyle]}>
          <Animated.View style={[styles.buffered, bufferedStyle]} />
          <Animated.View style={[styles.fill, fillStyle]} />
        </Animated.View>
        <Animated.View style={[styles.thumb, { width: thumbSize, height: thumbSize, marginTop: -thumbSize / 2, marginLeft: -thumbSize / 2, borderRadius: 2 }, thumbStyle]} />
      </View>
    </GestureDetector>
  );
});

FullscreenProgressBar.displayName = 'FullscreenProgressBar';

const styles = StyleSheet.create({
  container: { justifyContent: 'center', position: 'relative' },
  track: { backgroundColor: 'rgba(255,255,255,0.3)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: COLORS.ACCENT, position: 'absolute', left: 0 },
  buffered: { height: '100%', backgroundColor: 'rgba(255,255,255,0.3)', position: 'absolute', left: 0 },
  thumb: { position: 'absolute', backgroundColor: COLORS.WHITE, top: '50%', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.5, shadowRadius: 6, elevation: 4 },
});
