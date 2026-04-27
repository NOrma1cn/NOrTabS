/**
 * NativePlayer - 原生视频播放器组件
 *
 * 基于 react-native-video (ExoPlayer) 的模块化播放器
 * 阶段1: 基础播放器 + 控制 UI
 */

import React, {
  useCallback,
  useImperativeHandle,
  useMemo,
  useState,
  useRef,
  useEffect,
} from 'react';
import { View, StyleSheet, Text, Platform, UIManager } from 'react-native';
import Video, { ResizeMode } from 'react-native-video';
import ViewType from 'react-native-video/lib/types/ViewType';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';

// 测试帧率的随机移动小球
const BouncingBall = ({ containerWidth, containerHeight }: { containerWidth: number; containerHeight: number }) => {
  const translateX = useSharedValue(50);
  const translateY = useSharedValue(50);

  useEffect(() => {
    if (containerWidth <= 0 || containerHeight <= 0) return;

    // 水平方向动画
    translateX.value = withRepeat(
      withSequence(
        withTiming(containerWidth - 50, { duration: 2000, easing: Easing.linear }),
        withTiming(50, { duration: 2000, easing: Easing.linear })
      ),
      -1,
      false
    );

    // 垂直方向动画（不同周期，产生随机效果）
    translateY.value = withRepeat(
      withSequence(
        withTiming(containerHeight - 50, { duration: 1500, easing: Easing.linear }),
        withTiming(50, { duration: 1500, easing: Easing.linear })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(translateX);
      cancelAnimation(translateY);
    };
  }, [containerWidth, containerHeight, translateX, translateY]);

  const animatedStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
      ],
    };
  });

  return (
    <Animated.View style={[ballStyles.ball, animatedStyle]}>
      <Text style={ballStyles.text}>60fps?</Text>
    </Animated.View>
  );
};

const ballStyles = StyleSheet.create({
  ball: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#ff4444',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 999,
    elevation: 999,
  },
  text: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});

// Types
import type {
  NativePlayerProps,
  NativePlayerRef,
  GestureType,
} from './types';

// Hooks
import { usePlayerCore, usePlayerControls } from './hooks';

// Components
import {
  PlayerControls,
  GestureIndicator,
  MiniProgress,
} from './components';

// Utils & Constants
import { calculateProgress } from './utils';
import { DEFAULTS, GESTURE, TIMING } from './constants';

/**
 * 检查原生视频组件是否可用
 */
function checkNativeVideoAvailable(): boolean {
  const config =
    typeof UIManager.getViewManagerConfig === 'function'
      ? UIManager.getViewManagerConfig('RCTVideo')
      : (UIManager as any)?.RCTVideo;
  return !!config;
}

/**
 * NativePlayer 主组件
 */
