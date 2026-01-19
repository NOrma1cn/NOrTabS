/**
 * NativePlayer 统一导出入口
 */

// 主组件
export { NativePlayer, default } from './NativePlayer';
export { Media3Player } from './Media3Player';

// 类型
export type {
  DanmakuItem,
  QualityOption,
  VideoSource,
  PlayerState,
  GestureType,
  GestureState,
  NativePlayerProps,
  NativePlayerRef,
  PlayerControlsProps,
  ProgressBarProps,
  QualityPanelProps,
  GestureIndicatorProps,
  MiniProgressProps,
} from './types';

// Hooks
export { usePlayerCore, usePlayerControls } from './hooks';

// 组件
export {
  ProgressBar,
  GestureIndicator,
  QualityPanel,
  MiniProgress,
  PlayerControls,
} from './components';

// 工具函数
export {
  formatTime,
  clamp,
  calculateProgress,
  calculateTimeFromProgress,
  calculateProgressFromPosition,
} from './utils';

// 常量
export { COLORS, SIZES, TIMING, GESTURE, DEFAULTS } from './constants';
