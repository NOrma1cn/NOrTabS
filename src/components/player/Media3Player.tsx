/**
 * Media3Player - 支持倍速切换
 */

import React, {
  useCallback,
  useImperativeHandle,
  useState,
  useRef,
  useEffect,
} from 'react';
import { View, StyleSheet, Text, useWindowDimensions, Image } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Media3Player as NativeMedia3View } from '../../../modules/expo-media3-player';
import type { NativePlayerProps, NativePlayerRef, GestureType } from './types';
import { usePlayerCore, usePlayerControls } from './hooks';
import { PlayerControls, GestureIndicator, MiniProgress, FullscreenControls } from './components';
import { calculateProgress } from './utils';
import { DEFAULTS, GESTURE, TIMING } from './constants';

const PROGRESS_THROTTLE_MS = 250;
const VOLUME_DISPATCH_THROTTLE_MS = 50;

export const Media3Player = React.forwardRef<NativePlayerRef, NativePlayerProps>(
  (props, ref) => {
    const {
      source, poster, audioSource, title, danmakus = [], showDanmaku: showDanmakuProp = true,
      danmakuOpacity = 1, danmakuScale = 1, danmakuArea = 1, danmakuSpeed = 1, danmakuDensity = 3,
      danmakuBlockScroll = false, danmakuBlockTop = false, danmakuBlockBottom = false, danmakuBlockColor = false,
      subtitleData, hasSubtitle: hasSubtitleProp = false, showSubtitle = false, subtitleScale = 1,
      subtitlePosition = 'bottom', subtitleMaxWidth = 90, subtitleFontWeight = 500, qualityOptions = [],
      currentQuality = DEFAULTS.QUALITY, initialPosition = 0, autoPlay = true, uiInverseStyle,
      showPlayerUI = true, isAnimating = false, glowEnabled = false, containerWidth: containerWidthProp,
      surfaceType = 'default', isFullscreen = false, onReady, onProgress, onEnd, onQualityChange,
      onFullscreenChange, onToggleSubtitle, onToggleSidebar, onError, onGlowColors, onNextEpisode,
      onSpeedChange, onCollapseToPip, viewPoints,
      artist,
    } = props;

    const { width: screenWidth } = useWindowDimensions();
    const playerWidth = containerWidthProp || screenWidth;
    const media3Ref = useRef<any>(null);

    const { state, updateState } = usePlayerCore({
      initialPosition, autoPlay, disableProgressPolling: true,
      onReady, onProgress, onEnd, onError,
    });

    const playerControls = usePlayerControls({
      videoRef: media3Ref, state, updateState, onQualityChange, onFullscreenChange,
    });

    // 监听倍速变化并回调
    useEffect(() => {
      onSpeedChange?.(state.playbackSpeed);
    }, [state.playbackSpeed, onSpeedChange]);

    const handlePlayPause = useCallback(() => {
      const newIsPlaying = !state.isPlaying;
      updateState({ isPlaying: newIsPlaying, showControls: true });
      if (newIsPlaying) playerControls.scheduleHideControls();
    }, [state.isPlaying, updateState, playerControls]);

    const handleMedia3Seek = useCallback(async (timeSec: number) => {
      if (media3Ref.current) {
        await media3Ref.current.seekTo(timeSec * 1000);
        updateState({ currentTime: timeSec });
      }
    }, [updateState]);

    const handleToggleSubtitle = useCallback(() => {
      const newShowSubtitle = !state.showSubtitle;
      updateState({ showSubtitle: newShowSubtitle });
      onToggleSubtitle?.(newShowSubtitle);
    }, [state.showSubtitle, updateState, onToggleSubtitle]);

    const jsFuncs = useRef({
      toggleControls: playerControls.toggleControls,
      handleVolumeChange: playerControls.handleVolumeChange,
      handleBrightnessChange: playerControls.handleBrightnessChange,
      handleSeekStart: playerControls.handleSeekStart,
      handleSeekEnd: playerControls.handleSeekEnd,
      handlePlayPause: handlePlayPause,
      media3Seek: handleMedia3Seek,
      updateState: updateState,
    });

    useEffect(() => {
      jsFuncs.current = {
        toggleControls: playerControls.toggleControls,
        handleVolumeChange: playerControls.handleVolumeChange,
        handleBrightnessChange: playerControls.handleBrightnessChange,
        handleSeekStart: playerControls.handleSeekStart,
        handleSeekEnd: playerControls.handleSeekEnd,
        handlePlayPause: handlePlayPause,
        media3Seek: handleMedia3Seek,
        updateState: updateState,
      };
    });

    const proxyToggleControls = useCallback(() => jsFuncs.current.toggleControls(), []);
    const proxyHandleVolumeChange = useCallback((v: number) => jsFuncs.current.handleVolumeChange(v), []);
    const proxyHandleBrightnessChange = useCallback((v: number) => jsFuncs.current.handleBrightnessChange(v), []);
    const proxyHandleSeekStart = useCallback(() => jsFuncs.current.handleSeekStart(), []);
    const proxyHandleSeekEnd = useCallback(() => jsFuncs.current.handleSeekEnd(), []);
    const proxyHandlePlayPause = useCallback(() => jsFuncs.current.handlePlayPause(), []);
    const proxyMedia3Seek = useCallback((v: number) => jsFuncs.current.media3Seek(v), []);
    const proxyUpdateState = useCallback((p: any) => jsFuncs.current.updateState(p), []);

    const gestureTypeSV = useSharedValue<GestureType>(null);
    const [gestureType, setGestureType] = useState<GestureType>(null);
    const gestureValueSV = useSharedValue(0);
    const seekDeltaSV = useSharedValue(0);
    const gestureStartX = useRef(0);
    const gestureStartTime = useRef(0);
    const lastTranslationY = useSharedValue(0);

    // SharedValues: keep gesture worklets off the JS thread and avoid reading React state inside worklets.
    const volumeSV = useSharedValue(state.volume);
    const brightnessSV = useSharedValue(state.brightness);
    const currentTimeSV = useSharedValue(state.currentTime);
    const durationSV = useSharedValue(state.duration);
    const lastVolumeDispatchMsSV = useSharedValue(0);

    useEffect(() => { volumeSV.value = state.volume; }, [state.volume]);
    useEffect(() => { brightnessSV.value = state.brightness; }, [state.brightness]);
    useEffect(() => { currentTimeSV.value = state.currentTime; }, [state.currentTime]);
    useEffect(() => { durationSV.value = state.duration; }, [state.duration]);

    const brightnessOverlayStyle = useAnimatedStyle(() => {
      const b = Math.max(DEFAULTS.MIN_BRIGHTNESS, Math.min(DEFAULTS.MAX_BRIGHTNESS, brightnessSV.value));
      return { opacity: 1 - b };
    });

    const tapGesture = Gesture.Tap().onEnd(() => { runOnJS(proxyToggleControls)(); });
    const doubleTapGesture = Gesture.Tap().numberOfTaps(2).onEnd(() => { runOnJS(proxyHandlePlayPause)(); });
    const panGesture = Gesture.Pan()
      .onStart((e) => {
        gestureStartX.current = e.x;
        gestureStartTime.current = currentTimeSV.value;
        lastTranslationY.value = 0;
        if (e.x < playerWidth * 0.4) gestureValueSV.value = brightnessSV.value;
        else if (e.x > playerWidth * 0.6) gestureValueSV.value = volumeSV.value;
        else gestureValueSV.value = currentTimeSV.value;
        runOnJS(proxyHandleSeekStart)();
      })
      .onUpdate((e) => {
        if (gestureTypeSV.value === null) {
          const absDx = Math.abs(e.translationX);
          const absDy = Math.abs(e.translationY);
          if (absDx > GESTURE.HORIZONTAL_THRESHOLD && absDx > absDy) {
            gestureTypeSV.value = 'seek';
            runOnJS(setGestureType)('seek');
            runOnJS(proxyUpdateState)({ showControls: false });
          } else if (absDy > GESTURE.VERTICAL_THRESHOLD) {
            if (gestureStartX.current < playerWidth * 0.4) {
              gestureTypeSV.value = 'brightness';
              runOnJS(setGestureType)('brightness');
              runOnJS(proxyUpdateState)({ showControls: false });
            } else if (gestureStartX.current > playerWidth * 0.6) {
              gestureTypeSV.value = 'volume';
              runOnJS(setGestureType)('volume');
              runOnJS(proxyUpdateState)({ showControls: false });
            }
          }
        }
        const currentType = gestureTypeSV.value;
        if (currentType === 'volume' || currentType === 'brightness') {
          const deltaY = e.translationY - lastTranslationY.value;
          const increment = -deltaY / GESTURE.VOLUME_SENSITIVITY;
          const minVal = currentType === 'volume' ? 0 : DEFAULTS.MIN_BRIGHTNESS;
          const maxVal = currentType === 'volume' ? 1 : DEFAULTS.MAX_BRIGHTNESS;
          const newVal = Math.max(minVal, Math.min(maxVal, gestureValueSV.value + increment));
          gestureValueSV.value = newVal;
          lastTranslationY.value = e.translationY;
          if (currentType === 'volume') {
            volumeSV.value = newVal;
            const now = Date.now();
            if (now - lastVolumeDispatchMsSV.value >= VOLUME_DISPATCH_THROTTLE_MS) {
              lastVolumeDispatchMsSV.value = now;
              runOnJS(proxyHandleVolumeChange)(newVal);
            }
          } else {
            // brightness is app-only; update overlay via SharedValue and commit to React state onEnd
            brightnessSV.value = newVal;
          }
        } else if (currentType === 'seek') {
          const totalOffset = e.translationX / GESTURE.SEEK_SENSITIVITY;
          const newVal = Math.max(0, Math.min(durationSV.value, gestureStartTime.current + totalOffset));
          gestureValueSV.value = newVal;
          seekDeltaSV.value = newVal - gestureStartTime.current;
        }
      })
      .onEnd(() => {
        if (gestureTypeSV.value === 'seek') {
          runOnJS(proxyMedia3Seek)(gestureValueSV.value);
        } else if (gestureTypeSV.value === 'volume') {
          runOnJS(proxyHandleVolumeChange)(gestureValueSV.value);
        } else if (gestureTypeSV.value === 'brightness') {
          runOnJS(proxyHandleBrightnessChange)(gestureValueSV.value);
        }
        runOnJS(proxyHandleSeekEnd)();
        runOnJS(setGestureType)(null);
        gestureTypeSV.value = null;
      });

    const composedGesture = Gesture.Exclusive(doubleTapGesture, tapGesture, panGesture);

    useEffect(() => { if (state.showSubtitle !== showSubtitle) updateState({ showSubtitle }); }, [showSubtitle, state.showSubtitle, updateState]);
    useEffect(() => { if (state.isFullscreen !== isFullscreen) updateState({ isFullscreen }); }, [isFullscreen, state.isFullscreen, updateState]);

    const readyFiredRef = useRef(false);
    const posterOpacity = useSharedValue(1);
    const fireReadyOnce = useCallback(() => {
      if (readyFiredRef.current) return;
      readyFiredRef.current = true;
      posterOpacity.value = withTiming(0, { duration: 500 });
      onReady?.();
    }, [onReady, posterOpacity]);

    useEffect(() => {
      readyFiredRef.current = false;
      // Don't reset posterOpacity to 1 here. 
      // Since we use key={bvid} in parent, this component unmounts on new video.
      // If we are here, it's a source update (quality switch), so we want to keep the video visible.
      if (autoPlay && source?.uri) updateState({ isPlaying: true });
    }, [source?.uri, autoPlay, updateState]);

    const handleMedia3Load = useCallback((data: any) => {
      const loadData = data?.nativeEvent || data;
      updateState({ duration: (loadData?.duration || 0) / 1000, buffering: false });
    }, [updateState]);

    const lastProgressUpdateMsRef = useRef(0);
    const lastBufferedTimeRef = useRef(0);
    const lastDurationRef = useRef(0);

    const handleMedia3Progress = useCallback((data: any) => {
      if (isAnimating || state.isSeeking) return;
      const progressData = data?.nativeEvent || data;
      const timeSec = (progressData?.currentTime || 0) / 1000;
      const durationSec = (progressData?.duration || 0) / 1000;
      const bufferedSec = (progressData?.playableDuration || 0) / 1000;

      currentTimeSV.value = timeSec;
      if (durationSec > 0) durationSV.value = durationSec;

      if (!readyFiredRef.current && durationSec > 0) fireReadyOnce();
      onProgress?.(timeSec, durationSec);

      const now = Date.now();
      if (now - lastProgressUpdateMsRef.current < PROGRESS_THROTTLE_MS) return;
      lastProgressUpdateMsRef.current = now;

      const partial: any = { currentTime: timeSec };
      if (durationSec > 0 && Math.abs(durationSec - lastDurationRef.current) > 0.01) {
        partial.duration = durationSec;
        lastDurationRef.current = durationSec;
      }
      if (Math.abs(bufferedSec - lastBufferedTimeRef.current) > 0.25) {
        partial.bufferedTime = bufferedSec;
        lastBufferedTimeRef.current = bufferedSec;
      }
      updateState(partial);
    }, [updateState, onProgress, isAnimating, state.isSeeking, fireReadyOnce]);

    const handleMedia3Buffer = useCallback((data: any) => {
      if (isAnimating) return;
      updateState({ buffering: (data?.nativeEvent || data)?.isBuffering ?? false });
    }, [updateState, isAnimating]);

    const handleMedia3End = useCallback(() => { updateState({ isPlaying: false }); onEnd?.(); }, [updateState, onEnd]);
    const handleMedia3Error = useCallback((data: any) => { onError?.((data?.nativeEvent || data)?.error); }, [onError]);

    const handlePlaybackStateChanged = useCallback((data: any) => {
      const playbackState = (data?.nativeEvent || data)?.state;
      if (playbackState === 'buffering') updateState({ buffering: true });
      else if (playbackState === 'ready' || playbackState === 'playing') { updateState({ buffering: false }); fireReadyOnce(); }
      else if (playbackState === 'ended') updateState({ buffering: false, isPlaying: false });
    }, [updateState, fireReadyOnce]);

    useImperativeHandle(ref, () => ({
      play: () => updateState({ isPlaying: true }),
      pause: () => updateState({ isPlaying: false }),
      seek: handleMedia3Seek,
      getCurrentTime: () => state.currentTime,
      getDuration: () => state.duration,
      isPlaying: () => state.isPlaying,
      setVolume: (volume: number) => updateState({ volume }),
      release: () => media3Ref.current?.release?.(),
    }), [state, updateState, handleMedia3Seek]);

    return (
      <View style={styles.container}>
        <View style={styles.container}>
          <View style={styles.videoWrapper}>
            <NativeMedia3View
              ref={media3Ref}
              surfaceType={surfaceType}
              source={source.uri ? { ...source } : undefined}
              audioSource={audioSource?.uri ? { ...audioSource } : undefined}
              mediaTitle={title}
              mediaArtist={artist}
              mediaArtwork={poster}
              preferredQuality={currentQuality}
              paused={!state.isPlaying}
              volume={state.volume}
              rate={state.playbackSpeed} // 应用倍速
              resizeMode="contain"
              danmakus={danmakus}
              showDanmaku={showDanmakuProp && state.showDanmaku}
              danmakuOpacity={danmakuOpacity} danmakuScale={danmakuScale} danmakuArea={danmakuArea}
              danmakuSpeed={danmakuSpeed} danmakuDensity={danmakuDensity} danmakuBlockScroll={danmakuBlockScroll}
              danmakuBlockTop={danmakuBlockTop} danmakuBlockBottom={danmakuBlockBottom} danmakuBlockColor={danmakuBlockColor}
              danmakuAnimating={isAnimating}
              subtitles={subtitleData || []} showSubtitle={showSubtitle} subtitleScale={subtitleScale}
              subtitlePosition={subtitlePosition} subtitleMaxWidth={subtitleMaxWidth} subtitleFontWeight={subtitleFontWeight}
              subtitleAnimating={isAnimating} glowEnabled={glowEnabled} onGlowColors={onGlowColors}
              onLoad={handleMedia3Load} onProgress={handleMedia3Progress} onBuffer={handleMedia3Buffer}
              onPlaybackStateChanged={handlePlaybackStateChanged} onEnd={handleMedia3End} onError={handleMedia3Error}
              style={styles.video}
            />
            <Animated.View pointerEvents="none" style={[styles.brightnessOverlay, brightnessOverlayStyle]} />
            <Animated.View style={[styles.noSourceOverlay, useAnimatedStyle(() => ({ opacity: posterOpacity.value, display: posterOpacity.value <= 0 ? 'none' : 'flex' }))]} pointerEvents="none">
              {poster ? <Image source={{ uri: poster }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
              {!source.uri && <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}><Text style={styles.noSourceText}>等待视频加载...</Text></View>}
            </Animated.View>
          </View>

          {showPlayerUI && (
          <Animated.View style={[styles.uiLayer, uiInverseStyle]}>
            <GestureIndicator type={gestureType} value={gestureValueSV} seekDelta={seekDeltaSV} visible={gestureType !== null} />
            <GestureDetector gesture={composedGesture}><View style={styles.gestureLayer} /></GestureDetector>
            {isFullscreen ? (
              <FullscreenControls
                state={state} qualityOptions={qualityOptions} currentQuality={currentQuality} containerWidth={playerWidth} title={title} hasSubtitle={hasSubtitleProp}
                onPlayPause={handlePlayPause} onSeek={handleMedia3Seek} onSeekStart={playerControls.handleSeekStart} onSeekEnd={playerControls.handleSeekEnd}
                onQualityChange={playerControls.handleQualityChange} onToggleDanmaku={playerControls.handleToggleDanmaku} onToggleSubtitle={handleToggleSubtitle}
                onToggleFullscreen={playerControls.handleToggleFullscreen} onToggleSidebar={onToggleSidebar} onSkipForward={() => handleMedia3Seek(state.currentTime + 10)} onSkipBackward={() => handleMedia3Seek(state.currentTime - 10)}
                onNextEpisode={onNextEpisode} onSpeedChange={playerControls.handleSpeedChange} onToggleSettings={playerControls.handleSettingsToggle}
                onResetHideTimer={playerControls.scheduleHideControls} onCollapseToPip={onCollapseToPip}
                viewPoints={viewPoints}
              />
            ) : (
              <>
                <PlayerControls
                  state={state} qualityOptions={qualityOptions} currentQuality={currentQuality} containerWidth={playerWidth} hasSubtitle={hasSubtitleProp}
                  onPlayPause={handlePlayPause} onSeek={handleMedia3Seek} onSeekStart={playerControls.handleSeekStart} onSeekEnd={playerControls.handleSeekEnd}
                  onQualityChange={playerControls.handleQualityChange} onToggleDanmaku={playerControls.handleToggleDanmaku} onToggleSubtitle={handleToggleSubtitle}
                  onToggleFullscreen={playerControls.handleToggleFullscreen} onSpeedChange={playerControls.handleSpeedChange} onToggleSettings={playerControls.handleSettingsToggle}
                  onOpenSettings={playerControls.handleOpenSettings}
                  onCollapseToPip={onCollapseToPip} onResetHideTimer={playerControls.scheduleHideControls}
                  viewPoints={viewPoints}
                />
                <MiniProgress progress={calculateProgress(state.currentTime, state.duration)} visible={!state.showControls} />
              </>
            )}
          </Animated.View>
          )}
        </View>
      </View>
    );
  }
);

Media3Player.displayName = 'Media3Player';
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  videoWrapper: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  video: { flex: 1 },
  gestureLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 },
  brightnessOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: '#000' },
  noSourceOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.8)' },
  noSourceText: { color: '#fff', fontSize: 14, opacity: 0.5 },
  uiLayer: { ...StyleSheet.absoluteFillObject },
});

export default Media3Player;
