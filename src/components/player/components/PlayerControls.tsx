import React, { useState, useEffect, memo, useCallback, useMemo } from 'react';
import { View, Text, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgressBar } from './ProgressBar';
import { SettingsPanel } from './SettingsPanel';
import { ViewPointsPanel } from './ViewPointsPanel';
import type { PlayerControlsProps } from '../types';
import { controlsStyles as styles } from '../styles';
import { formatTime } from '../utils';
import { TIMING, COLORS } from '../constants';
import { useResponsive } from '../../../utils/responsive';

// 扩展 Props
interface ExtendedPlayerControlsProps extends PlayerControlsProps {
  onToggleSettings?: (active: boolean) => void;
  onSpeedChange?: (speed: number) => void;
}

export const PlayerControls: React.FC<ExtendedPlayerControlsProps> = memo(({
  state, qualityOptions, currentQuality, containerWidth, hasSubtitle,
  onPlayPause, onSeek, onSeekStart, onSeekEnd, onQualityChange,
  onToggleDanmaku, onToggleSubtitle, onToggleFullscreen,
  onCollapseToPip, onResetHideTimer, onToggleSettings, onSpeedChange,
  viewPoints,
}) => {
  const insets = useSafeAreaInsets();
  const { moderateScale } = useResponsive();
  
  // 模式状态
  const [activeTab, setActiveTab] = useState<'none' | 'quality' | 'speed'>('none');
  const [showChapters, setShowChapters] = useState(false);
  
  const isSettingsActive = activeTab !== 'none';
  const isAnyPanelActive = isSettingsActive || showChapters;

  // 同步设置状态到全局 (防止自动隐藏)
  useEffect(() => {
    onToggleSettings?.(isAnyPanelActive);
  }, [isAnyPanelActive, onToggleSettings]);

  // 动画 SharedValues
  const morphVal = useSharedValue(0);
  const chapterVal = useSharedValue(0); // 章节面板动画值
  const controlsOpacity = useSharedValue(state.showControls ? 1 : 0);

  useEffect(() => {
    morphVal.value = withTiming(isSettingsActive ? 1 : 0, { duration: 250 });
  }, [isSettingsActive, morphVal]);

  useEffect(() => {
    chapterVal.value = withTiming(showChapters ? 1 : 0, { duration: 250 });
  }, [showChapters, chapterVal]);

  useEffect(() => {
    controlsOpacity.value = withTiming(state.showControls ? 1 : 0, { duration: TIMING.ANIMATION_DURATION });
  }, [state.showControls, controlsOpacity]);

  // 退出逻辑同步 (延时确保淡出完成)
  useEffect(() => {
    if (!state.showControls && isAnyPanelActive) {
      // 如果是被迫隐藏（比如外部状态变化），尝试关闭面板
      // 但如果是用户操作导致的隐藏，通常不会走到这里，因为我们已经通知 onToggleSettings 防止隐藏了
      // 这里保留逻辑以防万一
      // const timer = setTimeout(() => { setActiveTab('none'); setShowChapters(false); }, TIMING.ANIMATION_DURATION);
      // return () => clearTimeout(timer);
    }
  }, [state.showControls, isAnyPanelActive]);

  // 全屏容器动画
  const containerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: controlsOpacity.value,
    pointerEvents: controlsOpacity.value > 0.1 ? 'auto' : 'none',
  }));

  // 章节面板打开时，隐藏其他所有元素
  const hideOnChapterStyle = useAnimatedStyle(() => ({
    opacity: interpolate(chapterVal.value, [0, 0.2], [1, 0]),
    pointerEvents: chapterVal.value > 0.1 ? 'none' : 'auto',
  }));

  // 胶囊岛高度动画：锚点固定在底部，向上延伸
  const animatedIslandStyle = useAnimatedStyle(() => {
    const height = interpolate(morphVal.value, [0, 1], [240, 220]);
    const baseTranslateY = -120;
    const heightDiff = 240 - height;
    const translateY = baseTranslateY + (heightDiff / 2);
    return {
      height,
      transform: [{ translateY }],
    };
  });

  const playGroupStyle = useAnimatedStyle(() => ({
    opacity: interpolate(morphVal.value, [0, 0.3], [1, 0]),
    pointerEvents: morphVal.value < 0.5 ? 'auto' : 'none',
  }));

  const settingsGroupStyle = useAnimatedStyle(() => ({
    opacity: interpolate(morphVal.value, [0.7, 1], [0, 1]),
    pointerEvents: morphVal.value > 0.5 ? 'auto' : 'none',
  }));

  const hideOnSettingsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(morphVal.value, [0, 0.2], [1, 0]),
    pointerEvents: morphVal.value > 0.1 ? 'none' : 'auto',
  }));

  const activeChapter = useMemo(() => {
    if (!viewPoints || viewPoints.length === 0) return null;
    return viewPoints.find(vp => state.currentTime >= vp.from && state.currentTime < vp.to) || viewPoints[0];
  }, [viewPoints, state.currentTime]);

  useEffect(() => {
    console.log('[ViewPointsDebug] PlayerControls viewPoints:', viewPoints?.length);
  }, [viewPoints]);

  const onPressPlayPause = useCallback(() => { onResetHideTimer?.(); onPlayPause?.(); }, [onResetHideTimer, onPlayPause]);
  const onPressDanmaku = useCallback(() => { onResetHideTimer?.(); onToggleDanmaku?.(); }, [onResetHideTimer, onToggleDanmaku]);
  const onPressSubtitle = useCallback(() => { onResetHideTimer?.(); onToggleSubtitle?.(); }, [onResetHideTimer, onToggleSubtitle]);
  const onPressFullscreen = useCallback(() => { onResetHideTimer?.(); onToggleFullscreen?.(); }, [onResetHideTimer, onToggleFullscreen]);
  const onPressPip = useCallback(() => { onResetHideTimer?.(); onCollapseToPip?.(); }, [onResetHideTimer, onCollapseToPip]);

  return (
    <Animated.View style={[styles.container, containerAnimatedStyle]}>
      <LinearGradient colors={['rgba(0,0,0,0.2)', 'transparent']} style={styles.topBarGradient} pointerEvents="none" />
      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.3)']} style={styles.bottomBarGradient} pointerEvents="none" />

      {/* PIP 按钮 */}
      {onCollapseToPip && (
        <Animated.View style={[styles.topHeader, { top: insets.top + moderateScale(6, 0.1), left: insets.left + moderateScale(8, 0.1) }, hideOnSettingsStyle, hideOnChapterStyle]} pointerEvents="box-none">
          <Pressable style={styles.backBtn} onPress={onPressPip}>
            <Ionicons name="chevron-down" size={moderateScale(24, 0.1)} color={COLORS.TEXT_PRIMARY} />
          </Pressable>
        </Animated.View>
      )}

      {/* 章节按钮 - 右上角 */}
      {viewPoints && viewPoints.length > 0 && (
        <Animated.View style={[styles.topRightHeader, { top: insets.top + moderateScale(10, 0.1), right: insets.right + moderateScale(12, 0.1) }, hideOnSettingsStyle, hideOnChapterStyle]} pointerEvents="box-none">
          <Pressable 
            style={{ 
              backgroundColor: 'rgba(0, 0, 0, 0.4)', 
              paddingHorizontal: 12, 
              height: 32, 
              borderRadius: 16, 
              flexDirection: 'row', 
              alignItems: 'center', 
              gap: 4,
              borderWidth: 1,
              borderColor: 'rgba(255, 255, 255, 0.1)'
            }} 
            onPress={() => { onResetHideTimer?.(); setShowChapters(true); }}
          >
            <Text style={{ color: COLORS.TEXT_PRIMARY, fontSize: 13, fontWeight: '600', maxWidth: 120 }} numberOfLines={1}>
              {activeChapter ? activeChapter.content : '章节'}
            </Text>
            <MaterialCommunityIcons name="chevron-right" size={16} color={COLORS.TEXT_SECONDARY} />
          </Pressable>
        </Animated.View>
      )}

      {/* 变形胶囊岛 */}
      <Animated.View style={[styles.leftIsland, animatedIslandStyle, hideOnChapterStyle]}>
        {/* A组：播放控制 */}
        <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', paddingTop: 12, gap: 16 }, playGroupStyle]}>
          <Pressable style={styles.islandBtn} onPress={onPressDanmaku}>
            <MaterialCommunityIcons name={state.showDanmaku ? 'message-text' : 'message-text-outline'} size={20} color={state.showDanmaku ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY} />
          </Pressable>
          {hasSubtitle && (
            <Pressable style={styles.islandBtn} onPress={onPressSubtitle}>
              <MaterialCommunityIcons name={state.showSubtitle ? 'subtitles' : 'subtitles-outline'} size={20} color={state.showSubtitle ? COLORS.TEXT_PRIMARY : COLORS.TEXT_SECONDARY} />
            </Pressable>
          )}
          <Pressable style={styles.playBtnIsland} onPress={onPressPlayPause}>
            <Ionicons name={state.isPlaying ? 'pause' : 'play'} size={24} color="#000" />
          </Pressable>
        </Animated.View>

        {/* B组：设置二级导航 */}
        <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', paddingTop: 12, gap: 16 }, settingsGroupStyle]}>
          <Pressable style={[styles.islandBtn, activeTab === 'quality' && { backgroundColor: COLORS.WHITE }]} onPress={() => setActiveTab('quality')}>
            <MaterialCommunityIcons name="high-definition" size={24} color={activeTab === 'quality' ? '#000' : COLORS.TEXT_PRIMARY} />
          </Pressable>
          <Pressable style={[styles.islandBtn, activeTab === 'speed' && { backgroundColor: COLORS.WHITE }]} onPress={() => setActiveTab('speed')}>
            <MaterialCommunityIcons name="speedometer" size={22} color={activeTab === 'speed' ? '#000' : COLORS.TEXT_PRIMARY} />
          </Pressable>
        </Animated.View>

        <View style={{ flex: 1 }} />

        {/* 底部齿轮开关 */}
        <Pressable style={styles.islandBtn} onPress={() => setActiveTab(isSettingsActive ? 'none' : 'quality')}>
          <Ionicons name="settings-sharp" size={20} color={isSettingsActive ? COLORS.ACCENT : COLORS.TEXT_PRIMARY} />
        </Pressable>
      </Animated.View>

      {/* 底部控制 */}
      <Animated.View style={[styles.bottomDock, hideOnSettingsStyle, hideOnChapterStyle]}>
        <View style={styles.bottomRow}>
          <View style={styles.timeDisplayIsland}>
            <Text style={styles.timeText}>{formatTime(state.currentTime)}</Text>
            <Text style={styles.durationText}>/ {formatTime(state.duration)}</Text>
          </View>
          <View style={styles.seekRowIsland}>
            <ProgressBar 
              currentTime={state.currentTime} 
              duration={state.duration} 
              bufferedTime={state.bufferedTime} 
              containerWidth={containerWidth - (moderateScale(150, 0.1))} 
              onSeek={onSeek} 
              onSeekStart={onSeekStart} 
              onSeekEnd={onSeekEnd} 
            />
          </View>
          <Pressable style={styles.fullscreenBtnIsland} onPress={onPressFullscreen}>
            <Ionicons name={state.isFullscreen ? 'contract' : 'expand'} size={moderateScale(22, 0.1)} color={COLORS.TEXT_PRIMARY} />
          </Pressable>
        </View>
      </Animated.View>

      <SettingsPanel
        visible={isSettingsActive}
        activeTab={activeTab === 'speed' ? 'speed' : 'quality'}
        onClose={() => setActiveTab('none')}
        qualityOptions={qualityOptions}
        currentQuality={currentQuality}
        onQualityChange={(qn) => { onQualityChange(qn); setActiveTab('none'); }}
        currentSpeed={state.playbackSpeed}
        onSpeedChange={(s) => { onSpeedChange?.(s); setActiveTab('none'); }}
      />

      <ViewPointsPanel
        visible={showChapters}
        viewPoints={viewPoints || []}
        onClose={() => setShowChapters(false)}
        onSelect={(time) => {
          onSeek(time);
          onResetHideTimer?.();
        }}
        currentTime={state.currentTime}
      />
    </Animated.View>
  );
});
