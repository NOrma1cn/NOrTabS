/**
 * 全屏控制组件
 * YouTube 风格 - 单手操作优化
 *
 * 布局：
 * - 右侧：垂直工具栏（锁定、弹幕、画质、倍速）
 * - 底部：进度条（横跨整个宽度）+ 底部操作栏
 *   - 左侧：胶囊操作栏（播放控制 + 时间）
 *   - 右侧：退出全屏等按钮
 */

import React, { useState, useEffect, memo, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullscreenProgressBar } from './fullscreen/FullscreenProgressBar';
import { SideToolbar } from './fullscreen/SideToolbar';
import type { PlayerState, QualityOption } from '../types';
import { COLORS, TIMING } from '../constants';
import { formatTime } from '../utils';

interface FullscreenControlsProps {
  state: PlayerState;
  qualityOptions: QualityOption[];
  currentQuality: number;
  containerWidth: number;
  title?: string;
  hasSubtitle?: boolean;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
  onQualityChange: (qn: number) => void;
  onToggleDanmaku: () => void;
  onToggleSubtitle?: () => void;
  onToggleFullscreen: () => void;
  onToggleSidebar?: () => void;
  onSkipForward: () => void;
  onSkipBackward: () => void;
  onNextEpisode?: () => void;
  onSpeedChange?: (speed: number) => void;
  onResetHideTimer?: () => void;
  onCollapseToPip?: () => void;
}

