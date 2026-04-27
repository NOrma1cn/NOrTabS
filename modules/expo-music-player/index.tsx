import { requireNativeViewManager } from 'expo-modules-core';
import * as React from 'react';
import { ViewStyle, StyleProp } from 'react-native';

export interface MusicComment {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  like?: number;
  time?: string;
}

export interface MusicRating {
  average?: number;
  count?: number;
  hottestReply?: string;
  aiCriticism?: string;
}

export interface MusicTrack {
  audioUrl: string;
  coverUrl?: string;
  title?: string;
  artist?: string;
  aid?: number;
  cid?: number;
}

export interface MusicPlayerProps {
  audioUrl?: string;
  coverUrl?: string;
  title?: string;
  artist?: string;
  isPlaying?: boolean;
  currentTime?: number;
  duration?: number;
  rate?: number;
  volume?: number;
  playlist?: MusicTrack[];
  currentIndex?: number;
  comments?: MusicComment[];
  rating?: MusicRating;
  showComments?: boolean;
  style?: StyleProp<ViewStyle>;
  onPlay?: () => void;
  onPause?: () => void;
  onSeek?: (position: number) => void;
  onProgress?: (currentTime: number, duration: number) => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
  onTimeUpdate?: (currentTime: number) => void;
}

export interface MusicPlayerRef {
  seekTo: (positionMs: number) => void;
  getCurrentPosition: () => number;
  getDuration: () => number;
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  release: () => void;
}

// 获取原生视图
const NativeView = requireNativeViewManager('ExpoMusicPlayer');

// React 组件
export const MusicPlayer = React.forwardRef<MusicPlayerRef, MusicPlayerProps>(
  (props, ref) => {
    const nativeRef = React.useRef<any>(null);

    // 暴露 ref 方法
    React.useImperativeHandle(ref, () => ({
      seekTo: async (positionMs: number) => {
        if (nativeRef.current) {
          nativeRef.current.seekTo(positionMs);
        }
      },
      getCurrentPosition: () => {
        if (nativeRef.current) {
          return nativeRef.current.getCurrentPosition();
        }
        return 0;
      },
      getDuration: () => {
        if (nativeRef.current) {
          return nativeRef.current.getDuration();
        }
        return 0;
      },
      play: () => {
        if (nativeRef.current) {
          nativeRef.current.play();
        }
      },
      pause: () => {
        if (nativeRef.current) {
          nativeRef.current.pause();
        }
      },
      next: () => {
        if (nativeRef.current) {
          nativeRef.current.next();
        }
      },
      previous: () => {
        if (nativeRef.current) {
          nativeRef.current.previous();
        }
      },
      release: () => {
        if (nativeRef.current) {
          nativeRef.current.release();
        }
      },
    }));

    const {
      audioUrl,
      coverUrl,
      title,
      artist,
      isPlaying,
      currentTime,
      duration,
      rate,
      volume,
      playlist,
      currentIndex,
      comments,
      rating,
      showComments,
      style,
      onPlay,
      onPause,
      onSeek,
      onProgress,
      onEnd,
      onError,
      onTimeUpdate,
    } = props;

    return (
      <NativeView
        ref={nativeRef}
        style={style}
        audioUrl={audioUrl}
        coverUrl={coverUrl}
        title={title}
        artist={artist}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        rate={rate}
        volume={volume}
        playlist={playlist}
        currentIndex={currentIndex}
        comments={comments}
        rating={rating}
        showComments={showComments}
        onPlay={onPlay}
        onPause={onPause}
        onSeek={onSeek}
        onProgress={onProgress}
        onEnd={onEnd}
        onError={onError}
        onTimeUpdate={onTimeUpdate}
      />
    );
  }
);

MusicPlayer.displayName = 'MusicPlayer';

export default MusicPlayer;
