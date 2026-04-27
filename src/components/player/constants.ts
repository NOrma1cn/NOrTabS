/**
 * NativePlayer 常量定义
 */

// ============ 颜色 ============
// Material 3 无彩色风格 - 仅进度条保留强调色
export const COLORS = {
  /** 进度条强调色 - 粉紫色 */
  ACCENT: '#E1A4FF',
  /** 进度条取消色 */
  ACCENT_CANCEL: '#FF6B6B',

  // === 无彩色系 ===
  /** 纯白 */
  WHITE: '#FFFFFF',
  /** 主文字 - 高对比度白 */
  TEXT_PRIMARY: 'rgba(255, 255, 255, 0.95)',
  /** 次要文字 */
  TEXT_SECONDARY: 'rgba(255, 255, 255, 0.7)',
  /** 禁用文字 */
  TEXT_DISABLED: 'rgba(255, 255, 255, 0.38)',

  /** 表面容器 - 深色毛玻璃 */
  SURFACE: 'rgba(28, 28, 30, 0.85)',
  /** 表面容器 - 更深 */
  SURFACE_DIM: 'rgba(18, 18, 20, 0.92)',
  /** 表面容器 - 浅色悬浮 */
  SURFACE_ELEVATED: 'rgba(45, 45, 48, 0.8)',

  /** 边框/分割线 */
  OUTLINE: 'rgba(255, 255, 255, 0.12)',
  /** 轨道背景 */
  TRACK_BG: 'rgba(255, 255, 255, 0.15)',
  /** 缓冲进度 */
  BUFFER: 'rgba(255, 255, 255, 0.25)',
} as const;

// ============ 尺寸 ============
export const SIZES = {
  /** 进度条高度 */
  PROGRESS_HEIGHT: 4,
  /** 进度条拖动时高度 */
  PROGRESS_HEIGHT_ACTIVE: 6,
  /** 进度条滑块大小 */
  THUMB_SIZE: 14,
  /** 播放按钮大小 */
  PLAY_BUTTON_SIZE: 80,
  /** 控制按钮大小 */
  CONTROL_BUTTON_SIZE: 64,
  /** 顶部按钮大小 */
  TOP_BUTTON_SIZE: 40,
  /** 圆角 */
  BORDER_RADIUS: {
    SMALL: 4,
    MEDIUM: 8,
    LARGE: 16,
    XLARGE: 24,
  },
} as const;

// ============ 时间 ============
export const TIMING = {
  /** 控件自动隐藏延迟 (ms) */
  CONTROLS_HIDE_DELAY: 3000,
  /** 动画持续时间 (ms) */
  ANIMATION_DURATION: 200,
  /** 进度更新间隔 (ms) - 降低更新频率减少 JS 线程压力 */
  PROGRESS_UPDATE_INTERVAL: 500,
  /** 手势指示器显示时间 (ms) */
  GESTURE_INDICATOR_DURATION: 800,
} as const;

// ============ 手势 ============
export const GESTURE = {
  /** 垂直手势触发阈值 */
  VERTICAL_THRESHOLD: 30,
  /** 水平手势触发阈值 */
  HORIZONTAL_THRESHOLD: 50,
  /** 音量/亮度调节灵敏度 (越大越不灵敏，需要滑动更长距离) */
  VOLUME_SENSITIVITY: 300,
  /** 快进灵敏度 (像素/秒) */
  SEEK_SENSITIVITY: 15,
  /** 双击快进/快退秒数 */
  DOUBLE_TAP_SEEK: 10,
} as const;

// ============ 默认值 ============
export const DEFAULTS = {
  /** 默认音量 */
  VOLUME: 1,
  /** 默认亮度 */
  BRIGHTNESS: 1,
  /** 最小亮度 */
  MIN_BRIGHTNESS: 0.05,
  /** 最大亮度 */
  MAX_BRIGHTNESS: 1,
  /** 默认画质 */
  QUALITY: 80,
} as const;
