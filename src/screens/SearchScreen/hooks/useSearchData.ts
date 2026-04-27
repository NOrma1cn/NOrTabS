import { useState, useCallback, useEffect, useRef } from 'react';
import { Keyboard, InteractionManager } from 'react-native';
import { searchByType, searchVideos, getSearchHotwords, getSearchDefault } from '../../../api/bilibili';
import { VideoCard } from '../../../types/video';
import { useCachedSearchData, useSearchHistory } from '../../../context/PreloadCacheContext';
import type {
  FilterTab,
  VideoOrder,
  VideoDuration,
  VideoTid,
  UserOrder,
  UserOrderSort,
  UserType,
  LiveOrder,
  ArticleOrder,
  ArticleCategory,
} from './useFilterState';

type HotSearchItem = any;
type DefaultSearch = any;

export type TopPick = { kind: 'bangumi' | 'ft' | 'user' | 'video'; payload: any } | null;

export interface UseSearchDataParams {
  activeTab: FilterTab;
  // 视频筛选
  videoOrder: VideoOrder;
  videoDuration: VideoDuration;
  videoTid: VideoTid;
  // 用户筛选
  userOrder: UserOrder;
  userOrderSort: UserOrderSort;
  userType: UserType;
  // 直播筛选
  liveOrder: LiveOrder;
  // 专栏筛选
  articleOrder: ArticleOrder;
  articleCategory: ArticleCategory;
}

export interface UseSearchDataReturn {
  keyword: string;
  setKeyword: (keyword: string) => void;
  searchedKeyword: string;
  videos: VideoCard[];
  bangumiResults: any[];
  ftResults: any[];
  articleResults: any[];
  userResults: any[];
  liveResults: any[];
  topPick: TopPick;
  loading: boolean;
  hotSearchList: HotSearchItem[];
  defaultSearch: DefaultSearch | null;
  handleSubmit: () => Promise<void>;
  searchWithKeyword: (keyword: string) => Promise<void>;
  handleLoadMore: () => Promise<void>;
  clearSearch: () => void;
  loadingMore: boolean;
}

