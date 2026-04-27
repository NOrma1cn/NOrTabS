import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import type { VideoCard } from '../types/video';

export type GlobalPlayerStatus = 'idle' | 'mini' | 'expanded';

type GlobalPlayerState = {
  status: GlobalPlayerStatus;
  currentVideo: VideoCard | null;
  
  // Animation value: 0 = mini (collapsed), 1 = expanded (full page)
  expansionAnim: SharedValue<number>;
};

type GlobalPlayerActions = {
  openVideo: (video: VideoCard) => void;
  expand: () => void;
  collapse: () => void;
  close: () => void;
};

const GlobalPlayerStateContext = createContext<GlobalPlayerState | null>(null);
const GlobalPlayerActionsContext = createContext<GlobalPlayerActions | null>(null);

const ANIM_CONFIG = {
  duration: 400,
  easing: Easing.bezier(0.25, 0.1, 0.25, 1),
};

export function GlobalPlayerProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<GlobalPlayerStatus>('idle');
  const [currentVideo, setCurrentVideo] = useState<VideoCard | null>(null);
  
  // 0 = mini, 1 = expanded
  // We initialize to 0 so it expands from bottom-right if we want, 
  // but usually when opening a new video we might want instant appearance or slide up.
  // For now, let's assume it animates from mini position or we handle initial render specifically.
  const expansionAnim = useSharedValue(0);

  const expand = useCallback(() => {
    setStatus('expanded');
    expansionAnim.value = withTiming(1, ANIM_CONFIG);
  }, [expansionAnim]);

  const collapse = useCallback(() => {
    setStatus('mini');
    expansionAnim.value = withTiming(0, ANIM_CONFIG);
  }, [expansionAnim]);

  const openVideo = useCallback((video: VideoCard) => {
    // If it's the same video, just expand
    // (You might want a stricter check, e.g. bvid/aid, but object ref is a fast first check)
    if (currentVideo && (currentVideo.bvid === video.bvid || (video.aid && currentVideo.aid === video.aid))) {
      expand();
      return;
    }

    setCurrentVideo(video);
    setStatus('expanded');
    // Do NOT force expansionAnim back to 0 here.
    // When switching videos while already expanded, resetting to 0 causes a visible "mini flash".
    // For idle/mini states expansionAnim is already near 0, so this still animates correctly.
    expansionAnim.value = withTiming(1, ANIM_CONFIG);
  }, [currentVideo, expand, expansionAnim]);

  const close = useCallback(() => {
    // 关键：仅修改状态，不清除视频数据
    // 这能防止在关闭动画期间，子组件因失去数据而重组导致的 Fabric 崩溃
    setStatus('idle');
    expansionAnim.value = 0;
  }, [expansionAnim]);

  const stateValue = useMemo<GlobalPlayerState>(() => {
    return { status, currentVideo, expansionAnim };
  }, [status, currentVideo, expansionAnim]);

  const actionsValue = useMemo<GlobalPlayerActions>(() => {
    return { openVideo, expand, collapse, close };
  }, [openVideo, expand, collapse, close]);

  return (
    <GlobalPlayerStateContext.Provider value={stateValue}>
      <GlobalPlayerActionsContext.Provider value={actionsValue}>
        {children}
      </GlobalPlayerActionsContext.Provider>
    </GlobalPlayerStateContext.Provider>
  );
}

export function useGlobalPlayerState(): GlobalPlayerState {
  const ctx = useContext(GlobalPlayerStateContext);
  if (!ctx) throw new Error('useGlobalPlayerState must be used within a GlobalPlayerProvider');
  return ctx;
}

export function useGlobalPlayerActions(): GlobalPlayerActions {
  const ctx = useContext(GlobalPlayerActionsContext);
  if (!ctx) throw new Error('useGlobalPlayerActions must be used within a GlobalPlayerProvider');
  return ctx;
}

// Back-compat convenience hook (will re-render when state changes).
export function useGlobalPlayer(): GlobalPlayerState & GlobalPlayerActions {
  const state = useGlobalPlayerState();
  const actions = useGlobalPlayerActions();
  return { ...state, ...actions };
}
