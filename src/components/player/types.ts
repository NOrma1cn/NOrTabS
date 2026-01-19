/**
 * NativePlayer 类型定义
 */

import type { SharedValue } from 'react-native-reanimated';

// ============ 弹幕类型 ============
export interface DanmakuItem {
  time: number;    // 秒
  text: string;
  color: string;
  mode: number;    // 1=滚动, 4=底部, 5=顶部
  size: number;
}

// ============ 画质选项 ============
export interface QualityOption {
  qn: number;
  text: string;
  tag?: string;      // 'VIP' | 'LOGIN' | 'HQ'
  disabled?: boolean;
}

// ============ 字幕类型 ============
export interface SubtitleData {
  from: number;      // 开始时间（秒）
  to: number;        // 结束时间（秒）
  content: string;   // 字幕内容
}

export type SubtitlePosition = 'bottom' | 'top' | 'bottom-left' | 'top-left';

// ============ 视频源 ============
export interface VideoSource {
  uri?: string;
  type?: 'mp4' | 'hls' | 'dash';
  headers?: Record<string, string>;
  backupUrls?: string[];  // 备用 URL 列表
  audioUrl?: string;      // DASH 音频轨道（已废弃，使用 audioSource）
}

// ============ 音频源 ============
export interface AudioSource {
  uri: string;           // 音频 URL
  headers?: Record<string, string>;
  backupUrls?: string[]; // 备用音频 URL
}

// ============ 播放器状态 ============
export interface PlayerState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  buffering: boolean;
  volume: number;
  brightness: number;
  showControls: boolean;
  showDanmaku: boolean;
  showSubtitle: boolean;
  isFullscreen: boolean;
  isSeeking: boolean;
}

// ============ 手势类型 ============
export type GestureType = 'volume' | 'brightness' | 'seek' | null;

export interface GestureState {
  type: GestureType;
  value: number;
  seekDelta: number;
}

// ============ 组件 Props ============
export interface NativePlayerProps {
  /** 视频源 */
  source: VideoSource;
  /** 独立音频源（用于 DASH 分离音视频播放） */
  audioSource?: AudioSource;
  /** 视频标题 */
  title?: string;
  /** 弹幕列表 */
  danmakus?: DanmakuItem[];
  /** 是否显示弹幕 */
  showDanmaku?: boolean;
  /** 字幕数据 */
  subtitleData?: SubtitleData[];
  /** 是否有字幕可用（用于显示字幕按钮） */
  hasSubtitle?: boolean;
  /** 是否显示字幕 */
  showSubtitle?: boolean;
  /** 字幕缩放倍数 */
  subtitleScale?: number;
  /** 字幕位置 */
  subtitlePosition?: SubtitlePosition;
  /** 字幕最大宽度百分比 */
  subtitleMaxWidth?: number;
  /** 画质选项 */
  qualityOptions?: QualityOption[];
  /** 当前画质 */
  currentQuality?: number;
  /** 初始播放位置（秒） */
  initialPosition?: number;
  /** 是否自动播放 */
  autoPlay?: boolean;
  /** UI 层逆向缩放样式（用于全屏动画时保持 UI 不变形） */
  uiInverseStyle?: any;
  /** 是否显示播放器 UI（动画期间隐藏） */
  showPlayerUI?: boolean;
  /** 是否正在执行动画（动画期间跳过状态更新） */
  isAnimating?: boolean;
  /** 是否启用辉光颜色采样 */
  glowEnabled?: boolean;
  /** 播放器容器宽度（用于进度条计算） */
  containerWidth?: number;
  /** 是否全屏模式 */
  isFullscreen?: boolean;
  /** 播放器就绪回调 */
  onReady?: () => void;
  /** 播放进度回调 */
  onProgress?: (time: number, duration: number) => void;
  /** 播放结束回调 */
  onEnd?: () => void;
  /** 画质切换回调 */
  onQualityChange?: (qn: number) => void;
  /** 全屏切换回调 */
  onFullscreenChange?: (isFullscreen: boolean) => void;
  /** 字幕开关切换回调 */
  onToggleSubtitle?: (show: boolean) => void;
  /** 侧边栏开关切换回调 */
  onToggleSidebar?: () => void;
  /** 错误回调 */
  onError?: (error: any) => void;
  /** 辉光颜色回调 */
  onGlowColors?: (data: any) => void;
  /** 下一P回调 */
  onNextEpisode?: () => void;
  /** 倍速变化回调 */
  onSpeedChange?: (speed: number) => void;
  /** 收缩到小窗模式回调 */
  onCollapseToPip?: () => void;
}

// ============ Ref 接口 ============
export interface NativePlayerRef {
  play: () => void;
  pause: () => void;
  seek: (time: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  isPlaying: () => boolean;
  setVolume: (volume: number) => void;
}

// ============ 控制栏 Props ============
export interface PlayerControlsProps {
  state: PlayerState;
  qualityOptions: QualityOption[];
  currentQuality: number;
  containerWidth: number;
  hasSubtitle?: boolean;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onSeekStart: () => void;
  onSeekEnd: () => void;
  onQualityChange: (qn: number) => void;
  onToggleDanmaku: () => void;
  onToggleSubtitle?: () => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  onResetHideTimer?: () => void;
}

// ============ 进度条 Props ============
export interface ProgressBarProps {
  currentTime: number;
  duration: number;
  containerWidth: number;
  isSeeking: boolean;
  seekValue: number;
  onSeekStart: () => void;
  onSeekUpdate: (time: number) => void;
  onSeekEnd: (time: number) => void;
}

// ============ 画质面板 Props ============
export interface QualityPanelProps {
  options: QualityOption[];
  currentQuality: number;
  onSelect: (qn: number) => void;
  onClose: () => void;
}

// ============ 手势指示器 Props ============
export interface GestureIndicatorProps {
  type: GestureType;
  value: number;
  seekDelta?: number;
  visible: boolean;
}

// ============ 迷你进度条 Props ============
export interface MiniProgressProps {
  progress: number;
  visible: boolean;
}
