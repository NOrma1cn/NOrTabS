/**
 * 播放器控制逻辑 Hook
 * 管理控件显示/隐藏、播放控制、画质切换等
 *
 * UI 会自动隐藏（与 WebView 播放器一致）
 */

import { useCallback, useState, useRef, useEffect } from 'react';
import type { VideoRef } from 'react-native-video';
import type { PlayerState } from '../types';
import { DEFAULTS, TIMING } from '../constants';

interface UsePlayerControlsOptions {
  videoRef: React.RefObject<VideoRef | null>;
  state: PlayerState;
  updateState: (partial: Partial<PlayerState>) => void;
  onQualityChange?: (qn: number) => void;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  onOpenSettings?: () => void;
}

export function usePlayerControls(options: UsePlayerControlsOptions) {
  const {
    videoRef,
    state,
    updateState,
    onQualityChange,
    onFullscreenChange,
    onOpenSettings,
  } = options;

  // 设置面板状态（内部管理）
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  // 自动隐藏定时器
  const hideControlsTimer = useRef<NodeJS.Timeout | null>(null);

  // 清理定时器
  const clearHideTimer = useCallback(() => {
    if (hideControlsTimer.current) {
      clearTimeout(hideControlsTimer.current);
      hideControlsTimer.current = null;
    }
  }, []);

  // 封装 updateState 增强逻辑
  const safeUpdateState = useCallback((partial: Partial<PlayerState>) => {
    if (partial.showControls === false) {
      clearHideTimer();
    }
    updateState(partial);
  }, [updateState, clearHideTimer]);

  // 自动隐藏控件
  const scheduleHideControls = useCallback(() => {
    clearHideTimer();

    // 如果处于 Seeking 状态或设置面板开启，禁止隐藏
    if (state.isSeeking || state.isSettingsActive) return;

    if (state.isPlaying) {
      hideControlsTimer.current = setTimeout(() => {
        updateState({ showControls: false });
      }, TIMING.CONTROLS_HIDE_DELAY);
    }
  }, [state.isPlaying, state.isSeeking, state.isSettingsActive, updateState, clearHideTimer]);

  // 设置面板显隐切换
  const handleSettingsToggle = useCallback((active: boolean) => {
    updateState({ isSettingsActive: active });
    if (active) {
      clearHideTimer();
    } else {
      scheduleHideControls();
    }
  }, [updateState, clearHideTimer, scheduleHideControls]);

  // 组件卸载时清理
  useEffect(() => {
    return () => {
      clearHideTimer();
    };
  }, [clearHideTimer]);

  // 播放/暂停切换
  const handlePlayPause = useCallback(() => {
    if (state.isPlaying) {
      videoRef.current?.pause();
      updateState({ isPlaying: false, showControls: true });
      clearHideTimer();
    } else {
      videoRef.current?.resume();
      updateState({ isPlaying: true });
      scheduleHideControls();
    }
  }, [state.isPlaying, videoRef, updateState, scheduleHideControls, clearHideTimer]);

  // 跳转到指定时间
  const handleSeek = useCallback((time: number) => {
    const clampedTime = Math.max(0, Math.min(state.duration, time));
    videoRef.current?.seek(clampedTime);
    updateState({ currentTime: clampedTime });
  }, [videoRef, state.duration, updateState]);

  // 开始拖动进度条
  const handleSeekStart = useCallback(() => {
    updateState({ isSeeking: true });
    clearHideTimer();
  }, [updateState, clearHideTimer]);

  // 结束拖动进度条
  const handleSeekEnd = useCallback(() => {
    updateState({ isSeeking: false });
    scheduleHideControls();
  }, [updateState, scheduleHideControls]);

  // 切换控件显示（点击空白处）
  const toggleControls = useCallback(() => {
    const newShowControls = !state.showControls;
    updateState({ showControls: newShowControls });

    if (newShowControls && state.isPlaying) {
      scheduleHideControls();
    } else {
      clearHideTimer();
    }
  }, [state.showControls, state.isPlaying, updateState, scheduleHideControls, clearHideTimer]);

  // 画质切换
  const handleQualityChange = useCallback((qn: number) => {
    onQualityChange?.(qn);
  }, [onQualityChange]);

  // 全屏切换 - 只调用外部回调，不在内部触发 setState
  // 外部（VideoDetail）负责管理全屏状态，避免重复 setState
  const handleToggleFullscreen = useCallback(() => {
    onFullscreenChange?.(!state.isFullscreen);
  }, [state.isFullscreen, onFullscreenChange]);

  // 弹幕切换
  const handleToggleDanmaku = useCallback(() => {
    updateState({ showDanmaku: !state.showDanmaku });
  }, [state.showDanmaku, updateState]);

  // 字幕切换
  const handleToggleSubtitle = useCallback(() => {
    updateState({ showSubtitle: !state.showSubtitle });
  }, [state.showSubtitle, updateState]);

  // 打开设置面板
  const handleOpenSettings = useCallback(() => {
    if (onOpenSettings) {
      onOpenSettings();
    } else {
      setShowSettingsPanel(true);
    }
  }, [onOpenSettings]);

  // 关闭设置面板
  const handleCloseSettings = useCallback(() => {
    setShowSettingsPanel(false);
  }, []);

  // 音量调节
  const handleVolumeChange = useCallback((volume: number) => {
    const clampedVolume = Math.max(0, Math.min(1, volume));
    updateState({ volume: clampedVolume });
  }, [updateState]);

  // 亮度调节（仅应用内效果：通过叠加遮罩实现；不修改系统亮度、不需要权限）
  const handleBrightnessChange = useCallback((brightness: number) => {
    const clampedBrightness = Math.max(DEFAULTS.MIN_BRIGHTNESS, Math.min(DEFAULTS.MAX_BRIGHTNESS, brightness));
    updateState({ brightness: clampedBrightness });
  }, [updateState]);

  // 倍速切换
  const handleSpeedChange = useCallback((speed: number) => {
    updateState({ playbackSpeed: speed });
    // 注意：Media3Player 外部会监听 state 变化或通过 prop 处理实际倍速
  }, [updateState]);

  return {
    showSettingsPanel,
    scheduleHideControls,
    handlePlayPause,
    handleSeek,
    handleSeekStart,
    handleSeekEnd,
    toggleControls,
    handleQualityChange,
    handleToggleFullscreen,
    handleToggleDanmaku,
    handleToggleSubtitle,
    handleOpenSettings,
    handleCloseSettings,
    handleVolumeChange,
    handleBrightnessChange,
    handleSettingsToggle,
    handleSpeedChange,
  };
}
