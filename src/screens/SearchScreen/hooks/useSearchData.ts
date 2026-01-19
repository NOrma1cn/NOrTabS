import { useState, useCallback, useEffect } from 'react';
import { Keyboard, InteractionManager } from 'react-native';
import { searchByType, searchVideos, getSearchHotwords, getSearchDefault } from '../../../api/bilibili';
import { VideoCard } from '../../../types/video';
import { useCachedSearchData, useSearchHistory } from '../../../context/PreloadCacheContext';

type HotSearchItem = any;
type DefaultSearch = any;

export type FilterTab = 'video' | 'bangumi' | 'ft' | 'live' | 'article' | 'user';

export type TopPick = { kind: 'bangumi' | 'ft' | 'user' | 'video'; payload: any } | null;

export interface UseSearchDataParams {
  activeTab: FilterTab;
  videoOrder: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
  videoDuration: 0 | 1 | 2 | 3 | 4;
  videoTid: 0 | 1 | 4 | 36 | 188;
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
  clearSearch: () => void;
}

export const useSearchData = ({
  activeTab,
  videoOrder,
  videoDuration,
  videoTid,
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
  const [hotSearchList, setHotSearchList] = useState<HotSearchItem[]>([]);
  const [defaultSearch, setDefaultSearch] = useState<DefaultSearch | null>(null);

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
    // 并行请求所有类型的数据
    const allSearches = await Promise.allSettled([
      searchVideos(value, {
        order: videoOrder,
        duration: videoDuration,
        tids: videoTid > 0 ? videoTid : undefined,
      }),
      searchByType<any>(value, { searchType: 'media_bangumi', page: 1 }),
      searchByType<any>(value, { searchType: 'media_ft', page: 1 }),
      searchByType<any>(value, { searchType: 'article', page: 1 }),
      searchByType<any>(value, { searchType: 'bili_user', page: 1 }),
      searchByType<any>(value, { searchType: 'live_room', page: 1 }),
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
  }, [videoOrder, videoDuration, videoTid]);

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

  const clearSearch = useCallback(() => {
    setSearchedKeyword('');
    setVideos([]);
    setBangumiResults([]);
    setFtResults([]);
    setArticleResults([]);
    setUserResults([]);
    setLiveResults([]);
    setTopPick(null);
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
    clearSearch,
  };
};
