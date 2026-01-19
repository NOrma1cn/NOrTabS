/**
 * 控制栏样式
 * Material 3 无彩色风格
 *
 * 布局：
 * - 中心：弹幕开关 | 播放按钮 | 设置按钮
 * - 底部：时间 + 进度条 + 全屏按钮
 */

import { StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../constants';

export const controlsStyles = StyleSheet.create({
  // ============ 容器 ============
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
  },

  // ============ 顶部渐变（仅背景，无内容） ============
  topBarGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 80,
  },

  // ============ 中心控制区 ============
  centerControls: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [
      { translateX: -120 },
      { translateY: -40 },
    ],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    width: 240,
    justifyContent: 'center',
  },

  // 侧边按钮（弹幕开关、设置）- M3 风格
  sideBtn: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.SURFACE,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
  },

  // 中心播放按钮 - M3 无彩色风格
  playBtn: {
    width: SIZES.PLAY_BUTTON_SIZE,
    height: SIZES.PLAY_BUTTON_SIZE,
    borderRadius: SIZES.PLAY_BUTTON_SIZE / 2,
    backgroundColor: COLORS.WHITE,
    justifyContent: 'center',
    alignItems: 'center',
  },

  loadingIndicator: {
    width: SIZES.PLAY_BUTTON_SIZE,
    height: SIZES.PLAY_BUTTON_SIZE,
    borderRadius: SIZES.PLAY_BUTTON_SIZE / 2,
    backgroundColor: COLORS.SURFACE,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
  },

  loadingText: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 12,
    fontWeight: '500',
  },

  // ============ 底部栏 ============
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingBottom: 24,
    paddingTop: 12,
  },

  bottomBarGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
  },

  // ============ 时间显示 ============
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },

  timeText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 13,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },

  durationText: {
    color: COLORS.TEXT_SECONDARY,
    fontSize: 13,
    fontWeight: '400',
    fontVariant: ['tabular-nums'],
  },

  // ============ 进度条行 ============
  seekRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },

  // ============ 全屏按钮 - M3 风格 ============
  fullscreenBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.SURFACE,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
  },

  // ============ 拖动时间显示 ============
  seekTimeDisplay: {
    position: 'absolute',
    top: '30%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  seekTimeText: {
    color: COLORS.WHITE,
    fontSize: 48,
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
    fontVariant: ['tabular-nums'],
  },
});
