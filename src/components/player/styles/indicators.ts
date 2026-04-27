/**
 * 手势指示器样式 - 大屏边缘增强版
 */

import { StyleSheet } from 'react-native';
import { COLORS } from '../constants';

export const indicatorStyles = StyleSheet.create({
  // 基础容器
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 100,
    pointerEvents: 'none',
  },

  // 侧边指示器容器（亮度/音量）
  sideWrapper: {
    position: 'absolute',
    top: '30%',
    height: '40%',
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },

  leftWrapper: {
    left: 40,
  },

  rightWrapper: {
    right: 40,
  },

  // 垂直胶囊条轨道
  verticalTrack: {
    width: 6,
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 3,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },

  // 垂直填充
  verticalFill: {
    width: '100%',
    backgroundColor: COLORS.WHITE,
    borderRadius: 3,
  },

  iconBox: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },

  text: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

  // 中心 Seek 指示器
  centerSeekBox: {
    position: 'absolute',
    top: '25%',
    alignSelf: 'center',
    backgroundColor: 'rgba(20, 20, 20, 0.8)',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },

  seekText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});

export const qualityPanelStyles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    borderRadius: 16,
    backgroundColor: 'rgba(20,20,20,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  item: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.10)',
  },
  itemActive: {
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  itemDisabled: {
    opacity: 0.5,
  },
  itemText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 14,
    fontWeight: '700',
  },
  itemTextActive: {
    color: COLORS.WHITE,
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  tagVip: {
    backgroundColor: 'rgba(251, 114, 153, 0.22)',
  },
  tagText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 10,
    fontWeight: '800',
  },
  checkIcon: {
    opacity: 0,
  },
  checkIconActive: {
    opacity: 1,
  },
});
