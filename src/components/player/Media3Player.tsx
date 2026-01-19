/**
 * Media3Player - 基于我们自己的 Expo Media3 模块的播放器
 * 复用 NativePlayer 的 UI 和控制逻辑，只替换视频渲染层
 */

import React, {
  useCallback,
  useImperativeHandle,
  useMemo,
  useState,
  useRef,
  useEffect,
} from 'react';
import { View, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView, Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS } from 'react-native-reanimated';

// 导入我们的 Media3 原生模块
import { Media3Player as NativeMedia3View } from '../../../modules/expo-media3-player';
import type { OnLoadData, OnProgressData, OnBufferData, OnErrorData } from '../../../modules/expo-media3-player';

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
  FullscreenControls,
} from './components';

// Utils & Constants
import { calculateProgress } from './utils';
import { DEFAULTS, GESTURE, TIMING } from './constants';

/**
 * Media3Player 主组件
 * 使用 Media3 原生模块渲染视频，复用现有的控制 UI
 */
export const Media3Player = React.forwardRef<NativePlayerRef, NativePlayerProps>(
  (props, ref) => {
    // 追踪组件挂载/卸载
    useEffect(() => {
      console.log('[Media3Player] MOUNTED');
      return () => {
        console.log('[Media3Player] UNMOUNTED');
      };
    }, []);

    const {
      source,
      audioSource,
      title,
      danmakus = [],
      showDanmaku: showDanmakuProp = true,
      subtitleData,
      hasSubtitle: hasSubtitleProp = false,
      showSubtitle = false,
      subtitleScale = 1,
      subtitlePosition = 'bottom',
      subtitleMaxWidth = 90,
      qualityOptions = [],
      currentQuality = DEFAULTS.QUALITY,
      initialPosition = 0,
      autoPlay = true,
      uiInverseStyle,
      showPlayerUI = true,
      isAnimating = false,
      glowEnabled = false,
      containerWidth: containerWidthProp,
      isFullscreen = false,
      onReady,
      onProgress,
      onEnd,
      onQualityChange,
              onFullscreenChange,
              onToggleSubtitle,
              onToggleSidebar,
              onError,
              onGlowColors,
      onNextEpisode,
      onSpeedChange,
      onCollapseToPip,
    } = props;

    // 容器尺寸 - 优先使用 props 传入的宽度，否则使用屏幕宽度
    const { width: screenWidth } = useWindowDimensions();
    // 播放器宽度（用于手势和控制层）
    const playerWidth = containerWidthProp || screenWidth;

    // Media3 播放器 ref
    const media3Ref = useRef<any>(null);

    // 播放器核心状态
    const {
      videoRef, // 这个不用了，我们用 media3Ref
      state,
      updateState,
      handlers,
      controls,
    } = usePlayerCore({
      initialPosition,
      autoPlay,
      disableProgressPolling: true, // Media3 使用原生 onProgress 回调，禁用 JS 轮询
      onReady,
      onProgress,
      onEnd,
      onError,
    });

    // 播放器控制逻辑
    const playerControls = usePlayerControls({
      videoRef: media3Ref, // 使用 media3Ref
      state,
      updateState,
      onQualityChange,
      onFullscreenChange,
    });

    // 同步外部 showSubtitle prop 到内部状态（用于 UI 按钮显示）
    useEffect(() => {
      if (state.showSubtitle !== showSubtitle) {
        updateState({ showSubtitle });
      }
    }, [showSubtitle]);

    // 调试：追踪 isAnimating 变化
    useEffect(() => {
      console.log('[Media3Player] isAnimating changed:', isAnimating);
    }, [isAnimating]);

    // 调试：追踪字幕数据变化
    useEffect(() => {
      console.log('[Media3Player] subtitleData changed:', subtitleData?.length || 0, 'lines, showSubtitle:', showSubtitle);
      if (subtitleData && subtitleData.length > 0) {
        console.log('[Media3Player] First subtitle:', JSON.stringify(subtitleData[0]));
      }
      if (!subtitleData || subtitleData.length === 0) {
        console.log('[Media3Player] WARNING: subtitleData is empty or null');
      }
    }, [subtitleData, showSubtitle]);

    // 手势状态
    const [gestureType, setGestureType] = useState<GestureType>(null);
    const [gestureValue, setGestureValue] = useState(0);
    const [seekDelta, setSeekDelta] = useState(0);
    const gestureStartX = useRef(0);
    const gestureStartY = useRef(0);
    const gestureStartValue = useRef(0);
    const gestureStartTime = useRef(0);

    // Media3 事件处理
    const handleMedia3Load = useCallback((data: any) => {
      console.log('[Media3Player] onLoad:', data);
      const loadData = data?.nativeEvent || data;
      const durationSec = (loadData?.duration || 0) / 1000;
      updateState({
        duration: durationSec,
        buffering: false,
      });
      onReady?.();
    }, [updateState, onReady]);

    const handleMedia3Progress = useCallback((data: any) => {
      // 动画期间不更新状态，避免重渲染导致抖动
      if (isAnimating) return;
      // seeking 期间不更新进度，避免进度条闪烁
      if (state.isSeeking) return;

      const progressData = data?.nativeEvent || data;
      const timeSec = (progressData?.currentTime || 0) / 1000;
      const durationSec = (progressData?.duration || 0) / 1000;

      // 只在时间变化超过 0.5 秒时才更新状态
      const lastTime = state.currentTime;
      if (Math.abs(timeSec - lastTime) >= 0.5 || durationSec !== state.duration) {
        updateState({
          currentTime: timeSec,
          duration: durationSec > 0 ? durationSec : state.duration,
        });
      }

      // 回调始终触发，让外部可以获取精确进度
      onProgress?.(timeSec, durationSec);
    }, [updateState, onProgress, state.duration, state.currentTime, isAnimating, state.isSeeking]);

    const handleMedia3Buffer = useCallback((data: any) => {
      // 动画期间不更新状态
      if (isAnimating) return;

      const bufferData = data?.nativeEvent || data;
      updateState({ buffering: bufferData?.isBuffering ?? false });
    }, [updateState, isAnimating]);

    const handleMedia3End = useCallback((data: any) => {
      console.log('[Media3Player] onEnd:', data);
      updateState({ isPlaying: false });
      onEnd?.();
    }, [updateState, onEnd]);

    const handleMedia3Error = useCallback((data: any) => {
      const errorData = data?.nativeEvent || data;
      console.error('[Media3Player] Error:', errorData?.error || errorData);
      onError?.(errorData?.error || errorData);
    }, [onError]);

    // 自定义 seek 方法（Media3 使用毫秒）
    const media3Seek = useCallback(async (timeSec: number) => {
      if (media3Ref.current) {
        await media3Ref.current.seekTo(timeSec * 1000);
        updateState({ currentTime: timeSec });
        // 原生弹幕层会自动通过进度更新同步 seek
      }
    }, [updateState]);

    // 暴露 ref 方法
    useImperativeHandle(ref, () => ({
      play: () => updateState({ isPlaying: true }),
      pause: () => updateState({ isPlaying: false }),
      seek: media3Seek,
      getCurrentTime: () => state.currentTime,
      getDuration: () => state.duration,
      isPlaying: () => state.isPlaying,
      setVolume: (volume: number) => updateState({ volume }),
    }), [state, updateState, media3Seek]);

    // 双击快进/快退
    const handleDoubleTap = useCallback((isLeft: boolean) => {
      const delta = isLeft ? -GESTURE.DOUBLE_TAP_SEEK : GESTURE.DOUBLE_TAP_SEEK;
      const newTime = Math.max(0, Math.min(state.duration, state.currentTime + delta));
      media3Seek(newTime);

      // 显示指示器
      setGestureType('seek');
      setSeekDelta(delta);
      setTimeout(() => setGestureType(null), TIMING.GESTURE_INDICATOR_DURATION);
    }, [state.duration, state.currentTime, media3Seek]);

    // 快进/快退（用于全屏控制）
    const handleSkipForward = useCallback(() => {
      const newTime = Math.min(state.duration, state.currentTime + GESTURE.DOUBLE_TAP_SEEK);
      media3Seek(newTime);
      setGestureType('seek');
      setSeekDelta(GESTURE.DOUBLE_TAP_SEEK);
      setTimeout(() => setGestureType(null), TIMING.GESTURE_INDICATOR_DURATION);
    }, [state.duration, state.currentTime, media3Seek]);

    const handleSkipBackward = useCallback(() => {
      const newTime = Math.max(0, state.currentTime - GESTURE.DOUBLE_TAP_SEEK);
      media3Seek(newTime);
      setGestureType('seek');
      setSeekDelta(-GESTURE.DOUBLE_TAP_SEEK);
      setTimeout(() => setGestureType(null), TIMING.GESTURE_INDICATOR_DURATION);
    }, [state.currentTime, media3Seek]);

    // 手势处理
    // playerWidth 已在上面通过 useWindowDimensions 获取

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
          runOnJS(media3Seek)(newTime);
        }
        runOnJS(setGestureType)(null);
      });

    const composedGesture = Gesture.Exclusive(doubleTapGesture, tapGesture, panGesture);

    // 计算进度
    const progress = calculateProgress(state.currentTime, state.duration);

    // 自定义 seek 处理（覆盖 playerControls 的 handleSeek）
    const handleSeek = useCallback((time: number) => {
      media3Seek(time);
    }, [media3Seek]);

    // 自定义播放/暂停（Media3 通过 paused prop 控制，不是方法调用）
    const handlePlayPause = useCallback(() => {
      const newIsPlaying = !state.isPlaying;
      updateState({
        isPlaying: newIsPlaying,
        showControls: true,
      });
      if (newIsPlaying) {
        playerControls.scheduleHideControls();
      }
    }, [state.isPlaying, updateState, playerControls]);

    // 自定义字幕切换（同时更新内部状态并通知外部）
    const handleToggleSubtitle = useCallback(() => {
      const newShowSubtitle = !state.showSubtitle;
      updateState({ showSubtitle: newShowSubtitle });
      // 通知外部，让 useSubtitle hook 去获取字幕内容
      onToggleSubtitle?.(newShowSubtitle);
    }, [state.showSubtitle, updateState, onToggleSubtitle]);

    return (
      <GestureHandlerRootView style={styles.container}>
        <View style={styles.container}>
          {/* 视频层 - 使用 Media3 原生模块，随容器缩放拉伸 */}
          {/* 移除条件渲染，让 SurfaceView 始终存在，避免切换视频时被销毁 */}
          <View style={styles.videoWrapper}>
            <NativeMedia3View
              ref={media3Ref}
              source={{
                uri: source.uri || '',
                type: source.type,
                headers: source.headers,
              }}
              audioSource={audioSource ? {
                uri: audioSource.uri,
                headers: audioSource.headers,
                backupUrls: audioSource.backupUrls,
              } : undefined}
              paused={!state.isPlaying}
              volume={state.volume}
              resizeMode="contain"
              // 弹幕相关 props
              danmakus={danmakus}
              showDanmaku={showDanmakuProp && state.showDanmaku}
              danmakuOpacity={1}
              danmakuScale={1}
              danmakuArea={1}
              danmakuSpeed={1}
              danmakuAnimating={isAnimating}
              // 字幕相关 props（原生层渲染）
              subtitles={subtitleData || []}
              showSubtitle={showSubtitle}
              subtitleScale={subtitleScale}
              subtitlePosition={subtitlePosition}
              subtitleMaxWidth={subtitleMaxWidth}
              subtitleAnimating={isAnimating}
              // 辉光相关 props
              glowEnabled={glowEnabled}
              onGlowColors={onGlowColors}
              onLoad={handleMedia3Load}
              onProgress={handleMedia3Progress}
              onBuffer={handleMedia3Buffer}
              onEnd={handleMedia3End}
              onError={handleMedia3Error}
              style={styles.video}
            />
            {/* 无视频源时显示加载提示（覆盖在播放器上方） */}
            {!source.uri && (
              <View style={styles.noSourceOverlay}>
                <Text style={styles.noSourceText}>等待视频加载...</Text>
              </View>
            )}
          </View>

          {/* UI 层 - 动画期间隐藏，动画结束后重建 */}
          {/* 字幕已移至原生层渲染 */}
          {showPlayerUI && (
          <Animated.View style={[styles.uiLayer, uiInverseStyle]}>
            {/* 弹幕层已移至原生层，这里不再需要 Skia 弹幕层 */}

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

            {/* 控制层 - 根据全屏状态切换 */}
            {isFullscreen ? (
              <FullscreenControls
                state={state}
                qualityOptions={qualityOptions}
                currentQuality={currentQuality}
                containerWidth={playerWidth}
                title={title}
                hasSubtitle={hasSubtitleProp}
                onPlayPause={handlePlayPause}
                onSeek={handleSeek}
                onSeekStart={playerControls.handleSeekStart}
                onSeekEnd={playerControls.handleSeekEnd}
                onQualityChange={playerControls.handleQualityChange}
                onToggleDanmaku={playerControls.handleToggleDanmaku}
                onToggleSubtitle={handleToggleSubtitle}
                onToggleFullscreen={playerControls.handleToggleFullscreen}
                onToggleSidebar={onToggleSidebar}
                onSkipForward={handleSkipForward}
                onSkipBackward={handleSkipBackward}
                onNextEpisode={onNextEpisode}
                onSpeedChange={onSpeedChange}
                onResetHideTimer={playerControls.scheduleHideControls}
                onCollapseToPip={onCollapseToPip}
              />
            ) : (
              <>
                <PlayerControls
                  state={state}
                  qualityOptions={qualityOptions}
                  currentQuality={currentQuality}
                  containerWidth={playerWidth}
                  hasSubtitle={hasSubtitleProp}
                  onPlayPause={handlePlayPause}
                  onSeek={handleSeek}
                  onSeekStart={playerControls.handleSeekStart}
                  onSeekEnd={playerControls.handleSeekEnd}
                  onQualityChange={playerControls.handleQualityChange}
                  onToggleDanmaku={playerControls.handleToggleDanmaku}
                  onToggleSubtitle={handleToggleSubtitle}
                  onToggleFullscreen={playerControls.handleToggleFullscreen}
                  onOpenSettings={playerControls.handleOpenSettings}
                  onResetHideTimer={playerControls.scheduleHideControls}
                />

                {/* 迷你进度条 - 仅小窗模式 */}
                <MiniProgress
                  progress={progress}
                  visible={!state.showControls}
                />
              </>
            )}
          </Animated.View>
          )}
        </View>
      </GestureHandlerRootView>
    );
  }
);

Media3Player.displayName = 'Media3Player';

// ============ 样式 ============
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  videoWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  video: {
    flex: 1,
  },
  gestureLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  noSourceOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
  },
  noSourceText: {
    color: '#fff',
    fontSize: 14,
    opacity: 0.5,
  },
  uiLayer: {
    ...StyleSheet.absoluteFillObject,
  },
});

export default Media3Player;
