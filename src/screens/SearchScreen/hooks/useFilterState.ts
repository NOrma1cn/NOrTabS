import { useState, useCallback, useTransition } from 'react';

export type FilterTab = 'video' | 'bangumi' | 'ft' | 'live' | 'article' | 'user';

// 视频筛选
export type VideoOrder = 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
export type VideoDuration = 0 | 1 | 2 | 3 | 4;
export type VideoTid = 0 | 1 | 4 | 36 | 188;

// 用户筛选
export type UserOrder = '' | 'fans' | 'level';
export type UserOrderSort = 0 | 1; // 0=由高到低, 1=由低到高
export type UserType = 0 | 1 | 2 | 3; // 0=全部, 1=up主, 2=普通用户, 3=认证用户

// 直播筛选
export type LiveOrder = 'online' | 'live_time';

// 专栏筛选
export type ArticleOrder = 'totalrank' | 'click' | 'pubdate' | 'attention' | 'stow' | 'scores';
export type ArticleCategory = 0 | 1 | 2 | 3 | 16 | 17 | 28 | 29;

export interface UseFilterStateReturn {
  activeTab: FilterTab;
  setActiveTab: (tab: FilterTab) => void;
  // 视频筛选
  videoOrder: VideoOrder;
  setVideoOrder: (order: VideoOrder) => void;
  videoDuration: VideoDuration;
  setVideoDuration: (duration: VideoDuration) => void;
  videoTid: VideoTid;
  setVideoTid: (tid: VideoTid) => void;
  // 用户筛选
  userOrder: UserOrder;
  setUserOrder: (order: UserOrder) => void;
  userOrderSort: UserOrderSort;
  setUserOrderSort: (sort: UserOrderSort) => void;
  userType: UserType;
  setUserType: (type: UserType) => void;
  // 直播筛选
  liveOrder: LiveOrder;
  setLiveOrder: (order: LiveOrder) => void;
  // 专栏筛选
  articleOrder: ArticleOrder;
  setArticleOrder: (order: ArticleOrder) => void;
  articleCategory: ArticleCategory;
  setArticleCategory: (category: ArticleCategory) => void;
}

export const useFilterState = (): UseFilterStateReturn => {
  const [, startTransition] = useTransition();
  const [activeTab, setActiveTabRaw] = useState<FilterTab>('video');

  // 视频筛选
  const [videoOrder, setVideoOrder] = useState<VideoOrder>('totalrank');
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(0);
  const [videoTid, setVideoTid] = useState<VideoTid>(0);

  // 用户筛选
  const [userOrder, setUserOrder] = useState<UserOrder>('');
  const [userOrderSort, setUserOrderSort] = useState<UserOrderSort>(0);
  const [userType, setUserType] = useState<UserType>(0);

  // 直播筛选
  const [liveOrder, setLiveOrder] = useState<LiveOrder>('online');

  // 专栏筛选
  const [articleOrder, setArticleOrder] = useState<ArticleOrder>('totalrank');
  const [articleCategory, setArticleCategory] = useState<ArticleCategory>(0);

  const setActiveTab = useCallback((tab: FilterTab) => {
    startTransition(() => {
      setActiveTabRaw(tab);
    });
  }, []);

  return {
    activeTab,
    setActiveTab,
    // 视频
    videoOrder,
    setVideoOrder,
    videoDuration,
    setVideoDuration,
    videoTid,
    setVideoTid,
    // 用户
    userOrder,
    setUserOrder,
    userOrderSort,
    setUserOrderSort,
    userType,
    setUserType,
    // 直播
    liveOrder,
    setLiveOrder,
    // 专栏
    articleOrder,
    setArticleOrder,
    articleCategory,
    setArticleCategory,
  };
};
