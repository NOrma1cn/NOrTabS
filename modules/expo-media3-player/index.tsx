import { requireNativeViewManager } from 'expo-modules-core';
import * as React from 'react';
import { ViewStyle, StyleProp } from 'react-native';

// 类型定义
export interface VideoSource {
  uri: string;
  headers?: Record<string, string>;
  type?: 'mp4' | 'hls' | 'dash';
  width?: number;
  height?: number;
  backupUrls?: string[];
}

export interface AudioSource {
  uri: string;
  headers?: Record<string, string>;
  backupUrls?: string[];
}

export interface DanmakuItem {
  time: number;    // 秒
  text: string;
  color: string;
  mode: number;    // 1=滚动, 4=底部, 5=顶部
  size: number;
}

export interface OnLoadData {
  duration: number;
  currentPosition: number;
  naturalSize: {
    width: number;
    height: number;
  };
}

export interface OnProgressData {
  currentTime: number;
  duration: number;
  playableDuration: number;
}

export interface OnBufferData {
  isBuffering: boolean;
}

export interface OnErrorData {
  error: {
    code: number;
    message: string;
    cause?: string;
  };
}

export interface OnSeekData {
  currentTime: number;
  seekTime: number;
}

export interface OnPlaybackStateChangedData {
  state: 'idle' | 'buffering' | 'ready' | 'ended' | 'playing' | 'paused';
  isPlaying?: boolean;
}

export type ResizeMode = 'contain' | 'cover' | 'stretch';
export type SurfaceType = 'default' | 'surface' | 'texture';

export interface SubtitleLine {
  from: number;
  to: number;
  content: string;
}

export interface Media3PlayerProps {
  // 视频源
  source?: VideoSource | null;

  // 独立音频源（用于 DASH 分离音视频）
  audioSource?: AudioSource;

  // 媒体信息（通知/锁屏展示）
  mediaTitle?: string;
  mediaArtist?: string;
  mediaArtwork?: string;

  // 偏好画质 (qn)
  preferredQuality?: number;

  // 播放控制
  paused?: boolean;
  volume?: number;
  muted?: boolean;
  repeat?: boolean;
  rate?: number;

  // 显示
  resizeMode?: ResizeMode;
  surfaceType?: SurfaceType;
  style?: StyleProp<ViewStyle>;

  // 弹幕
  danmakus?: DanmakuItem[];
  showDanmaku?: boolean;
  danmakuOpacity?: number;
  danmakuScale?: number;
  danmakuArea?: number;
  danmakuSpeed?: number;
  danmakuDensity?: number;
  danmakuBlockScroll?: boolean;
  danmakuBlockTop?: boolean;
  danmakuBlockBottom?: boolean;
  danmakuBlockColor?: boolean;
  danmakuAnimating?: boolean; // 全屏动画期间隐藏弹幕

  // 字幕
  subtitles?: SubtitleLine[];
  showSubtitle?: boolean;
  subtitleScale?: number;
  subtitlePosition?: string;
  subtitleMaxWidth?: number;
  subtitleFontWeight?: number;
  subtitleAnimating?: boolean; // 全屏动画期间隐藏字幕

  // 辉光
  glowEnabled?: boolean; // 是否启用辉光颜色采样

  // 事件回调
  onLoad?: (data: OnLoadData) => void;
  onLoadStart?: (data: { uri: string }) => void;
  onProgress?: (data: OnProgressData) => void;
  onBuffer?: (data: OnBufferData) => void;
  onEnd?: (data: { didJustFinish: boolean }) => void;
  onError?: (data: OnErrorData) => void;
  onSeek?: (data: OnSeekData) => void;
  onPlaybackStateChanged?: (data: OnPlaybackStateChangedData) => void;
  onGlowColors?: (data: { colors: number[][] }) => void; // 辉光颜色回调
}

export interface Media3PlayerRef {
  seekTo: (positionMs: number) => Promise<void>;
  getCurrentPosition: () => Promise<number>;
  getDuration: () => Promise<number>;
  release: () => Promise<void>;
}

// 获取原生视图
const NativeView = requireNativeViewManager('ExpoMedia3Player');

