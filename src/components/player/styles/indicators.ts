/**
 * 指示器和面板样式
 * Material 3 无彩色风格
 */

import { StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../constants';

// 手势指示器样式
export const indicatorStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -70 }, { translateY: -35 }],
    width: 140,
    height: 70,
    backgroundColor: COLORS.SURFACE_DIM,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 25,
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
  },

  text: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 14,
    fontWeight: '500',
    marginTop: 6,
  },
});

// 画质面板样式
export const qualityPanelStyles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 56,
    right: 16,
    width: 180,
    backgroundColor: COLORS.SURFACE_DIM,
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.OUTLINE,
    zIndex: 30,
  },

  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 29,
  },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },

  itemActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },

  itemDisabled: {
    opacity: 0.38,
  },

  itemText: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 14,
    fontWeight: '500',
  },

  itemTextActive: {
    color: COLORS.WHITE,
  },

  tag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },

  tagVip: {
    backgroundColor: 'rgba(225, 164, 255, 0.2)',
  },

  tagText: {
    color: COLORS.ACCENT,
    fontSize: 10,
    fontWeight: '600',
  },

  checkIcon: {
    opacity: 0,
  },

  checkIconActive: {
    opacity: 1,
  },
});