export const useSearchData = ({
  activeTab,
  videoOrder,
  videoDuration,
  videoTid,
  userOrder,
  userOrderSort,
  userType,
  liveOrder,
  articleOrder,
  articleCategory,
}: UseSearchDataParams): UseSearchDataReturn => {
  const { hotwords: cachedHotwords, defaultSearch: cachedDefault, isCached } = useCachedSearchData();
  const { addSearchHistory } = useSearchHistory();

  const [keyword, setKeyword] = useState('');
  const [searchedKeyword, setSearchedKeyword] = useState('');
  const [videos, setVideos] = useState<VideoCard[]>([]);
  const [bangumiResults, setBangumiResults] = useState<any[]>([]);
  const [ftResults, setFtResults] = useState<any[]>([]);
  const [articleResults, setArticleResults] = useState<any[]>([]);
  const [userResults, setUserResults] = useState<any[]>([]);
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [topPick, setTopPick] = useState<TopPick>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hotSearchList, setHotSearchList] = useState<HotSearchItem[]>([]);
  const [defaultSearch, setDefaultSearch] = useState<DefaultSearch | null>(null);

  const [pages, setPages] = useState<Record<FilterTab, number>>({
    video: 1,
    bangumi: 1,
    ft: 1,
    article: 1,
    user: 1,
    live: 1,
  });
  const [hasMore, setHasMore] = useState<Record<FilterTab, boolean>>({
    video: true,
    bangumi: true,
    ft: true,
    article: true,
    user: true,
    live: true,
  });

  useEffect(() => {
    if (isCached && cachedHotwords && cachedDefault) {
      setHotSearchList(cachedHotwords);
      setDefaultSearch(cachedDefault);
      return;
    }

    const task = InteractionManager.runAfterInteractions(() => {
      const loadInitialData = async () => {
        try {
          const [hotwords, defaultSearchData] = await Promise.all([
            getSearchHotwords(10),
            getSearchDefault(),
          ]);
          setHotSearchList(hotwords);
          setDefaultSearch(defaultSearchData);
        } catch (e) {
          console.warn('[SearchScreen] 加载初始数据失败:', e);
        }
      };
      loadInitialData();
    });
    return () => task.cancel();
  }, [isCached, cachedHotwords, cachedDefault]);

  const loadResults = useCallback(async (value: string) => {
    setPages({
      video: 1,
      bangumi: 1,
      ft: 1,
      article: 1,
      user: 1,
      live: 1,
    });
    setHasMore({
      video: true,
      bangumi: true,
      ft: true,
      article: true,
      user: true,
      live: true,
    });

    // 并行请求所有类型的数据
    const allSearches = await Promise.allSettled([
      searchVideos(value, {
        order: videoOrder,
        duration: videoDuration,
        tids: videoTid > 0 ? videoTid : undefined,
        page: 1,
      }),
      searchByType<any>(value, { searchType: 'media_bangumi', page: 1 }),
      searchByType<any>(value, { searchType: 'media_ft', page: 1 }),
      searchByType<any>(value, {
        searchType: 'article',
        page: 1,
        order: articleOrder,
        category_id: articleCategory > 0 ? articleCategory : undefined,
      }),
      searchByType<any>(value, {
        searchType: 'bili_user',
        page: 1,
        order: userOrder || undefined,
        order_sort: userOrderSort,
        user_type: userType > 0 ? userType : undefined,
      }),
      searchByType<any>(value, {
        searchType: 'live_room',
        page: 1,
        order: liveOrder,
      }),
    ]);

    const videoCards = allSearches[0].status === 'fulfilled' ? allSearches[0].value : [];
    const bangumi = allSearches[1].status === 'fulfilled' ? allSearches[1].value : [];
    const ft = allSearches[2].status === 'fulfilled' ? allSearches[2].value : [];
    const articles = allSearches[3].status === 'fulfilled' ? allSearches[3].value : [];
    const users = allSearches[4].status === 'fulfilled' ? allSearches[4].value : [];
    const lives = allSearches[5].status === 'fulfilled' ? allSearches[5].value : [];

    // 立即更新所有结果
    setVideos(Array.isArray(videoCards) ? videoCards : []);
    setBangumiResults(Array.isArray(bangumi) ? bangumi : []);
    setFtResults(Array.isArray(ft) ? ft : []);
    setArticleResults(Array.isArray(articles) ? articles : []);
    setUserResults(Array.isArray(users) ? users : []);
    setLiveResults(Array.isArray(lives) ? lives : []);

    // 立即设置 topPick
    const pick =
      (Array.isArray(bangumi) && bangumi.length ? { kind: 'bangumi' as const, payload: bangumi[0] } : null) ||
      (Array.isArray(ft) && ft.length ? { kind: 'ft' as const, payload: ft[0] } : null) ||
      (Array.isArray(users) && users.length ? { kind: 'user' as const, payload: users[0] } : null);
    setTopPick(pick);

    setLoading(false);
  }, [videoOrder, videoDuration, videoTid, userOrder, userOrderSort, userType, liveOrder, articleOrder, articleCategory]);

  // 监听当前 tab 对应的筛选条件变化，自动重新搜索
  const filterDepsRef = useRef({
    videoOrder, videoDuration, videoTid,
    userOrder, userOrderSort, userType,
    liveOrder,
    articleOrder, articleCategory,
  });

  useEffect(() => {
    // 没有搜索关键词时不触发
    if (!searchedKeyword) return;

    const prev = filterDepsRef.current;
    let shouldRefresh = false;

    // 根据当前 tab 检查对应的筛选条件是否变化
    if (activeTab === 'video') {
      if (prev.videoOrder !== videoOrder || prev.videoDuration !== videoDuration || prev.videoTid !== videoTid) {
        shouldRefresh = true;
      }
    } else if (activeTab === 'user') {
      if (prev.userOrder !== userOrder || prev.userOrderSort !== userOrderSort || prev.userType !== userType) {
        shouldRefresh = true;
      }
    } else if (activeTab === 'live') {
      if (prev.liveOrder !== liveOrder) {
        shouldRefresh = true;
      }
    } else if (activeTab === 'article') {
      if (prev.articleOrder !== articleOrder || prev.articleCategory !== articleCategory) {
        shouldRefresh = true;
      }
    }

    // 更新 ref
    filterDepsRef.current = {
      videoOrder, videoDuration, videoTid,
      userOrder, userOrderSort, userType,
      liveOrder,
      articleOrder, articleCategory,
    };

    if (shouldRefresh) {
      setLoading(true);
      loadResults(searchedKeyword).catch(() => setLoading(false));
    }
  }, [activeTab, searchedKeyword, videoOrder, videoDuration, videoTid, userOrder, userOrderSort, userType, liveOrder, articleOrder, articleCategory, loadResults]);

  const handleSubmit = useCallback(async () => {
    let value = keyword.trim();
    if (!value && defaultSearch?.show_name) {
      value = defaultSearch.show_name;
      setKeyword(value);
    }
    if (!value) return;

    setSearchedKeyword(value);
    setLoading(true);
    setTopPick(null);
    Keyboard.dismiss();

    try {
      await loadResults(value);
      addSearchHistory(value);
    } catch (e) {
      console.warn('search error', e);
      setLoading(false);
    }
  }, [keyword, defaultSearch, loadResults, addSearchHistory]);

  const searchWithKeyword = useCallback(async (searchKeyword: string) => {
    const value = searchKeyword.trim();
    if (!value) return;

    setKeyword(value);
    setSearchedKeyword(value);
    setLoading(true);
    setTopPick(null);
    Keyboard.dismiss();

    try {
      await loadResults(value);
      addSearchHistory(value);
    } catch (e) {
      console.warn('search error', e);
      setLoading(false);
    }
  }, [loadResults, addSearchHistory]);

  const handleLoadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore[activeTab] || !searchedKeyword) return;

    const nextPage = pages[activeTab] + 1;
    setLoadingMore(true);

    try {
      let results: any[] = [];
      if (activeTab === 'video') {
        results = await searchVideos(searchedKeyword, {
          order: videoOrder,
          duration: videoDuration,
          tids: videoTid > 0 ? videoTid : undefined,
          page: nextPage,
        });
        if (results.length > 0) setVideos(prev => [...prev, ...results]);
      } else if (activeTab === 'article') {
        results = await searchByType(searchedKeyword, {
          searchType: 'article',
          page: nextPage,
          order: articleOrder,
          category_id: articleCategory > 0 ? articleCategory : undefined,
        });
        if (results.length > 0) setArticleResults(prev => [...prev, ...results]);
      } else if (activeTab === 'user') {
        results = await searchByType(searchedKeyword, {
          searchType: 'bili_user',
          page: nextPage,
          order: userOrder || undefined,
          order_sort: userOrderSort,
          user_type: userType > 0 ? userType : undefined,
        });
        if (results.length > 0) setUserResults(prev => [...prev, ...results]);
      } else if (activeTab === 'live') {
        results = await searchByType(searchedKeyword, {
          searchType: 'live_room',
          page: nextPage,
          order: liveOrder,
        });
        if (results.length > 0) setLiveResults(prev => [...prev, ...results]);
      } else {
        const typeMap: Record<string, string> = {
          bangumi: 'media_bangumi',
          ft: 'media_ft',
        };
        results = await searchByType(searchedKeyword, {
          searchType: typeMap[activeTab],
          page: nextPage,
        });
        if (results.length > 0) {
          switch (activeTab) {
            case 'bangumi': setBangumiResults(prev => [...prev, ...results]); break;
            case 'ft': setFtResults(prev => [...prev, ...results]); break;
          }
        }
      }

      setPages(prev => ({ ...prev, [activeTab]: nextPage }));
      if (results.length === 0) {
        setHasMore(prev => ({ ...prev, [activeTab]: false }));
      }
    } catch (e) {
      console.warn('[Search] Load more failed:', e);
    } finally {
      setLoadingMore(false);
    }
  }, [activeTab, loading, loadingMore, hasMore, searchedKeyword, pages, videoOrder, videoDuration, videoTid, userOrder, userOrderSort, userType, liveOrder, articleOrder, articleCategory]);

  const clearSearch = useCallback(() => {
    setSearchedKeyword('');
    setVideos([]);
    setBangumiResults([]);
    setFtResults([]);
    setArticleResults([]);
    setUserResults([]);
    setLiveResults([]);
    setTopPick(null);
    setPages({
      video: 1,
      bangumi: 1,
      ft: 1,
      article: 1,
      user: 1,
      live: 1,
    });
    setHasMore({
      video: true,
      bangumi: true,
      ft: true,
      article: true,
      user: true,
      live: true,
    });
  }, []);

  return {
    keyword,
    setKeyword,
    searchedKeyword,
    videos,
    bangumiResults,
    ftResults,
    articleResults,
    userResults,
    liveResults,
    topPick,
    loading,
    hotSearchList,
    defaultSearch,
    handleSubmit,
    searchWithKeyword,
    handleLoadMore,
    clearSearch,
    loadingMore,
  };
};