// React 组件
export const Media3Player = React.forwardRef<Media3PlayerRef, Media3PlayerProps>(
  (props, ref) => {
    const nativeRef = React.useRef<any>(null);

    // 暴露 ref 方法
    React.useImperativeHandle(ref, () => ({
      seekTo: async (positionMs: number) => {
        if (nativeRef.current) {
          await nativeRef.current.seekTo(positionMs);
        }
      },
      getCurrentPosition: async () => {
        if (nativeRef.current) {
          return await nativeRef.current.getCurrentPosition();
        }
        return 0;
      },
      getDuration: async () => {
        if (nativeRef.current) {
          return await nativeRef.current.getDuration();
        }
        return 0;
      },
      release: async () => {
        if (nativeRef.current) {
          await nativeRef.current.release();
        }
      },
    }));

    const {
      source,
      audioSource,
      mediaTitle,
      mediaArtist,
      mediaArtwork,
      paused = false,
      volume = 1,
      muted = false,
      repeat = false,
      rate = 1,
      resizeMode = 'contain',
      surfaceType = 'default',
      style,
      danmakus = [],
      showDanmaku = true,
      danmakuOpacity = 1,
      danmakuScale = 1,
      danmakuArea = 1,
      danmakuSpeed = 1,
      danmakuDensity = 3,
      danmakuBlockScroll = false,
      danmakuBlockTop = false,
      danmakuBlockBottom = false,
      danmakuBlockColor = false,
      danmakuAnimating = false,
      subtitles = [],
      showSubtitle = false,
      subtitleScale = 1,
      subtitlePosition = 'bottom',
      subtitleMaxWidth = 90,
      subtitleAnimating = false,
      glowEnabled = false,
      onLoad,
      onLoadStart,
      onProgress,
      onBuffer,
      onEnd,
      onError,
      onSeek,
      onPlaybackStateChanged,
      onGlowColors,
    } = props;

    // 构建传递给原生层的完整 source
    const nativeSource = React.useMemo(() => {
      const uri = source?.uri?.trim();
      if (!uri) return null;

      const baseSource: any = {
        uri,
        headers: source?.headers || {},
      };

      // 透传额外信息给原生层（用于首帧比例修复/失败重试等）
      if (source?.type) baseSource.type = source.type;
      if (typeof source?.width === 'number') baseSource.width = source.width;
      if (typeof source?.height === 'number') baseSource.height = source.height;
      if (Array.isArray((source as any)?.backupUrls)) {
        baseSource.backupUrls = (source as any)?.backupUrls;
      }

      // 添加独立音频信息
      if (audioSource) {
        baseSource.audioUrl = audioSource.uri;
        baseSource.audioHeaders = audioSource.headers || {};
        baseSource.audioBackupUrls = audioSource.backupUrls || [];
      }

      // 透传 DASH 数据（多轨道模式）
      if ((source as any)?.dashData) {
        baseSource.dashData = (source as any).dashData;
      }

      return baseSource;
    }, [source, audioSource]);

    return (
      <NativeView
        ref={nativeRef}
        source={nativeSource ?? undefined}
        mediaTitle={mediaTitle}
        mediaArtist={mediaArtist}
        mediaArtwork={mediaArtwork}
        paused={paused}
        volume={volume}
        muted={muted}
        repeat={repeat}
        rate={rate}
        resizeMode={resizeMode}
        surfaceType={surfaceType}
        style={style}
        danmakus={danmakus}
        showDanmaku={showDanmaku}
        danmakuOpacity={danmakuOpacity}
        danmakuScale={danmakuScale}
        danmakuArea={danmakuArea}
        danmakuSpeed={danmakuSpeed}
        danmakuDensity={danmakuDensity}
        danmakuBlockScroll={danmakuBlockScroll}
        danmakuBlockTop={danmakuBlockTop}
        danmakuBlockBottom={danmakuBlockBottom}
        danmakuBlockColor={danmakuBlockColor}
        danmakuAnimating={danmakuAnimating}
        subtitles={subtitles}
        showSubtitle={showSubtitle}
        subtitleScale={subtitleScale}
        subtitlePosition={subtitlePosition}
        subtitleMaxWidth={subtitleMaxWidth}
        subtitleAnimating={subtitleAnimating}
        glowEnabled={glowEnabled}
        onLoad={onLoad}
        onLoadStart={onLoadStart}
        onProgress={onProgress}
        onBuffer={onBuffer}
        onEnd={onEnd}
        onError={onError}
        onSeek={onSeek}
        onPlaybackStateChanged={onPlaybackStateChanged}
        onGlowColors={onGlowColors}
      />
    );
  }
);

Media3Player.displayName = 'Media3Player';

export default Media3Player;
