/**
 * 控制栏样式 - 胶囊岛大屏重构版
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

  // ============ 渐变遮罩 ============
  topBarGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
  },

  bottomBarGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
  },

  // ============ 顶部栏（inline 左上角箭头） ============
  topHeader: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 25,
  },

  topRightHeader: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 25,
  },

  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },

          // ============ 左侧控制岛 (Left Capsule Island) ============

          leftIsland: {

            position: 'absolute',

            left: 24,

            top: '50%',

            transform: [{ translateY: -120 }], // 恢复垂直居中

            width: 54,

            backgroundColor: 'rgba(0, 0, 0, 0.25)', // 大幅降低不透明度

            borderRadius: 32,

            paddingVertical: 12,

            alignItems: 'center',

            gap: 16,

            borderWidth: 1,

            borderColor: 'rgba(255, 255, 255, 0.12)',

            zIndex: 60,

            overflow: 'hidden',

          },

      

        islandBtn: {

          width: 40,

          height: 40,

          borderRadius: 20,

          justifyContent: 'center',

          alignItems: 'center',

          backgroundColor: 'rgba(255, 255, 255, 0.05)',

        },

      

        playBtnIsland: {

          width: 44,

          height: 44,

          borderRadius: 22,

          backgroundColor: COLORS.WHITE,

          justifyContent: 'center',

          alignItems: 'center',

          marginVertical: 4,

          shadowColor: '#000',

          shadowOffset: { width: 0, height: 2 },

          shadowOpacity: 0.3,

          shadowRadius: 6,

          elevation: 4,

        },

      

        // ============ 底部控制区 (Transparent Layout) ============

        bottomDock: {

          position: 'absolute',

          bottom: 0,

          left: 0,

          right: 0,

          height: 100, // 稍微增加高度以容纳更大的内边距

          flexDirection: 'column',

          justifyContent: 'flex-end',

          paddingHorizontal: 24,

          paddingBottom: 28, // 增加底部边距，避开系统条，视觉更平衡

          zIndex: 60,

        },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },

  timeDisplayIsland: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  seekRowIsland: {
    flex: 1,
    height: 30,
    justifyContent: 'center',
  },

  fullscreenBtnIsland: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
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
  // (keep single seekRowIsland/fullscreenBtnIsland definitions above)

  // ============ 拖动预览时间 ============
  seekTimeDisplay: {
    position: 'absolute',
    top: '30%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 40,
  },

  seekTimeText: {
    color: COLORS.WHITE,
    fontSize: 48,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 12,
    fontVariant: ['tabular-nums'],
  },
});
