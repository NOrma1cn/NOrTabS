import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { fetchPopularVideos, getSearchHotwords, getSearchDefault } from '../api/bilibili';
import type { VideoCard } from '../types/video';
import type { HotSearchItem, DefaultSearch } from '../api/bilibili';
import type { SettingsValues } from '../config/settingsManager';
import { loadSettings } from '../config/settingsManager';
import { getString, setString, remove, getObject, setObject, Keys } from '../config/storage';

type PreloadCache = {
  homeVideos: VideoCard[] | null;
  searchHotwords: HotSearchItem[] | null;
  searchDefault: DefaultSearch | null;
  settings: SettingsValues | null;
  loadedAt: number | null;
};

type PreloadContextValue = {
  cache: PreloadCache;
  isPreloading: boolean;
  preloadHome: () => Promise<void>;
  preloadSearch: () => Promise<void>;
  preloadSettings: () => Promise<void>;
  preloadAll: (offline: boolean) => Promise<void>;
  getCachedHomeVideos: () => VideoCard[] | null;
  getCachedSearchHotwords: () => HotSearchItem[] | null;
  getCachedSearchDefault: () => DefaultSearch | null;
  getCachedSettings: () => SettingsValues | null;
  // 搜索历史管理
  searchHistory: string[];
  addSearchHistory: (keyword: string) => void;
  clearSearchHistory: () => void;
};

const CACHE_KEY = Keys.cache;
const CACHE_EXPIRY = 5 * 60 * 1000; // 5分钟
const HOTWORDS_CACHE_KEY = Keys.hotwords;
const HOTWORDS_CACHE_EXPIRY = 24 * 60 * 60 * 1000; // 24小时
const SEARCH_HISTORY_KEY = Keys.searchHistory;
const MAX_PERSISTED_HOME_VIDEOS = 60;
const SAVE_DEBOUNCE_MS = 300;

const PreloadContext = createContext<PreloadContextValue | null>(null);

