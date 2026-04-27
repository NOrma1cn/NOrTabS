declare module 'expo-music-player' {
  import { View, ViewProps, ForwardRefExoticComponent } from 'react-native';

  interface MusicComment {
    id: number;
    uname: string;
    avatar?: string;
    message: string;
    like?: number;
    time?: string;
  }

  interface MusicRating {
    average?: number;
    count?: number;
    hottestReply?: string;
    aiCriticism?: string;
  }

  interface MusicTrack {
    audioUrl: string;
    coverUrl?: string;
    title?: string;
    artist?: string;
    aid?: number;
    cid?: number;
  }

  interface MusicPlayerProps extends ViewProps {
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
    onPlay?: () => void;
    onPause?: () => void;
    onSeek?: (position: number) => void;
    onProgress?: (currentTime: number, duration: number) => void;
    onEnd?: () => void;
    onError?: (error: string) => void;
    onTimeUpdate?: (currentTime: number) => void;
  }

  const MusicPlayer: ForwardRefExoticComponent<MusicPlayerProps & React.RefAttributes<View>>;
  const NativeView: typeof MusicPlayer;

  export { MusicPlayer, NativeView };
  export default MusicPlayer;
}
