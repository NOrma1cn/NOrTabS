/**
 * 播放器控制栏组件
 * 与 WebView 播放器保持一致的布局：
 * - 中心：弹幕开关 | 播放按钮 | 设置按钮
 * - 底部：时间 + 进度条 + 全屏按钮
 */

import React, { useState, useEffect, memo, useCallback, useRef } from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  useDerivedValue,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ProgressBar } from './ProgressBar';
import { QualityPanel } from './QualityPanel';
import type { PlayerControlsProps } from '../types';
import { controlsStyles as styles } from '../styles';
import { formatTime } from '../utils';
import { TIMING, COLORS } from '../constants';

// 时间显示组件 - 避免整个控制栏重渲染
const TimeDisplay = memo(({ currentTime, duration }: { currentTime: number; duration: number }) => (
  <View style={styles.timeRow}>
    <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
    <Text style={styles.durationText}>{formatTime(duration)}</Text>
  </View>
));

export const PlayerControls: React.FC<PlayerControlsProps> = memo(({
  state,
  qualityOptions,
  currentQuality,
  containerWidth,
  hasSubtitle,
  onPlayPause,
  onSeek,
  onSeekStart,
  onSeekEnd,
  onQualityChange,
  onToggleDanmaku,
  onToggleSubtitle,
  onToggleFullscreen,
  onOpenSettings,
  onResetHideTimer,
}) => {
  const [showQualityPanel, setShowQualityPanel] = useState(false);

  // 控件显示/隐藏动画
  const controlsOpacity = useSharedValue(state.showControls ? 1 : 0);

  useEffect(() => {
    controlsOpacity.value = withTiming(state.showControls ? 1 : 0, {
      duration: TIMING.ANIMATION_DURATION,
    });
  }, [state.showControls, controlsOpacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
    pointerEvents: controlsOpacity.value > 0.5 ? 'auto' : 'none',
  }));

  // 进度条事件处理 - 不再更新 React 状态
  const handleSeekStart = useCallback(() => {
    onSeekStart();
  }, [onSeekStart]);

  const handleSeekEnd = useCallback(() => {
    onSeekEnd();
  }, [onSeekEnd]);

  // 包装按钮点击，重置自动隐藏定时器
  const handlePlayPause = useCallback(() => {
    onResetHideTimer?.();
    onPlayPause();
  }, [onResetHideTimer, onPlayPause]);

  const handleToggleDanmaku = useCallback(() => {
    onResetHideTimer?.();
    onToggleDanmaku();
  }, [onResetHideTimer, onToggleDanmaku]);

  const handleToggleSubtitle = useCallback(() => {
    onResetHideTimer?.();
    onToggleSubtitle?.();
  }, [onResetHideTimer, onToggleSubtitle]);

  const handleOpenSettings = useCallback(() => {
    onResetHideTimer?.();
    onOpenSettings();
  }, [onResetHideTimer, onOpenSettings]);

  const handleToggleFullscreen = useCallback(() => {
    onResetHideTimer?.();
    onToggleFullscreen();
  }, [onResetHideTimer, onToggleFullscreen]);

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      {/* 顶部渐变背景 */}
      <LinearGradient
        colors={['rgba(0,0,0,0.7)', 'transparent']}
        style={styles.topBarGradient}
        pointerEvents="none"
      />

      {/* 画质选择面板 */}
      {showQualityPanel && (
        <QualityPanel
          options={qualityOptions}
          currentQuality={currentQuality}
          onSelect={(qn) => {
            onQualityChange(qn);
            setShowQualityPanel(false);
          }}
          onClose={() => setShowQualityPanel(false)}
        />
      )}

      {/* 中心控制区：弹幕开关 | 字幕开关 | 播放按钮 | 设置按钮 */}
      <View style={styles.centerControls}>
        {/* 弹幕开关 */}
        <Pressable style={styles.sideBtn} onPress={handleToggleDanmaku}>
          <MaterialCommunityIcons
            name={state.showDanmaku ? 'message-text' : 'message-text-outline'}
            size={26}
            color={state.showDanmaku ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY}
          />
        </Pressable>

        {/* 字幕开关（仅在有字幕时显示） */}
        {hasSubtitle && (
          <Pressable style={styles.sideBtn} onPress={handleToggleSubtitle}>
            <MaterialCommunityIcons
              name={state.showSubtitle ? 'subtitles' : 'subtitles-outline'}
              size={26}
              color={state.showSubtitle ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY}
            />
          </Pressable>
        )}

        {/* 中心播放按钮 */}
        {state.buffering ? (
          <View style={styles.loadingIndicator}>
            <Text style={styles.loadingText}>加载中...</Text>
          </View>
        ) : (
          <Pressable style={styles.playBtn} onPress={handlePlayPause}>
            <Ionicons
              name={state.isPlaying ? 'pause' : 'play'}
              size={36}
              color="#000"
              style={{ marginLeft: state.isPlaying ? 0 : 4 }}
            />
          </Pressable>
        )}

        {/* 设置按钮 */}
        <Pressable style={styles.sideBtn} onPress={handleOpenSettings}>
          <Ionicons name="settings-sharp" size={26} color={COLORS.TEXT_PRIMARY} />
        </Pressable>
      </View>

      {/* 底部渐变背景 */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.9)']}
        style={styles.bottomBarGradient}
        pointerEvents="none"
      />

      {/* 底部栏 */}
      <View style={styles.bottomBar}>
        {/* 时间显示 */}
        <TimeDisplay currentTime={state.currentTime} duration={state.duration} />

        {/* 进度条行：进度条 + 全屏按钮 */}
        <View style={styles.seekRow}>
          <ProgressBar
            currentTime={state.currentTime}
            duration={state.duration}
            containerWidth={containerWidth - 76}
            onSeek={onSeek}
            onSeekStart={handleSeekStart}
            onSeekEnd={handleSeekEnd}
          />

          {/* 全屏按钮 */}
          <Pressable style={styles.fullscreenBtn} onPress={handleToggleFullscreen}>
            <Ionicons
              name={state.isFullscreen ? 'contract' : 'expand'}
              size={22}
              color={COLORS.TEXT_PRIMARY}
            />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
});