export function PreloadProvider({ children }: { children: React.ReactNode }) {
  const [cache, setCache] = useState<PreloadCache>({
    homeVideos: null,
    searchHotwords: null,
    searchDefault: null,
    settings: null,
    loadedAt: null,
  });
  const [isPreloading, setIsPreloading] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const preloadingRef = useRef(false);
  const initedRef = useRef(false);
  const pendingSaveRef = useRef<PreloadCache | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 加载搜索历史
  useEffect(() => {
    const loadSearchHistory = async () => {
      try {
        const stored = getString(SEARCH_HISTORY_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setSearchHistory(parsed);
          }
        }
      } catch (e) {
        console.log('[PreloadCache] load search history failed:', e);
      }
    };
    loadSearchHistory();
  }, []);

  // 添加搜索历史
  const addSearchHistory = useCallback((keyword: string) => {
    const trimmed = keyword.trim();
    if (!trimmed) return;

    setSearchHistory((prev) => {
      const next = [trimmed, ...prev.filter((x) => x !== trimmed)].slice(0, 20);
      // 异步保存
      setString(SEARCH_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  // 清除搜索历史
  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
    remove(SEARCH_HISTORY_KEY);
  }, []);

  useEffect(() => {
    if (initedRef.current) return;
    initedRef.current = true;

    const restoreCache = async () => {
      try {
        // 恢复主缓存
        const cached = getObject<any>(CACHE_KEY);
        let restoredCache: Partial<PreloadCache> = {};

        if (cached) {
          const now = Date.now();
          if (cached.loadedAt && (now - cached.loadedAt) < CACHE_EXPIRY) {
            restoredCache = {
              homeVideos: cached.homeVideos || null,
              searchDefault: cached.searchDefault || null,
              settings: cached.settings || null,
              loadedAt: cached.loadedAt,
            };
            console.log('[PreloadCache] cache restored from storage');
          }
        }

        // 单独恢复热搜缓存（24小时过期）
        const hotwordsCache = getObject<any>(HOTWORDS_CACHE_KEY);
        if (hotwordsCache) {
          const now = Date.now();
          if (hotwordsCache.loadedAt && (now - hotwordsCache.loadedAt) < HOTWORDS_CACHE_EXPIRY) {
            restoredCache.searchHotwords = hotwordsCache.hotwords || null;
            console.log('[PreloadCache] hotwords cache restored (24h cache)');
          }
        }

        if (Object.keys(restoredCache).length > 0) {
          setCache(prev => ({
            ...prev,
            ...restoredCache,
          }));
        }
      } catch (e) {
        console.log('[PreloadCache] restore failed:', e);
      }
    };
    restoreCache();
  }, []);

  const flushSaveCache = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const c = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (!c) return;

    // Persisting very large arrays can block the JS thread. Keep the in-memory cache intact,
    // but trim the persisted payload.
    const persisted: PreloadCache = {
      ...c,
      homeVideos: Array.isArray(c.homeVideos) ? c.homeVideos.slice(0, MAX_PERSISTED_HOME_VIDEOS) : null,
      loadedAt: Date.now(),
    };

    try {
      setObject(CACHE_KEY, persisted);
      console.log('[PreloadCache] cache saved to storage');
    } catch (e) {
      console.log('[PreloadCache] save failed:', e);
    }
  }, []);

  const saveCacheInternal = useCallback((newCache: PreloadCache) => {
    pendingSaveRef.current = newCache;
    if (saveTimerRef.current) return;
    saveTimerRef.current = setTimeout(flushSaveCache, SAVE_DEBOUNCE_MS);
  }, [flushSaveCache]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      pendingSaveRef.current = null;
    };
  }, []);

  const preloadHome = useCallback(async () => {
    if (preloadingRef.current) {
      console.log('[PreloadCache] preloadHome skipped, already preloading');
      return;
    }
    preloadingRef.current = true;
    setIsPreloading(true);
    try {
      console.log('[PreloadCache] fetching home videos...');
      const videos = await fetchPopularVideos();
      const now = Date.now();
      const newCache = { ...cache, homeVideos: videos, loadedAt: cache.loadedAt || now };
      setCache(newCache);
      saveCacheInternal(newCache);
      console.log('[PreloadCache] home videos preloaded:', videos.length);
    } catch (e) {
      console.log('[PreloadCache] preload home failed:', e);
    } finally {
      preloadingRef.current = false;
      setIsPreloading(false);
    }
  }, [cache, saveCacheInternal]);

  const preloadSearch = useCallback(async () => {
    if (preloadingRef.current) {
      console.log('[PreloadCache] preloadSearch skipped, already preloading');
      return;
    }
    preloadingRef.current = true;
    setIsPreloading(true);
    try {
      console.log('[PreloadCache] fetching search data...');

      // 检查热搜缓存是否有效（24小时内）
      let hotwords: HotSearchItem[] | null = null;
      try {
        const hotwordsCache = getObject<any>(HOTWORDS_CACHE_KEY);
        if (hotwordsCache) {
          const now = Date.now();
          if (hotwordsCache.loadedAt && (now - hotwordsCache.loadedAt) < HOTWORDS_CACHE_EXPIRY && Array.isArray(hotwordsCache.hotwords) && hotwordsCache.hotwords.length > 0) {
            hotwords = hotwordsCache.hotwords;
            console.log('[PreloadCache] using cached hotwords (24h cache)');
          }
        }
      } catch (e) {
        console.log('[PreloadCache] check hotwords cache failed:', e);
      }

      // 如果没有有效缓存，才请求新数据
      if (!hotwords) {
        console.log('[PreloadCache] fetching fresh hotwords...');
        hotwords = await getSearchHotwords(10);
        // 单独保存热搜缓存
        setObject(HOTWORDS_CACHE_KEY, {
          hotwords,
          loadedAt: Date.now(),
        });
      }

      // 总是请求 defaultSearch（因为它可能经常变化）
      const defaultSearch = await getSearchDefault();

      const now = Date.now();
      const newCache = {
        ...cache,
        searchHotwords: hotwords,
        searchDefault: defaultSearch,
        loadedAt: cache.loadedAt || now,
      };
      setCache(newCache);
      saveCacheInternal(newCache);
      console.log('[PreloadCache] search data preloaded');
    } catch (e) {
      console.log('[PreloadCache] preload search failed:', e);
    } finally {
      preloadingRef.current = false;
      setIsPreloading(false);
    }
  }, [cache, saveCacheInternal]);

  const preloadSettings = useCallback(async () => {
    if (preloadingRef.current) {
      console.log('[PreloadCache] preloadSettings skipped, already preloading');
      return;
    }
    preloadingRef.current = true;
    setIsPreloading(true);
    try {
      console.log('[PreloadCache] loading settings...');
      const settings = await loadSettings();
      const now = Date.now();
      const newCache = { ...cache, settings, loadedAt: cache.loadedAt || now };
      setCache(newCache);
      saveCacheInternal(newCache);
      console.log('[PreloadCache] settings preloaded');
    } catch (e) {
      console.log('[PreloadCache] preload settings failed:', e);
    } finally {
      preloadingRef.current = false;
      setIsPreloading(false);
    }
  }, [cache, saveCacheInternal]);

  const preloadAll = useCallback(async (offline: boolean) => {
    console.log('[PreloadCache] preloadAll called, offline:', offline);
    const now = Date.now();

    // 依次预加载，避免并发问题
    try {
      await preloadSettings();
    } catch (e) {
      console.log('[PreloadCache] preloadSettings error:', e);
    }

    if (!offline) {
      try {
        await preloadHome();
      } catch (e) {
        console.log('[PreloadCache] preloadHome error:', e);
      }
      try {
        await preloadSearch();
      } catch (e) {
        console.log('[PreloadCache] preloadSearch error:', e);
      }
    }

    console.log('[PreloadCache] preloadAll completed');
  }, [preloadHome, preloadSearch, preloadSettings]);

  const getCachedHomeVideos = useCallback(() => cache.homeVideos, [cache]);
  const getCachedSearchHotwords = useCallback(() => cache.searchHotwords, [cache]);
  const getCachedSearchDefault = useCallback(() => cache.searchDefault, [cache]);
  const getCachedSettings = useCallback(() => cache.settings, [cache]);

  return (
    <PreloadContext.Provider
      value={{
        cache,
        isPreloading,
        preloadHome,
        preloadSearch,
        preloadSettings,
        preloadAll,
        getCachedHomeVideos,
        getCachedSearchHotwords,
        getCachedSearchDefault,
        getCachedSettings,
        searchHistory,
        addSearchHistory,
        clearSearchHistory,
      }}
    >
      {children}
    </PreloadContext.Provider>
  );
}

export function usePreloadCache() {
  const context = useContext(PreloadContext);
  if (!context) {
    throw new Error('usePreloadCache must be used within PreloadProvider');
  }
  return context;
}

export function useCachedHomeVideos() {
  const { cache, getCachedHomeVideos } = usePreloadCache();
  return {
    videos: getCachedHomeVideos(),
    isCached: cache.homeVideos !== null && cache.homeVideos.length > 0,
  };
}

export function useCachedSearchData() {
  const { cache, getCachedSearchHotwords, getCachedSearchDefault } = usePreloadCache();
  return {
    hotwords: getCachedSearchHotwords(),
    defaultSearch: getCachedSearchDefault(),
    isCached: cache.searchHotwords !== null && cache.searchDefault !== null,
  };
}

export function useCachedSettings() {
  const { cache, getCachedSettings } = usePreloadCache();
  return {
    settings: getCachedSettings(),
    isCached: cache.settings !== null,
  };
}

export function useSearchHistory() {
  const { searchHistory, addSearchHistory, clearSearchHistory } = usePreloadCache();
  return {
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
  };
}
