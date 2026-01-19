/**
 * 播放器核心状态 Hook
 * 管理 VideoRef、播放状态、视频事件处理
 *
 * 注意: 使用 JS 定时器轮询进度，而非 onProgress 回调
 * 原因: react-native-video 的 onProgress 会锁定 UI 帧率到视频帧率
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import type { VideoRef, OnLoadData, OnBufferData } from 'react-native-video';
import type { PlayerState } from '../types';
import { DEFAULTS, TIMING } from '../constants';

interface UsePlayerCoreOptions {
  initialPosition?: number;
  autoPlay?: boolean;
  /** 禁用进度轮询（Media3Player 使用原生 onProgress 回调） */
  disableProgressPolling?: boolean;
  onReady?: () => void;
  onProgress?: (time: number, duration: number) => void;
  onEnd?: () => void;
  onError?: (error: any) => void;
}

const initialState: PlayerState = {
  isPlaying: true,
  currentTime: 0,
  duration: 0,
  buffering: true,
  volume: DEFAULTS.VOLUME,
  brightness: DEFAULTS.BRIGHTNESS,
  showControls: false, // 默认不显示 UI
  showDanmaku: true,
  showSubtitle: false, // 默认不显示字幕，需要用户开启
  isFullscreen: false,
  isSeeking: false,
};

export function usePlayerCore(options: UsePlayerCoreOptions) {
  const {
    initialPosition = 0,
    autoPlay = true,
    disableProgressPolling = false,
    onReady,
    onProgress,
    onEnd,
    onError,
  } = options;

  // Video ref
  const videoRef = useRef<VideoRef>(null);

  // 播放状态
  const [state, setState] = useState<PlayerState>({
    ...initialState,
    isPlaying: autoPlay,
  });

  // 用于定时器轮询的 ref
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // 更新部分状态
  const updateState = useCallback((partial: Partial<PlayerState>) => {
    setState(prev => ({ ...prev, ...partial }));
  }, []);

  // 轮询进度的定时器（仅在未禁用时运行）
  useEffect(() => {
    if (disableProgressPolling) return;

    if (state.isPlaying && state.duration > 0) {
      progressTimerRef.current = setInterval(async () => {
        try {
          const currentTime = await videoRef.current?.getCurrentPosition();
          if (currentTime !== undefined && currentTime !== null) {
            updateState({ currentTime });
            onProgress?.(currentTime, stateRef.current.duration);
          }
        } catch (e) {
          // 忽略获取进度失败的错误
        }
      }, TIMING.PROGRESS_UPDATE_INTERVAL);
    }

    return () => {
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
    };
  }, [state.isPlaying, state.duration, updateState, onProgress, disableProgressPolling]);

  // 视频加载完成
  const handleLoad = useCallback((data: OnLoadData) => {
    console.log('[NativePlayer] onLoad - ExoPlayer loaded', {
      duration: data.duration,
      naturalSize: data.naturalSize,
      videoTracks: data.videoTracks?.length,
      audioTracks: data.audioTracks?.length,
    });
    updateState({ duration: data.duration, buffering: false });

    if (initialPosition > 0) {
      videoRef.current?.seek(initialPosition);
    }

    if (autoPlay) {
      videoRef.current?.resume();
    }

    onReady?.();
  }, [initialPosition, autoPlay, onReady, updateState]);

  // 缓冲状态
  const handleBuffer = useCallback((data: OnBufferData) => {
    updateState({ buffering: data.isBuffering });
  }, [updateState]);

  // 播放结束
  const handleEnd = useCallback(() => {
    updateState({ isPlaying: false, showControls: true });
    onEnd?.();
  }, [onEnd, updateState]);

  // 错误处理
  const handleError = useCallback((error: any) => {
    console.error('[NativePlayer] Video Error:', error);
    onError?.(error);
  }, [onError]);

  // 播放控制方法
  const play = useCallback(() => {
    videoRef.current?.resume();
    updateState({ isPlaying: true });
  }, [updateState]);

  const pause = useCallback(() => {
    videoRef.current?.pause();
    updateState({ isPlaying: false });
  }, [updateState]);

  const seek = useCallback((time: number) => {
    videoRef.current?.seek(time);
    updateState({ currentTime: time });
  }, [updateState]);

  const setVolume = useCallback((volume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    updateState({ volume: clampedVolume });
  }, [updateState]);

  return {
    videoRef,
    state,
    updateState,
    handlers: {
      handleLoad,
      handleBuffer,
      handleEnd,
      handleError,
    },
    controls: {
      play,
      pause,
      seek,
      setVolume,
    },
  };
}
