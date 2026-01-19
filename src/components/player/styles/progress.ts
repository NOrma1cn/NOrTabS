/**
 * 进度条样式
 * Material 3 风格 - 粉紫色强调色
 */

import { StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../constants';

// M3 圆角
const TRACK_RADIUS = 4;

export const progressStyles = StyleSheet.create({
  container: {
    flex: 1,
    height: 30,
    justifyContent: 'center',
    position: 'relative',
  },

  // 轨道
  track: {
    height: SIZES.PROGRESS_HEIGHT,
    backgroundColor: COLORS.TRACK_BG,
    borderRadius: TRACK_RADIUS,
    overflow: 'hidden',
  },

  trackActive: {
    height: SIZES.PROGRESS_HEIGHT_ACTIVE,
  },

  buffer: {
    position: 'absolute',
    left: 0,
    top: 0,
    height: '100%',
    backgroundColor: COLORS.BUFFER,
    borderRadius: TRACK_RADIUS,
  },

  // 填充 - 粉紫色
  fill: {
    height: '100%',
    backgroundColor: COLORS.ACCENT,
    borderTopLeftRadius: TRACK_RADIUS,
    borderBottomLeftRadius: TRACK_RADIUS,
  },

  // 滑块 - 圆角方形
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 4,
    backgroundColor: COLORS.WHITE,
    top: '50%',
    marginTop: -7,
    marginLeft: -7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },

  thumbActive: {
    transform: [{ scale: 1.4 }],
    shadowOpacity: 0.4,
    shadowRadius: 6,
  },

  // 取消状态样式（上划取消）
  trackCancel: {
    backgroundColor: 'rgba(255, 107, 107, 0.2)',
  },

  fillCancel: {
    backgroundColor: COLORS.ACCENT_CANCEL,
  },

  thumbCancel: {
    backgroundColor: COLORS.ACCENT_CANCEL,
    shadowColor: COLORS.ACCENT_CANCEL,
    shadowOpacity: 0.4,
  },
});

// 迷你进度条样式
export const miniProgressStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    zIndex: 15,
  },

  fill: {
    height: '100%',
    backgroundColor: COLORS.ACCENT,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
});
