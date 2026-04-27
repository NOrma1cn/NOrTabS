/**
 * 设置面板样式 - 侧边内嵌简化版
 */

import { StyleSheet } from 'react-native';
import { COLORS } from '../constants';

export const settingsStyles = StyleSheet.create({
  // 背景遮罩 - 完全透明，仅用于捕获点击
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    zIndex: 40,
  },
  
  // 面板定位在胶囊岛右侧
  panel: {
    position: 'absolute',
    top: '50%',
    left: 88, // 24(左距) + 54(岛宽) + 10(间距)
    width: 260,
    height: 320,
    // backgroundColor: 'rgba(0, 0, 0, 0.25)', // Removed background
    borderRadius: 28,
    padding: 20,
    // borderWidth: 1, // Removed border
    // borderColor: 'rgba(255, 255, 255, 0.1)', // Removed border color
    // 移除 Elevation，因为它会在 Android 透明层上产生奇怪的黑边
    elevation: 0,
    zIndex: 50,
  },

  header: {
    marginBottom: 20,
  },

  title: {
    color: COLORS.TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: '800',
  },

  section: {
    flex: 1,
  },

  scrollArea: {
    flex: 1,
    marginHorizontal: -4, // 稍微扩宽滚动感应区
    paddingHorizontal: 4,
  },

  qualityList: {
    gap: 6,
    paddingBottom: 10, // 底部留白
  },

  qualityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.15)', // 提高到底色浓度
  },

  qualityBtnActive: {
    backgroundColor: COLORS.WHITE,
  },

  qualityText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  qualityTextActive: {
    color: '#000000',
  },

  tag: {
    backgroundColor: COLORS.ACCENT,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },

  tagText: {
    color: '#000',
    fontSize: 9,
    fontWeight: '900',
  },
});