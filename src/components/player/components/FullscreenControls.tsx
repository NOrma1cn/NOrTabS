/**
 * 全屏控制组件 - 还原原版布局并增加选中聚焦逻辑
 */

import React, { useState, useEffect, memo, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullscreenProgressBar } from './fullscreen/FullscreenProgressBar';
import { SideToolbar } from './fullscreen/SideToolbar';
import { SettingsPanel } from './SettingsPanel'; // 依然使用内嵌面板，但逻辑适配原版
import type { PlayerState, QualityOption, ViewPoint } from '../types';
import { COLORS, TIMING } from '../constants';
import { formatTime } from '../utils';
import { useResponsive } from '../../../utils/responsive';

interface FullscreenControlsProps {
  state: PlayerState;
  qualityOptions: QualityOption[];
  currentQuality: number;
  containerWidth: number;
  title?: string;
  hasSubtitle?: boolean;
  viewPoints?: ViewPoint[];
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
  // 新增：用于告知父组件设置状态
  onToggleSettings?: (active: boolean) => void;
}

export const FullscreenControls: React.FC<FullscreenControlsProps> = memo(({
  state, qualityOptions, currentQuality, containerWidth, title, hasSubtitle,
  onPlayPause, onSeek, onSeekStart, onSeekEnd, onQualityChange,
  onToggleDanmaku, onToggleSubtitle, onToggleFullscreen, onToggleSidebar,
  onSkipForward, onSkipBackward, onNextEpisode, onSpeedChange,
  onResetHideTimer, onCollapseToPip, onToggleSettings,
}) => {
  const insets = useSafeAreaInsets();
  const { moderateScale } = useResponsive();
  const [isLocked, setIsLocked] = useState(false);
  
  // 核心逻辑：管理设置面板的显隐
  const [showSettings, setShowSettings] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState<'quality' | 'speed'>('quality');

  // 当面板开启时，通知父组件停止自动隐藏
  useEffect(() => {
    onToggleSettings?.(showSettings);
  }, [showSettings, onToggleSettings]);

  const backBtnSize = moderateScale(32, 0.1); 
  const titleFontSize = moderateScale(14, 0.1); 
  const capsulePaddingH = moderateScale(6, 0.1);
  const capsulePaddingV = moderateScale(4, 0.1);
  const capsuleBtnSize = moderateScale(28, 0.1); 
  const capsulePlayBtnWidth = moderateScale(32, 0.1); 
  const timeFontSize = moderateScale(11, 0.1); 
  const actionBtnSize = moderateScale(36, 0.1); 
  const actionIconSize = moderateScale(18, 0.1); 

  const controlsOpacity = useSharedValue(state.showControls ? 1 : 0);
  useEffect(() => {
    controlsOpacity.value = withTiming(state.showControls ? 1 : 0, { duration: TIMING.ANIMATION_DURATION });
  }, [state.showControls]);

  // 你要求的逻辑：当设置面板开启时，隐藏其他所有 UI 元素
  const othersOpacityStyle = useAnimatedStyle(() => ({
    opacity: withTiming(showSettings ? 0 : 1, { duration: 200 }),
    pointerEvents: showSettings ? 'none' : 'auto',
  }));

  const containerStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
    pointerEvents: controlsOpacity.value > 0.1 ? 'auto' : 'none',
  }));

  const handleToggleLock = useCallback(() => { setIsLocked(prev => !prev); onResetHideTimer?.(); }, [onResetHideTimer]);

  if (isLocked) {
    return (
      <Animated.View style={[styles.container, containerStyle]}>
        <Pressable
          style={[styles.lockButton, { right: insets.right + 12, width: actionBtnSize, height: actionBtnSize, borderRadius: actionBtnSize / 2, transform: [{ translateY: -actionBtnSize / 2 }] }]}
          onPress={handleToggleLock}
        >
          <Ionicons name="lock-closed" size={moderateScale(20, 0.1)} color={COLORS.TEXT_PRIMARY} />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.container, containerStyle]}>
      {/* 顶部和底部的渐变背景也会随着选中而隐藏 */}
      <Animated.View style={[StyleSheet.absoluteFill, othersOpacityStyle]} pointerEvents="none">
        <LinearGradient colors={['rgba(0,0,0,0.7)', 'transparent']} style={styles.topGradient} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.7)']} style={styles.bottomGradient} />
      </Animated.View>

      {/* 顶部标题栏 - 增加 othersOpacityStyle */}
      <Animated.View style={[styles.topHeader, {
        top: insets.top + moderateScale(12, 0.1),
        left: insets.left + moderateScale(16, 0.1),
        right: insets.right + moderateScale(16, 0.1),
      }, othersOpacityStyle]}>
        <Pressable style={[styles.backBtn, { width: backBtnSize, height: backBtnSize }]} onPress={onCollapseToPip || onToggleFullscreen}>
          <Ionicons name="chevron-down" size={moderateScale(24, 0.1)} color={COLORS.TEXT_PRIMARY} />
        </Pressable>
        {title && <Text style={[styles.videoTitle, { fontSize: titleFontSize }]} numberOfLines={1}>{title}</Text>}
      </Animated.View>

      {/* 右侧工具栏 - 增加 othersOpacityStyle */}
      <Animated.View style={[styles.sideToolbar, { right: insets.right + 16 }, othersOpacityStyle]}>
        <SideToolbar
          isLocked={isLocked}
          currentSpeed={state.playbackSpeed}
          qualityOptions={qualityOptions}
          currentQuality={currentQuality}
          onToggleLock={handleToggleLock}
          onSpeedChange={(s) => onSpeedChange?.(s)}
          onQualityChange={onQualityChange}
          onResetHideTimer={onResetHideTimer}
        />
      </Animated.View>

      {/* 底部控制区 - 增加 othersOpacityStyle */}
      <Animated.View style={[styles.bottomSection, {
        left: insets.left + moderateScale(16, 0.1),
        right: insets.right + moderateScale(16, 0.1),
        bottom: insets.bottom + moderateScale(16, 0.1)
      }, othersOpacityStyle]}>
        <FullscreenProgressBar
          currentTime={state.currentTime}
          duration={state.duration}
          bufferedTime={state.bufferedTime}
          onSeek={onSeek}
          onSeekStart={onSeekStart}
          onSeekEnd={onSeekEnd}
        />

        <View style={[styles.bottomBar, { marginTop: moderateScale(8, 0.1) }]}>
          <View style={[styles.capsule, { paddingHorizontal: capsulePaddingH, paddingVertical: capsulePaddingV, borderRadius: 20 }]}>
            <Pressable style={[styles.capsuleBtn, { width: capsuleBtnSize, height: capsuleBtnSize }]} onPress={() => { onResetHideTimer?.(); onSkipBackward(); }}>
              <Ionicons name="play-back" size={moderateScale(16, 0.1)} color={COLORS.TEXT_PRIMARY} />
            </Pressable>
            <Pressable style={[styles.capsulePlayBtn, { width: capsulePlayBtnWidth, height: capsuleBtnSize }]} onPress={() => { onResetHideTimer?.(); onPlayPause(); }}>
              <Ionicons name={state.isPlaying ? 'pause' : 'play'} size={moderateScale(20, 0.1)} color={COLORS.TEXT_PRIMARY} style={{ marginLeft: state.isPlaying ? 0 : 2 }} />
            </Pressable>
            <Pressable style={[styles.capsuleBtn, { width: capsuleBtnSize, height: capsuleBtnSize }]} onPress={() => { onResetHideTimer?.(); onSkipForward(); }}>
              <Ionicons name="play-forward" size={moderateScale(16, 0.1)} color={COLORS.TEXT_PRIMARY} />
            </Pressable>
            <View style={[styles.divider, { height: moderateScale(16, 0.1), marginHorizontal: 8 }]} />
            <Text style={[styles.timeText, { fontSize: timeFontSize }]}>{formatTime(state.currentTime)} / {formatTime(state.duration)}</Text>
          </View>

          <View style={[styles.rightActions, { gap: moderateScale(6, 0.1) }]}>
            <Pressable style={[styles.actionBtn, { width: actionBtnSize, height: actionBtnSize }]} onPress={() => { onResetHideTimer?.(); onToggleDanmaku(); }}>
              <MaterialCommunityIcons name={state.showDanmaku ? 'message-text' : 'message-text-outline'} size={actionIconSize} color={state.showDanmaku ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY} />
            </Pressable>
            {hasSubtitle && (
              <Pressable style={[styles.actionBtn, { width: actionBtnSize, height: actionBtnSize }]} onPress={() => { onResetHideTimer?.(); onToggleSubtitle?.(); }}>
                <MaterialCommunityIcons name={state.showSubtitle ? 'subtitles' : 'subtitles-outline'} size={actionIconSize} color={state.showSubtitle ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY} />
              </Pressable>
            )}
            <Pressable style={[styles.actionBtn, { width: actionBtnSize, height: actionBtnSize }]} onPress={onToggleFullscreen}>
              <Ionicons name="contract" size={moderateScale(22, 0.1)} color={COLORS.TEXT_PRIMARY} />
            </Pressable>
          </View>
        </View>
      </Animated.View>

      {/* 设置面板：作为唯一的常驻元素 */}
      <SettingsPanel
        visible={showSettings}
        activeTab={activeSettingsTab}
        onClose={() => setShowSettings(false)}
        qualityOptions={qualityOptions}
        currentQuality={currentQuality}
        onQualityChange={(qn) => {
          onQualityChange(qn);
          // 选中后依然不关闭面板，符合你的“保证分辨率和面板不隐藏”的要求
        }}
        currentSpeed={state.playbackSpeed}
        onSpeedChange={(s) => {
          onSpeedChange?.(s);
        }}
      />
    </Animated.View>
  );
});

FullscreenControls.displayName = 'FullscreenControls';

const styles = StyleSheet.create({
  container: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 20 },
  topGradient: { position: 'absolute', top: 0, left: 0, right: 0, height: 120 },
  bottomGradient: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 180 },
  topHeader: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  backBtn: { justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  videoTitle: { flex: 1, color: COLORS.TEXT_PRIMARY, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.8)', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 4 },
  sideToolbar: { position: 'absolute', top: '50%', transform: [{ translateY: -100 }] },
  bottomSection: { position: 'absolute', left: 0, right: 0 },
  bottomBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  capsule: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  capsuleBtn: { borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  capsulePlayBtn: { borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginHorizontal: 4 },
  divider: { width: 1, backgroundColor: COLORS.OUTLINE },
  timeText: { color: COLORS.TEXT_PRIMARY, fontWeight: '500', fontVariant: ['tabular-nums'], marginRight: 4 },
  rightActions: { flexDirection: 'row', alignItems: 'center' },
  actionBtn: { borderRadius: 22, backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' },
  lockButton: { position: 'absolute', top: '50%', backgroundColor: 'rgba(40, 40, 40, 0.85)', justifyContent: 'center', alignItems: 'center', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.1)' },
});