export const NativePlayer = React.forwardRef<NativePlayerRef, NativePlayerProps>(
  (props, ref) => {
    const {
      source,
      danmakus = [],
      showDanmaku: showDanmakuProp = true,
      qualityOptions = [],
      currentQuality = DEFAULTS.QUALITY,
      initialPosition = 0,
      autoPlay = true,
      onReady,
      onProgress,
      onEnd,
      onQualityChange,
      onFullscreenChange,
      onCollapseToPip,
      onError,
    } = props;

    // 检查原生视频是否可用
    const hasNativeVideo = useMemo(() => checkNativeVideoAvailable(), []);

    // 容器尺寸
    const [containerSize, setContainerSize] = useState<{ width: number; height: number } | null>(null);
    const handleLayout = useCallback((e: any) => {
      const { width, height } = e.nativeEvent.layout;
      setContainerSize({ width, height });
    }, []);

    // 播放器核心状态
    const {
      videoRef,
      state,
      updateState,
      handlers,
      controls,
    } = usePlayerCore({
      initialPosition,
      autoPlay,
      onReady,
      onProgress,
      onEnd,
      onError,
    });

    // 播放器控制逻辑
    const playerControls = usePlayerControls({
      videoRef,
      state,
      updateState,
      onQualityChange,
      onFullscreenChange,
    });

    // 手势状态
    const [gestureType, setGestureType] = useState<GestureType>(null);
    const [gestureValue, setGestureValue] = useState(0);
    const [seekDelta, setSeekDelta] = useState(0);
    const gestureStartX = useRef(0);
    const gestureStartY = useRef(0);
    const gestureStartValue = useRef(0);
    const gestureStartTime = useRef(0);

    // 暴露 ref 方法
    useImperativeHandle(ref, () => ({
      play: controls.play,
      pause: controls.pause,
      seek: controls.seek,
      getCurrentTime: () => state.currentTime,
      getDuration: () => state.duration,
      isPlaying: () => state.isPlaying,
      setVolume: controls.setVolume,
    }), [state, controls]);

    // 双击快进/快退
    const handleDoubleTap = useCallback((isLeft: boolean) => {
      const delta = isLeft ? -GESTURE.DOUBLE_TAP_SEEK : GESTURE.DOUBLE_TAP_SEEK;
      const newTime = Math.max(0, Math.min(state.duration, state.currentTime + delta));
      controls.seek(newTime);

      // 显示指示器
      setGestureType('seek');
      setSeekDelta(delta);
      setTimeout(() => setGestureType(null), TIMING.GESTURE_INDICATOR_DURATION);
    }, [state.duration, state.currentTime, controls]);

    // 手势处理
    const playerWidth = containerSize?.width || 1;

    // 单击手势
    const tapGesture = Gesture.Tap()
      .onEnd(() => {
        runOnJS(playerControls.toggleControls)();
      });

    // 双击手势
    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .onEnd((e) => {
        const isLeft = e.x < playerWidth / 2;
        runOnJS(handleDoubleTap)(isLeft);
      });

    // 滑动手势
    const panGesture = Gesture.Pan()
      .onStart((e) => {
        gestureStartX.current = e.x;
        gestureStartY.current = e.y;
        gestureStartTime.current = state.currentTime;
      })
      .onUpdate((e) => {
        const dx = e.x - gestureStartX.current;
        const dy = e.y - gestureStartY.current;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);

        // 判断手势类型
        if (!gestureType) {
          if (absDy > GESTURE.VERTICAL_THRESHOLD && absDy > absDx * 1.5) {
            const isLeft = gestureStartX.current < playerWidth / 2;
            if (isLeft) {
              runOnJS(setGestureType)('brightness');
              gestureStartValue.current = state.brightness;
            } else {
              runOnJS(setGestureType)('volume');
              gestureStartValue.current = state.volume;
            }
          } else if (absDx > GESTURE.HORIZONTAL_THRESHOLD && absDx > absDy * 2) {
            runOnJS(setGestureType)('seek');
          }
        }

        // 更新值
        if (gestureType === 'volume') {
          const delta = -dy / GESTURE.VOLUME_SENSITIVITY;
          const newVolume = Math.max(0, Math.min(1, gestureStartValue.current + delta));
          runOnJS(playerControls.handleVolumeChange)(newVolume);
          runOnJS(setGestureValue)(newVolume);
        } else if (gestureType === 'brightness') {
          const delta = -dy / GESTURE.VOLUME_SENSITIVITY;
          const newBrightness = Math.max(
            DEFAULTS.MIN_BRIGHTNESS,
            Math.min(DEFAULTS.MAX_BRIGHTNESS, gestureStartValue.current + delta)
          );
          runOnJS(playerControls.handleBrightnessChange)(newBrightness);
          runOnJS(setGestureValue)(newBrightness);
        } else if (gestureType === 'seek') {
          const delta = dx / GESTURE.SEEK_SENSITIVITY;
          runOnJS(setSeekDelta)(delta);
          runOnJS(setGestureValue)(gestureStartTime.current + delta);
        }
      })
      .onEnd((e) => {
        if (gestureType === 'seek') {
          const dx = e.x - gestureStartX.current;
          const delta = dx / GESTURE.SEEK_SENSITIVITY;
          const newTime = Math.max(0, Math.min(state.duration, gestureStartTime.current + delta));
          runOnJS(controls.seek)(newTime);
        }
        runOnJS(setGestureType)(null);
      });

    const composedGesture = Gesture.Exclusive(doubleTapGesture, tapGesture, panGesture);

    // 构建视频源
    const videoSource = useMemo(() => {
      if (!source.uri) return undefined;
      return {
        uri: source.uri,
        headers: source.headers || {},
      };
    }, [source.uri, source.headers]);

    // 计算进度
    const progress = calculateProgress(state.currentTime, state.duration);

    // App-only brightness (do not change system brightness). Implemented as a dimming overlay.
    const brightnessOverlayOpacity = useMemo(() => {
      const b = typeof state.brightness === 'number' ? state.brightness : 1;
      if (!Number.isFinite(b)) return 0;
      return Math.max(0, Math.min(1, 1 - b));
    }, [state.brightness]);

    // 原生视频不可用时的回退
    if (!hasNativeVideo) {
      return (
        <View style={styles.fallback}>
          <Text style={styles.fallbackText}>
            当前环境未安装原生视频组件，请先运行 prebuild
          </Text>
        </View>
      );
    }

    return (
      <GestureHandlerRootView style={styles.container}>
        <View style={styles.container} onLayout={handleLayout}>
          {/* 测试帧率的小球 */}
          {containerSize && (
            <BouncingBall
              containerWidth={containerSize.width}
              containerHeight={containerSize.height}
            />
          )}

          {/* 视频层 */}
          <View style={styles.videoWrapper}>
            {videoSource ? (
              <Video
                ref={videoRef}
                source={videoSource}
                style={styles.video}
                resizeMode={ResizeMode.CONTAIN}
                paused={!state.isPlaying}
                volume={state.volume}
                onLoad={handlers.handleLoad}
                onBuffer={handlers.handleBuffer}
                onEnd={handlers.handleEnd}
                onError={handlers.handleError}
                playInBackground={false}
                playWhenInactive={false}
                disableFocus={true}
              />
            ) : (
              <View style={styles.noSource}>
                <Text style={styles.noSourceText}>等待视频加载...</Text>
              </View>
            )}
            {brightnessOverlayOpacity > 0 ? (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: '#000', opacity: brightnessOverlayOpacity },
                ]}
              />
            ) : null}
          </View>

          {/* 手势指示器 */}
          <GestureIndicator
            type={gestureType}
            value={gestureValue}
            seekDelta={seekDelta}
            visible={gestureType !== null}
          />

          {/* 手势层 */}
          <GestureDetector gesture={composedGesture}>
            <View style={styles.gestureLayer} />
          </GestureDetector>

          {/* 控制层 */}
          <PlayerControls
            state={state}
            qualityOptions={qualityOptions}
            currentQuality={currentQuality}
            containerWidth={containerSize?.width || 0}
            onPlayPause={playerControls.handlePlayPause}
            onSeek={playerControls.handleSeek}
            onSeekStart={playerControls.handleSeekStart}
            onSeekEnd={playerControls.handleSeekEnd}
            onQualityChange={playerControls.handleQualityChange}
            onToggleDanmaku={playerControls.handleToggleDanmaku}
            onToggleFullscreen={playerControls.handleToggleFullscreen}
            onOpenSettings={playerControls.handleOpenSettings}
            onCollapseToPip={onCollapseToPip}
            onResetHideTimer={playerControls.scheduleHideControls}
          />

          {/* 迷你进度条 */}
          <MiniProgress
            progress={progress}
            visible={!state.showControls}
          />
        </View>
      </GestureHandlerRootView>
    );
  }
);

NativePlayer.displayName = 'NativePlayer';

// ============ 样式 ============
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  videoWrapper: ({
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // 将视频层渲染到独立的硬件纹理，避免影响 UI 帧率
    renderToHardwareTextureAndroid: true,
  } as any),
  video: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gestureLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  fallbackText: {
    color: '#fff',
    fontSize: 14,
    opacity: 0.7,
  },
  noSource: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  noSourceText: {
    color: '#fff',
    fontSize: 14,
    opacity: 0.5,
  },
});

export default NativePlayer;