export const FullscreenControls: React.FC<FullscreenControlsProps> = memo(({
  state,
  qualityOptions,
  currentQuality,
  containerWidth,
  title,
  hasSubtitle,
  onPlayPause,
  onSeek,
  onSeekStart,
  onSeekEnd,
  onQualityChange,
  onToggleDanmaku,
  onToggleSubtitle,
  onToggleFullscreen,
  onToggleSidebar,
  onSkipForward,
  onSkipBackward,
  onNextEpisode,
  onSpeedChange,
  onResetHideTimer,
  onCollapseToPip,
}) => {
  const insets = useSafeAreaInsets();
  const [isLocked, setIsLocked] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(1);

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

  // 锁定切换
  const handleToggleLock = useCallback(() => {
    setIsLocked(prev => !prev);
    onResetHideTimer?.();
  }, [onResetHideTimer]);

  // 倍速切换（循环：1x -> 1.25x -> 1.5x -> 2x -> 1x）
  const handleSpeedChange = useCallback(() => {
    const speeds = [1, 1.25, 1.5, 2];
    const currentIndex = speeds.indexOf(currentSpeed);
    const nextIndex = (currentIndex + 1) % speeds.length;
    const newSpeed = speeds[nextIndex];
    setCurrentSpeed(newSpeed);
    onSpeedChange?.(newSpeed);
    onResetHideTimer?.();
  }, [currentSpeed, onSpeedChange, onResetHideTimer]);

  // 锁定状态下只显示解锁按钮
  if (isLocked) {
    return (
      <Animated.View style={[styles.container, animatedStyle]}>
        <Pressable
          style={[styles.lockButton, { right: insets.right + 16 }]}
          onPress={handleToggleLock}
        >
          <Ionicons name="lock-closed" size={24} color={COLORS.TEXT_PRIMARY} />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.container, animatedStyle]}>
      {/* 顶部渐变背景 */}
      <LinearGradient
        colors={['rgba(0,0,0,0.7)', 'transparent']}
        style={styles.topGradient}
        pointerEvents="none"
      />

      {/* 底部渐变背景 */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.7)']}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      {/* 顶部栏：向下箭头 + 标题 + 收缩按钮 */}
      <View style={[styles.topHeader, {
        top: insets.top + 16,
        left: insets.left + 20,
        right: insets.right + 80,
      }]}>
        <Pressable
          style={styles.backBtn}
          onPress={onToggleFullscreen}
        >
          <Ionicons name="chevron-down" size={28} color={COLORS.TEXT_PRIMARY} />
        </Pressable>
        {title && (
          <Text style={styles.videoTitle} numberOfLines={1}>
            {title}
          </Text>
        )}
        {/* 收缩按钮 */}
        {onCollapseToPip && (
          <Pressable
            style={styles.collapseBtn}
            onPress={() => { onResetHideTimer?.(); onCollapseToPip(); }}
          >
            <Ionicons name="arrow-up" size={22} color={COLORS.TEXT_PRIMARY} />
          </Pressable>
        )}
      </View>

      {/* 右侧工具栏 */}
      <View style={[styles.sideToolbar, { right: insets.right + 16 }]}>
        <SideToolbar
          isLocked={isLocked}
          showDanmaku={state.showDanmaku}
          currentSpeed={currentSpeed}
          qualityOptions={qualityOptions}
          currentQuality={currentQuality}
          onToggleLock={handleToggleLock}
          onToggleDanmaku={onToggleDanmaku}
          onSpeedChange={handleSpeedChange}
          onQualityChange={onQualityChange}
          onResetHideTimer={onResetHideTimer}
        />
      </View>

      {/* 底部控制区 */}
      <View style={[styles.bottomSection, {
        left: insets.left + 20,
        right: insets.right + 20,
        bottom: insets.bottom + 20
      }]}>
        {/* 进度条（横跨整个宽度） */}
        <FullscreenProgressBar
          currentTime={state.currentTime}
          duration={state.duration}
          onSeek={onSeek}
          onSeekStart={onSeekStart}
          onSeekEnd={onSeekEnd}
        />

        {/* 底部操作栏 */}
        <View style={styles.bottomBar}>
          {/* 左侧：胶囊操作栏 */}
          <View style={styles.capsule}>
            {/* 上一个/快退 */}
            <Pressable
              style={styles.capsuleBtn}
              onPress={() => { onResetHideTimer?.(); onSkipBackward(); }}
            >
              <Ionicons name="play-back" size={18} color={COLORS.TEXT_PRIMARY} />
            </Pressable>

            {/* 播放/暂停 */}
            <Pressable
              style={styles.capsulePlayBtn}
              onPress={() => { onResetHideTimer?.(); onPlayPause(); }}
            >
              <Ionicons
                name={state.isPlaying ? 'pause' : 'play'}
                size={22}
                color={COLORS.TEXT_PRIMARY}
                style={{ marginLeft: state.isPlaying ? 0 : 2 }}
              />
            </Pressable>

            {/* 下一个/快进 */}
            <Pressable
              style={styles.capsuleBtn}
              onPress={() => { onResetHideTimer?.(); onSkipForward(); }}
            >
              <Ionicons name="play-forward" size={18} color={COLORS.TEXT_PRIMARY} />
            </Pressable>

            {/* 下一P（如果有） */}
            {onNextEpisode && (
              <Pressable
                style={styles.capsuleBtn}
                onPress={() => { onResetHideTimer?.(); onNextEpisode(); }}
              >
                <Ionicons name="play-skip-forward" size={18} color={COLORS.TEXT_PRIMARY} />
              </Pressable>
            )}

            {/* 分隔线 */}
            <View style={styles.divider} />

            {/* 时间显示 */}
            <Text style={styles.timeText}>
              {formatTime(state.currentTime)} / {formatTime(state.duration)}
            </Text>
          </View>

          {/* 右侧：其他按钮 */}
          <View style={styles.rightActions}>
            {/* 弹幕开关（快捷） */}
            <Pressable
              style={styles.actionBtn}
              onPress={() => { onResetHideTimer?.(); onToggleDanmaku(); }}
            >
              <MaterialCommunityIcons
                name={state.showDanmaku ? 'message-text' : 'message-text-outline'}
                size={22}
                color={state.showDanmaku ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY}
              />
            </Pressable>

            {/* 字幕开关（仅在有字幕时显示） */}
            {hasSubtitle && (
              <Pressable
                style={styles.actionBtn}
                onPress={() => { onResetHideTimer?.(); onToggleSubtitle?.(); }}
              >
                <MaterialCommunityIcons
                  name={state.showSubtitle ? 'subtitles' : 'subtitles-outline'}
                  size={22}
                  color={state.showSubtitle ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY}
                />
              </Pressable>
            )}

            {/* 侧边栏/信息按钮 */}
            {onToggleSidebar && (
              <Pressable
                style={styles.actionBtn}
                onPress={() => { onResetHideTimer?.(); onToggleSidebar(); }}
              >
                <MaterialCommunityIcons
                  name="text-box-outline"
                  size={22}
                  color={COLORS.TEXT_PRIMARY}
                />
              </Pressable>
            )}

            {/* 退出全屏 */}
            <Pressable
              style={styles.actionBtn}
              onPress={onToggleFullscreen}
            >
              <Ionicons name="contract" size={24} color={COLORS.TEXT_PRIMARY} />
            </Pressable>
          </View>
        </View>
      </View>
    </Animated.View>
  );
});

FullscreenControls.displayName = 'FullscreenControls';

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
  },

  topGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },

  bottomGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 180,
  },

  // 顶部栏
  topHeader: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
  },

  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },

  videoTitle: {
    flex: 1,
    color: COLORS.TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },

  sideToolbar: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -100 }],
  },

  // 底部控制区
  bottomSection: {
    position: 'absolute',
  },

  // 底部操作栏（左右布局）
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },

  // 左侧胶囊
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 24,
  },

  capsuleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },

  capsulePlayBtn: {
    width: 40,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 4,
  },

  divider: {
    width: 1,
    height: 20,
    backgroundColor: COLORS.OUTLINE,
    marginHorizontal: 10,
  },

  timeText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    marginRight: 4,
  },

  // 右侧按钮
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  actionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },

  lockButton: {
    position: 'absolute',
    top: '50%',
    transform: [{ translateY: -22 }],
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(40, 40, 40, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  collapseBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});
