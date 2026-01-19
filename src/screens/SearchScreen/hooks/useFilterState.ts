import { useState, useCallback, useTransition } from 'react';

export type FilterTab = 'video' | 'bangumi' | 'ft' | 'live' | 'article' | 'user';

export type VideoOrder = 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
export type VideoDuration = 0 | 1 | 2 | 3 | 4;
export type VideoTid = 0 | 1 | 4 | 36 | 188;

export interface UseFilterStateReturn {
  activeTab: FilterTab;
  setActiveTab: (tab: FilterTab) => void;
  videoOrder: VideoOrder;
  setVideoOrder: (order: VideoOrder) => void;
  videoDuration: VideoDuration;
  setVideoDuration: (duration: VideoDuration) => void;
  videoTid: VideoTid;
  setVideoTid: (tid: VideoTid) => void;
}

export const useFilterState = (): UseFilterStateReturn => {
  const [, startTransition] = useTransition();
  const [activeTab, setActiveTabRaw] = useState<FilterTab>('video');
  const [videoOrder, setVideoOrder] = useState<VideoOrder>('totalrank');
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(0);
  const [videoTid, setVideoTid] = useState<VideoTid>(0);

  const setActiveTab = useCallback((tab: FilterTab) => {
    startTransition(() => {
      setActiveTabRaw(tab);
    });
  }, []);

  return {
    activeTab,
    setActiveTab,
    videoOrder,
    setVideoOrder,
    videoDuration,
    setVideoDuration,
    videoTid,
    setVideoTid,
  };
};
