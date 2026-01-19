import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  Keyboard,
  useWindowDimensions,
  Pressable,
  Text,
  ScrollView,
  Linking,
  Animated,
  Easing,
  InteractionManager,
} from 'react-native';
import SmartImage from '@components/SmartImage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { searchByType, searchVideos, getSearchHotwords, getSearchDefault, type HotSearchItem, type DefaultSearch } from '../api/bilibili';
import { VideoCard } from '../types/video';
import type { RootStackParamList } from '../navigation/RootNavigator';
import BangumiCard from '../components/search/BangumiCard';
import MovieCard from '../components/search/MovieCard';
import UserCard, { UserCardVideo } from '../components/search/UserCard';
import BangumiListItem, { buildBangumiUpdateInfo } from '../components/search/BangumiListItem';
import MovieListItem from '../components/search/MovieListItem';
import ArticleListItem from '../components/search/ArticleListItem';
import UserListItem from '../components/search/UserListItem';
import LiveListItem from '../components/search/LiveListItem';
import VideoListItem from '../components/search/VideoListItem';
import { AnimatedSearchBar } from '../components/AnimatedSearchBar';
import {
  formatCount,
  stripHtmlTags,
  normalizeImageUrl,
  extractYear,
  parseDurationTextToSeconds,
  formatDuration
} from '../utils/searchHelpers';
import { useReducedMotionFlag } from '../utils/motion';
import { useCachedSearchData, useSearchHistory } from '../context/PreloadCacheContext';
import { FilterPanel } from './SearchScreen/components/FilterPanel';
import { SearchHeader } from './SearchScreen/components/SearchHeader';
import { stripHtml, normalizeUrl, formatSeconds } from './SearchScreen/utils';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

type FilterTab = 'video' | 'bangumi' | 'ft' | 'live' | 'article' | 'user';

const BRAND = '#fb7299';
const BRAND_BG = 'rgba(251, 114, 153, 0.15)';
const ACCENT = '#E50914';

type ArticleCard = {
  id: string;
  title: string;
  tag: string;
  meta: string;
  jumpUrl?: string;
  coverUrl?: string;
  bg1: string;
  bg2: string;
};

type MixedItem =
  | { type: 'topPick'; kind: 'bangumi' | 'ft' | 'user' | 'video'; payload: any }
  | { type: 'video'; video: VideoCard }
  | { type: 'shelf'; keyword: string };

const VIDEO_THUMB_WIDTH = 320;
const ARTICLE_CARD_WIDTH = 190;
const MORE_CARD_WIDTH = 84;
const LIST_PAD_H = 24;
const LIVE_GRID_GAP = 12;
const LIVE_MIN_CARD_W = 320;

const HERO_COVER = 'https://i0.hdslb.com/bfs/archive/8d626a54160a0f5d470a1a084c000100a0614830.jpg';

export default function SearchScreen() {
  const navigation = useNavigation<Navigation>();
  const reduceMotion = useReducedMotionFlag();
  const { hotwords: cachedHotwords, defaultSearch: cachedDefault, isCached } = useCachedSearchData();
  const { searchHistory, addSearchHistory, clearSearchHistory } = useSearchHistory();
  const [isPending, startTransition] = useTransition();
  const [keyword, setKeyword] = useState('');
  const [searchedKeyword, setSearchedKeyword] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [videos, setVideos] = useState<VideoCard[]>([]);
  const [bangumiResults, setBangumiResults] = useState<any[]>([]);
  const [ftResults, setFtResults] = useState<any[]>([]);
  const [articleResults, setArticleResults] = useState<any[]>([]);
  const [userResults, setUserResults] = useState<any[]>([]);
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [topPick, setTopPick] = useState<{ kind: 'bangumi' | 'ft' | 'user' | 'video'; payload: any } | null>(null);
  const [loading, setLoading] = useState(false);
  const [hotSearchList, setHotSearchList] = useState<HotSearchItem[]>([]);
  const [defaultSearch, setDefaultSearch] = useState<DefaultSearch | null>(null);
  const [activeTab, setActiveTabRaw] = useState<FilterTab>('video');
  const [videoOrder, setVideoOrder] = useState<'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores'>('totalrank');
  const [videoDuration, setVideoDuration] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [videoTid, setVideoTid] = useState<0 | 1 | 4 | 36 | 188>(0);
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const [resultsWidth, setResultsWidth] = useState(0);

  // 使用 useTransition 包装 tab 切换，避免阻塞 UI
  const setActiveTab = useCallback((tab: FilterTab) => {
    startTransition(() => {
      setActiveTabRaw(tab);
    });
  }, []);

  const liveNumColumns = useMemo(() => {
    const inner = resultsWidth - LIST_PAD_H * 2;
    if (!Number.isFinite(inner) || inner <= 0) return 1;
    const cols = Math.floor((inner + LIVE_GRID_GAP) / (LIVE_MIN_CARD_W + LIVE_GRID_GAP));
    return Math.max(1, Math.min(4, cols));
  }, [resultsWidth]);

  const liveCardWidth = useMemo(() => {
    const inner = resultsWidth - LIST_PAD_H * 2;
    if (!Number.isFinite(inner) || inner <= 0) return LIVE_MIN_CARD_W;
    const cols = Math.max(1, liveNumColumns);
    const gaps = LIVE_GRID_GAP * (cols - 1);
    const w = Math.floor((inner - gaps) / cols);
    return Math.max(200, w);
  }, [resultsWidth, liveNumColumns]);

  // 延迟加载初始数据，避免阻塞首屏渲染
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

  const handleSubmit = useCallback(async () => {
    // 如果输入为空但有 placeholder，使用 placeholder 作为搜索词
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
      // 优先加载当前 tab 的数据
      const primarySearch = activeTab === 'video'
        ? searchVideos(value, {
            order: videoOrder,
            duration: videoDuration,
            tids: videoTid > 0 ? videoTid : undefined,
          })
        : activeTab === 'bangumi'
          ? searchByType<any>(value, { searchType: 'media_bangumi', page: 1 })
          : activeTab === 'ft'
            ? searchByType<any>(value, { searchType: 'media_ft', page: 1 })
            : activeTab === 'article'
              ? searchByType<any>(value, { searchType: 'article', page: 1 })
              : activeTab === 'user'
                ? searchByType<any>(value, { searchType: 'bili_user', page: 1 })
                : searchByType<any>(value, { searchType: 'live_room', page: 1 });

      // 先获取主要数据
      const primaryResult = await primarySearch;

      // 立即更新当前 tab 数据
      if (activeTab === 'video') {
        setVideos(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'bangumi') {
        setBangumiResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'ft') {
        setFtResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'article') {
        setArticleResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'user') {
        setUserResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'live') {
        setLiveResults(Array.isArray(primaryResult) ? primaryResult : []);
      }

      setLoading(false);

      // 延迟加载其他 tab 数据
      InteractionManager.runAfterInteractions(async () => {
        const secondaryTasks = await Promise.allSettled([
          activeTab !== 'bangumi' ? searchByType<any>(value, { searchType: 'media_bangumi', page: 1 }) : Promise.resolve([]),
          activeTab !== 'ft' ? searchByType<any>(value, { searchType: 'media_ft', page: 1 }) : Promise.resolve([]),
          activeTab !== 'user' ? searchByType<any>(value, { searchType: 'bili_user', page: 1 }) : Promise.resolve([]),
          activeTab !== 'video' ? searchVideos(value, {
            order: videoOrder,
            duration: videoDuration,
            tids: videoTid > 0 ? videoTid : undefined,
          }) : Promise.resolve([]),
          activeTab !== 'article' ? searchByType<any>(value, { searchType: 'article', page: 1 }) : Promise.resolve([]),
          activeTab !== 'live' ? searchByType<any>(value, { searchType: 'live_room', page: 1 }) : Promise.resolve([]),
        ]);

        const bangumi = secondaryTasks[0].status === 'fulfilled' ? secondaryTasks[0].value : [];
        const ft = secondaryTasks[1].status === 'fulfilled' ? secondaryTasks[1].value : [];
        const users = secondaryTasks[2].status === 'fulfilled' ? secondaryTasks[2].value : [];
        const videoCards = secondaryTasks[3].status === 'fulfilled' ? secondaryTasks[3].value : [];
        const articles = secondaryTasks[4].status === 'fulfilled' ? secondaryTasks[4].value : [];
        const lives = secondaryTasks[5].status === 'fulfilled' ? secondaryTasks[5].value : [];

        if (activeTab !== 'video') setVideos(Array.isArray(videoCards) ? videoCards : []);
        if (activeTab !== 'bangumi') setBangumiResults(Array.isArray(bangumi) ? bangumi : []);
        if (activeTab !== 'ft') setFtResults(Array.isArray(ft) ? ft : []);
        if (activeTab !== 'article') setArticleResults(Array.isArray(articles) ? articles : []);
        if (activeTab !== 'user') setUserResults(Array.isArray(users) ? users : []);
        if (activeTab !== 'live') setLiveResults(Array.isArray(lives) ? lives : []);

        // 设置 topPick
        const allBangumi = activeTab === 'bangumi' ? primaryResult : bangumi;
        const allFt = activeTab === 'ft' ? primaryResult : ft;
        const allUsers = activeTab === 'user' ? primaryResult : users;
        const allVideos = activeTab === 'video' ? primaryResult : videoCards;

        const pick =
          (Array.isArray(allBangumi) && allBangumi.length ? { kind: 'bangumi' as const, payload: allBangumi[0] } : null) ||
          (Array.isArray(allFt) && allFt.length ? { kind: 'ft' as const, payload: allFt[0] } : null) ||
          (Array.isArray(allUsers) && allUsers.length ? { kind: 'user' as const, payload: allUsers[0] } : null) ||
          (Array.isArray(allVideos) && allVideos.length ? { kind: 'video' as const, payload: allVideos[0] } : null);
        setTopPick(pick && pick.kind === 'video' ? null : pick);
      });

      // 保存搜索历史
      addSearchHistory(value);
    } catch (e) {
      console.warn('search error', e);
      setLoading(false);
    }
  }, [keyword, activeTab, videoOrder, videoDuration, videoTid, defaultSearch, addSearchHistory]);

  // 直接使用指定关键词搜索（用于热搜/历史点击）
  const searchWithKeyword = useCallback(async (searchKeyword: string) => {
    const value = searchKeyword.trim();
    if (!value) return;

    setKeyword(value);
    setSearchedKeyword(value);
    setLoading(true);
    setTopPick(null);
    Keyboard.dismiss();

    try {
      const primarySearch = activeTab === 'video'
        ? searchVideos(value, {
            order: videoOrder,
            duration: videoDuration,
            tids: videoTid > 0 ? videoTid : undefined,
          })
        : activeTab === 'bangumi'
          ? searchByType<any>(value, { searchType: 'media_bangumi', page: 1 })
          : activeTab === 'ft'
            ? searchByType<any>(value, { searchType: 'media_ft', page: 1 })
            : activeTab === 'article'
              ? searchByType<any>(value, { searchType: 'article', page: 1 })
              : activeTab === 'user'
                ? searchByType<any>(value, { searchType: 'bili_user', page: 1 })
                : searchByType<any>(value, { searchType: 'live_room', page: 1 });

      const primaryResult = await primarySearch;

      if (activeTab === 'video') {
        setVideos(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'bangumi') {
        setBangumiResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'ft') {
        setFtResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'article') {
        setArticleResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'user') {
        setUserResults(Array.isArray(primaryResult) ? primaryResult : []);
      } else if (activeTab === 'live') {
        setLiveResults(Array.isArray(primaryResult) ? primaryResult : []);
      }

      setLoading(false);

      InteractionManager.runAfterInteractions(async () => {
        const secondaryTasks = await Promise.allSettled([
          activeTab !== 'bangumi' ? searchByType<any>(value, { searchType: 'media_bangumi', page: 1 }) : Promise.resolve([]),
          activeTab !== 'ft' ? searchByType<any>(value, { searchType: 'media_ft', page: 1 }) : Promise.resolve([]),
          activeTab !== 'user' ? searchByType<any>(value, { searchType: 'bili_user', page: 1 }) : Promise.resolve([]),
          activeTab !== 'video' ? searchVideos(value, {
            order: videoOrder,
            duration: videoDuration,
            tids: videoTid > 0 ? videoTid : undefined,
          }) : Promise.resolve([]),
          activeTab !== 'article' ? searchByType<any>(value, { searchType: 'article', page: 1 }) : Promise.resolve([]),
          activeTab !== 'live' ? searchByType<any>(value, { searchType: 'live_room', page: 1 }) : Promise.resolve([]),
        ]);

        const bangumi = secondaryTasks[0].status === 'fulfilled' ? secondaryTasks[0].value : [];
        const ft = secondaryTasks[1].status === 'fulfilled' ? secondaryTasks[1].value : [];
        const users = secondaryTasks[2].status === 'fulfilled' ? secondaryTasks[2].value : [];
        const videoCards = secondaryTasks[3].status === 'fulfilled' ? secondaryTasks[3].value : [];
        const articles = secondaryTasks[4].status === 'fulfilled' ? secondaryTasks[4].value : [];
        const lives = secondaryTasks[5].status === 'fulfilled' ? secondaryTasks[5].value : [];

        if (activeTab !== 'video') setVideos(Array.isArray(videoCards) ? videoCards : []);
        if (activeTab !== 'bangumi') setBangumiResults(Array.isArray(bangumi) ? bangumi : []);
        if (activeTab !== 'ft') setFtResults(Array.isArray(ft) ? ft : []);
        if (activeTab !== 'article') setArticleResults(Array.isArray(articles) ? articles : []);
        if (activeTab !== 'user') setUserResults(Array.isArray(users) ? users : []);
        if (activeTab !== 'live') setLiveResults(Array.isArray(lives) ? lives : []);

        const allBangumi = activeTab === 'bangumi' ? primaryResult : bangumi;
        const allFt = activeTab === 'ft' ? primaryResult : ft;
        const allUsers = activeTab === 'user' ? primaryResult : users;
        const allVideos = activeTab === 'video' ? primaryResult : videoCards;

        const pick =
          (Array.isArray(allBangumi) && allBangumi.length ? { kind: 'bangumi' as const, payload: allBangumi[0] } : null) ||
          (Array.isArray(allFt) && allFt.length ? { kind: 'ft' as const, payload: allFt[0] } : null) ||
          (Array.isArray(allUsers) && allUsers.length ? { kind: 'user' as const, payload: allUsers[0] } : null) ||
          (Array.isArray(allVideos) && allVideos.length ? { kind: 'video' as const, payload: allVideos[0] } : null);
        setTopPick(pick && pick.kind === 'video' ? null : pick);
      });

      addSearchHistory(value);
    } catch (e) {
      console.warn('search error', e);
      setLoading(false);
    }
  }, [activeTab, videoOrder, videoDuration, videoTid, addSearchHistory]);

  const handlePress = useCallback((video: VideoCard) => {
    navigation.navigate('VideoDetail', { video });
  }, [navigation]);

  const renderTopPick = (kind: 'bangumi' | 'ft' | 'user' | 'video', payload: any) => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };
    const extractYear = (v: any) => {
      if (v === null || v === undefined) return '';
      if (typeof v === 'number' && Number.isFinite(v)) {
        const n = v;
        const ms = n > 1e12 ? n : (n > 1e9 ? n * 1000 : 0);
        if (ms > 0) {
          const d = new Date(ms);
          const y = d.getFullYear();
          return y > 1900 && y < 2200 ? String(y) : '';
        }
      }
      const s = String(v || '').trim();
      if (!s) return '';
      const m = s.match(/(19\d{2}|20\d{2}|21\d{2})/);
      if (m && m[1]) return m[1];
      if (/^\d{10,13}$/.test(s)) {
        const n = Number(s);
        if (Number.isFinite(n)) {
          const ms = s.length === 13 ? n : n * 1000;
          const d = new Date(ms);
          const y = d.getFullYear();
          return y > 1900 && y < 2200 ? String(y) : '';
        }
      }
      return '';
    };
    const parseDurationTextToSeconds = (t: any) => {
      const s = String(t || '').trim();
      if (!s) return 0;
      const parts = s.split(':').map((x) => Number(x));
      if (parts.some((x) => !Number.isFinite(x))) return 0;
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      if (parts.length === 2) return parts[0] * 60 + parts[1];
      return 0;
    };
    const formatSeconds = (sec: number) => {
      const s = Math.max(0, Math.floor(sec || 0));
      const hh = Math.floor(s / 3600);
      const mm = Math.floor((s % 3600) / 60);
      const ss = s % 60;
      const pad = (n: number) => String(n).padStart(2, '0');
      return hh > 0 ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
    };

    if (kind === 'bangumi') {
      const kw = searchedKeyword.trim();
      const title = strip(payload?.title || payload?.name);
      const coverUrl = payload?.cover || payload?.pic || '';
      const url = payload?.url || payload?.goto_url;
      const desc = strip(payload?.desc || payload?.desc_text || '');

      const scoreRaw = payload?.media_score?.score ?? payload?.score ?? payload?.rating;
      const rating = typeof scoreRaw === 'number' ? scoreRaw : (typeof scoreRaw === 'string' ? Number(scoreRaw) : null);

      const epsLabel =
        payload?.index_show ||
        payload?.index ||
        (typeof payload?.total_count === 'number' && payload.total_count > 0 ? `全${payload.total_count}话` : '') ||
        '';

      const vipLabel = (() => {
        const badgeText = String(payload?.badge || payload?.badge_info?.text || payload?.badge_info?.text_color || '').trim();
        const isVip = !!payload?.is_vip || !!payload?.vip || badgeText.includes('会员');
        if (isVip) return '会员专享';
        if (badgeText) return badgeText;
        return '';
      })();

      const tags = (() => {
        const stylesText = String(payload?.styles || payload?.style || '').trim();
        if (!stylesText) return [] as string[];
        return stylesText
          .split(/\s*[\/、,，|]\s*/g)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8);
      })();

      const meta: string[] = [];
      try {
        const year = payload?.pubtime || payload?.pub_time || payload?.pubdate;
        const y = extractYear(year);
        if (y) meta.push(y);
      } catch {}
      if (payload?.season_type_name) meta.push(String(payload.season_type_name));
      if (payload?.areas) meta.push(strip(payload.areas));
      if (!meta.length) {
        if (kind === 'bangumi') meta.push('番剧');
      }

      const fallback = `https://search.bilibili.com/bangumi?keyword=${encodeURIComponent(kw)}`;

      const ep_id = payload?.ep_id || payload?.epid || payload?.id;
      const season_id = payload?.season_id || payload?.seasonId;

      const open = async () => {
        // 导航到番剧详情页
        if (ep_id || season_id) {
          navigation.navigate('BangumiDetail', { season_id, ep_id });
          return;
        }
        const u = url || fallback;
        Linking.openURL(u).catch(() => {});
      };

      return (
        <BangumiCard
          title={title}
          coverUrl={coverUrl}
          vipLabel={vipLabel || undefined}
          epsLabel={epsLabel || undefined}
          rating={Number.isFinite(rating as any) ? (rating as number) : null}
          meta={meta}
          tags={tags}
          desc={desc}
          onPress={open}
          onPressWatch={open}
          onPressFollow={open}
        />
      );
    }

    if (kind === 'ft') {
      const kw = searchedKeyword.trim();
      const title = strip(payload?.title || payload?.name);
      const coverUrl = payload?.cover || payload?.pic || '';
      const url = payload?.url || payload?.goto_url;
      const desc = strip(payload?.desc || payload?.desc_text || '');

      const scoreRaw = payload?.media_score?.score ?? payload?.score ?? payload?.rating;
      const score = typeof scoreRaw === 'number' ? scoreRaw : (typeof scoreRaw === 'string' ? Number(scoreRaw) : null);

      const tags = (() => {
        const stylesText = String(payload?.styles || payload?.style || '').trim();
        if (!stylesText) return [] as string[];
        return stylesText
          .split(/\s*[\/、,，|]\s*/g)
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8);
      })();

      const meta: string[] = [];
      try {
        const year = payload?.pubtime || payload?.pub_time || payload?.pubdate;
        const y = extractYear(year);
        if (y) meta.push(y);
      } catch {}
      if (payload?.areas) meta.push(strip(payload.areas));
      if (payload?.duration) meta.push(strip(payload.duration));
      if (payload?.staff) meta.push(strip(payload.staff));
      if (!meta.length) meta.push('影视');

      const cast = strip(payload?.actors || payload?.actor || payload?.cast || '');

      const fallback = `https://search.bilibili.com/pgc?keyword=${encodeURIComponent(kw)}`;

      const ep_id = payload?.ep_id || payload?.epid || payload?.id;
      const season_id = payload?.season_id || payload?.seasonId;

      const open = async () => {
        // 导航到番剧详情页
        if (ep_id || season_id) {
          navigation.navigate('BangumiDetail', { season_id, ep_id });
          return;
        }
        const u = url || fallback;
        Linking.openURL(u).catch(() => {});
      };

      return (
        <MovieCard
          title={title}
          coverUrl={coverUrl}
          score={Number.isFinite(score as any) ? (score as number) : null}
          meta={meta}
          tags={tags}
          cast={cast}
          desc={desc}
          onPress={open}
          onPressWatch={open}
          onPressFav={open}
        />
      );
    }

    let title = '';
    let sub = '';
    let cover = '';
    let icon: any = 'star-four-points';
    let onPress = () => {};
    const kw = searchedKeyword.trim();

    if (kind === 'video') {
      const v = payload as VideoCard;
      title = v?.title || '';
      sub = `${v?.upName || ''} · ${v?.tag || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, '');
      cover = v?.cover || '';
      icon = 'play-circle-outline';
      onPress = () => handlePress(v);
    } else if (kind === 'user') {
      const mid = payload?.mid;
      const openAvatar = () => {
        const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
        if (Number.isFinite(m) && m > 0) {
          try {
            navigation.push('UserSpace', { mid: m });
            return;
          } catch {}
        }
      };
      const open = () => {
        const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
        if (Number.isFinite(m) && m > 0) {
          try {
            navigation.push('UserSpace', { mid: m });
            return;
          } catch {}
        }
        const url = `https://search.bilibili.com/upuser?keyword=${encodeURIComponent(kw)}`;
        Linking.openURL(url).catch(() => {});
      };

      const name = strip(payload?.uname || payload?.name || payload?.title);
      const avatarUrl = normalizeUrl(payload?.upic || payload?.pic || payload?.face || '');
      const bio = strip(payload?.usign || payload?.desc || '');

      const levelText = (() => {
        const lv = payload?.level ?? payload?.lv;
        if (typeof lv === 'number' && lv > 0) return `LV ${lv}`;
        if (typeof lv === 'string' && lv.trim()) return `LV ${lv.trim()}`;
        return '';
      })();

      const certText = strip(payload?.official_verify?.desc || payload?.official?.desc || payload?.official_verify?.title || '');
      const isLive =
        !!payload?.is_live ||
        payload?.live_status === 1 ||
        payload?.liveStatus === 1 ||
        payload?.live_room?.liveStatus === 1 ||
        payload?.live_room?.live_status === 1 ||
        payload?.live_room?.roomStatus === 1 ||
        payload?.liveRoom?.liveStatus === 1 ||
        payload?.liveRoom?.roomStatus === 1 ||
        payload?.live?.live_status === 1 ||
        payload?.live?.status === 1;

      const fansText = String(payload?.fans || payload?.follower || payload?.fans_count || payload?.fansNum || '').trim();
      const videosText = String(payload?.videos || payload?.archive_count || payload?.video_count || payload?.archives || '').trim();

      const videos = (() => {
        const list = payload?.res;
        if (!Array.isArray(list) || list.length === 0) return undefined;
        const mapped: Array<UserCardVideo | null> = list.map((r: any, i: number) => {
            const aid = r?.aid || r?.avid || r?.id;
            const bvid = r?.bvid;
            const roomid = r?.roomid || r?.room_id;
            const isLiveItem = !!r?.is_live || r?.live_status === 1 || r?.liveStatus === 1 || r?.type === 'live';

            if (isLiveItem) return null;

            const aidNum = Number(aid || 0) || 0;
            const bvidStr = String(bvid || '').trim();
            if (!(aidNum > 0) && !bvidStr) return null;

            const durationRaw = r?.duration;
            const durationSec =
              typeof durationRaw === 'number'
                ? Math.max(0, Math.floor(durationRaw))
                : parseDurationTextToSeconds(durationRaw);

            const playNum = Number(r?.play ?? r?.view ?? r?.stat?.view ?? 0) || 0;
            const danmakuNum = Number(r?.danmaku ?? r?.stat?.danmaku ?? r?.video_review ?? 0) || 0;

            const videoCard: VideoCard = {
              aid: aidNum > 0 ? aidNum : 0,
              bvid: bvidStr,
              title: strip(r?.title || r?.name || ''),
              cover: normalizeUrl(r?.pic || r?.cover || r?.img || r?.poster),
              upName: name,
              play: playNum,
              danmaku: danmakuNum,
              duration: durationSec,
              tag: String(r?.typename || r?.tname || r?.tag || '').trim(),
            };

            const jump = () => {
              try {
                handlePress(videoCard);
              } catch {
                if (bvidStr) Linking.openURL(`https://www.bilibili.com/video/${bvidStr}`).catch(() => {});
                else if (aidNum > 0) Linking.openURL(`https://www.bilibili.com/video/av${aidNum}`).catch(() => {});
              }
            };

            const durationText = durationSec > 0 ? formatSeconds(durationSec) : undefined;

            const meta = (() => {
              const play = r?.play ?? r?.view ?? r?.stat?.view;
              const pub = r?.pubdate ?? r?.pub_time ?? r?.pubtime;
              const parts: string[] = [];
              if (play !== undefined && play !== null && String(play).trim()) parts.push(`${play}播放`);
              if (pub !== undefined && pub !== null && String(pub).trim()) parts.push(String(pub));
              return parts.join(' · ');
            })();

            return {
              id: String(bvid || aid || roomid || i),
              coverUrl: videoCard.cover,
              title: videoCard.title,
              meta: meta || undefined,
              duration: durationText,
              isLive: false,
              onPress: jump,
            };
          });

        const filtered = mapped.filter((x: UserCardVideo | null): x is UserCardVideo => !!x && !!x.title);
        return filtered.length ? filtered : undefined;
      })();

      return (
        <UserCard
          avatarUrl={avatarUrl}
          name={name}
          levelText={levelText || undefined}
          certText={certText || undefined}
          bio={bio || undefined}
          fansText={fansText || undefined}
          videosText={videosText || undefined}
          isLive={isLive}
          onPressAvatar={openAvatar}
          onPress={open}
          onPressFollow={open}
          onPressGroup={open}
          onPressMore={open}
          videos={videos}
        />
      );
    }

    return (
      <Pressable
        style={({ pressed }) => [styles.topPickCard, pressed && styles.topPickCardPressed]}
        android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
        onPress={onPress}
      >
        <View style={styles.topPickBadgeRow}>
          <View style={styles.topPickBadge}>
            <MaterialCommunityIcons name={icon} size={14} color={BRAND} />
            <Text style={styles.topPickBadgeText}>最相关</Text>
          </View>
        </View>

        <View style={styles.topPickBody}>
          <View style={styles.topPickCover}>
            {!!cover && <SmartImage uri={cover} variant="cover" style={styles.topPickCoverImg} />}
          </View>
          <View style={styles.topPickInfo}>
            <Text style={styles.topPickTitle} numberOfLines={2}>
              {title}
            </Text>
            <Text style={styles.topPickSub} numberOfLines={2}>
              {sub}
            </Text>
          </View>
        </View>
      </Pressable>
    );
  };

  const articleCards = useMemo<ArticleCard[]>(() => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };
    const colors = [
      { bg1: '#ff9a9e', bg2: '#fecfef' },
      { bg1: '#a18cd1', bg2: '#fbc2eb' },
      { bg1: '#f093fb', bg2: '#f5576c' },
      { bg1: '#4facfe', bg2: '#00f2fe' },
      { bg1: '#43e97b', bg2: '#38f9d7' },
    ];

    return articleResults.slice(0, 5).map((item: any, idx: number) => {
      const rawId = item?.id ?? item?.aid ?? item?.cid;
      const idNum = typeof rawId === 'number' ? rawId : (typeof rawId === 'string' ? Number(rawId) : NaN);
      const url = item?.url || item?.goto_url || item?.arcurl || item?.jump_url;
      const u = String(url || '').trim();
      const cvMatch = u.match(/\/read\/cv(\d+)/i) || u.match(/\bcv(\d+)\b/i);
      const idMatch = u.match(/[?&]id=(\d+)/i);
      const cvId =
        Number.isFinite(idNum) && idNum > 0
          ? idNum
          : cvMatch && cvMatch[1]
            ? Number(cvMatch[1])
            : idMatch && idMatch[1]
              ? Number(idMatch[1])
              : NaN;

      const jumpUrl = Number.isFinite(cvId) && cvId > 0 ? `https://www.bilibili.com/read/cv${cvId}` : u;
      const title = strip(item?.title || item?.name || '未知标题');
      const category = strip(item?.category_name || item?.categoryName || item?.category || item?.type_name || '专栏');
      const like = Number(item?.like ?? item?.likes ?? item?.stat?.like ?? 0) || 0;
      const view = Number(item?.view ?? item?.views ?? item?.stat?.view ?? 0) || 0;
      const meta = view > 0 ? `${formatCount(view)}阅读` : (like > 0 ? `${formatCount(like)}点赞` : '');

      const coverUrl = (() => {
        const u =
          item?.cover ||
          item?.pic ||
          item?.image ||
          item?.img ||
          (Array.isArray(item?.image_urls) && item.image_urls.length ? item.image_urls[0] : '') ||
          (Array.isArray(item?.imageUrls) && item.imageUrls.length ? item.imageUrls[0] : '') ||
          '';
        return normalizeUrl(u);
      })();

      return {
        id: String(cvId || idx),
        title,
        tag: category,
        meta: meta || '专栏',
        jumpUrl,
        coverUrl: coverUrl || undefined,
        ...colors[idx % colors.length],
      };
    });
  }, [articleResults]);

  const mixedData = useMemo<MixedItem[]>(() => {
    const list = videos;
    const out: MixedItem[] = [];
    if (topPick) out.push({ type: 'topPick', kind: topPick.kind, payload: topPick.payload });
    if (!list || list.length === 0) return out;
    out.push({ type: 'video', video: list[0] });
    if (articleResults.length > 0) {
      out.push({ type: 'shelf', keyword: searchedKeyword.trim() });
    }
    for (let i = 1; i < list.length; i++) out.push({ type: 'video', video: list[i] });
    return out;
  }, [searchedKeyword, topPick, videos, articleResults]);

  // 使用 useCallback 缓存 keyExtractor 函数以避免不必要的重渲染
  const keyExtractor = useCallback((item: any, index: number) => {
    if (activeTab === 'bangumi') return `bangumi_${item?.season_id || item?.seasonId || item?.id || index}`;
    if (activeTab === 'ft') return `ft_${item?.media_id || item?.season_id || item?.seasonId || item?.id || index}`;
    if (activeTab === 'article') return `article_${item?.id || item?.article_id || item?.articleId || item?.aid || index}`;
    if (activeTab === 'user') return `user_${item?.mid || item?.uid || item?.id || index}`;
    if (activeTab === 'live') return `live_${item?.roomid || item?.room_id || item?.roomId || item?.id || index}`;
    if (item.type === 'topPick') return `topPick_${item.kind}_${index}`;
    if (item.type === 'shelf') return `shelf_${index}`;
    return `video_${item.video?.bvid || index}_${index}`;
  }, [activeTab]);

  const renderVideoItem = (item: VideoCard) => {
    return <VideoListItem video={item} onPress={handlePress} />;
  };

  const renderShelf = (kw: string) => {
    const onPressMore = () => {
      setActiveTab('article');
    };

    return (
      <View style={styles.shelfSection}>
        <View style={styles.shelfHeader}>
          <View style={styles.shelfHeaderLeft}>
            <MaterialCommunityIcons name="file-document-outline" size={22} color={colors.textPrimary} />
            <Text style={styles.shelfTitle}>精选专栏</Text>
          </View>
        </View>
        <View style={styles.shelfRow}>
          <ScrollView
            horizontal
            style={styles.shelfScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shelfScrollContent}
          >
            {articleCards.map((a) => {
              const handleArticlePress = () => {
                const u = String(a.jumpUrl || '').trim();
                const cvMatch = u.match(/\/read\/cv(\d+)/i) || u.match(/\bcv(\d+)\b/i);
                const cvId = cvMatch && cvMatch[1] ? Number(cvMatch[1]) : NaN;

                if (Number.isFinite(cvId) && cvId > 0) {
                  try {
                    navigation.push('Article', { cvId });
                    return;
                  } catch {}
                }

                if (a.jumpUrl) Linking.openURL(a.jumpUrl).catch(() => {});
              };

              return (
                <Pressable
                  key={a.id}
                  style={({ pressed }) => [styles.articleCard, pressed && styles.articleCardPressed]}
                  onPress={handleArticlePress}
                  android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
                >
                  <View style={[styles.thumbSquare, { backgroundColor: '#333' }]}>
                    {a.coverUrl ? (
                      <SmartImage uri={a.coverUrl} variant="cover" style={styles.thumbSquareImg} />
                    ) : (
                      <>
                        <View style={[styles.thumbSquareBg, { backgroundColor: a.bg1 }]} />
                        <View style={[styles.thumbSquareBgOverlay, { backgroundColor: a.bg2 }]} />
                      </>
                    )}
                    <View style={styles.tagOverlay}>
                      <Text style={styles.tagOverlayText}>{a.tag}</Text>
                    </View>
                  </View>
                  <Text style={styles.titleSm} numberOfLines={2}>
                    {a.title}
                  </Text>
                  <Text style={styles.metaSm} numberOfLines={1}>
                    {a.meta}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={({ pressed }) => [styles.moreCard, pressed && styles.moreCardPressed]}
            onPress={onPressMore}
            android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
          >
            <MaterialCommunityIcons name="chevron-right" size={26} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>
    );
  };

  const renderMixedItem = ({ item }: { item: MixedItem }) => {
    if (item.type === 'topPick') return renderTopPick(item.kind, item.payload);
    if (item.type === 'shelf') return renderShelf(item.keyword);
    return renderVideoItem(item.video);
  };

  const renderBangumiItem = ({ item }: { item: any }) => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };
    const extractYear = (v: any) => {
      if (v === null || v === undefined) return '';
      if (typeof v === 'number' && Number.isFinite(v)) {
        const n = v;
        const ms = n > 1e12 ? n : (n > 1e9 ? n * 1000 : 0);
        if (ms > 0) {
          const d = new Date(ms);
          const y = d.getFullYear();
          return y > 1900 && y < 2200 ? String(y) : '';
        }
      }
      const s = String(v || '').trim();
      if (!s) return '';
      const m = s.match(/(19\d{2}|20\d{2}|21\d{2})/);
      if (m && m[1]) return m[1];
      if (/^\d{10,13}$/.test(s)) {
        const n = Number(s);
        if (Number.isFinite(n)) {
          const ms = s.length === 13 ? n : n * 1000;
          const d = new Date(ms);
          const y = d.getFullYear();
          return y > 1900 && y < 2200 ? String(y) : '';
        }
      }
      return '';
    };

    const kw = searchedKeyword.trim();
    const url = item?.url || item?.goto_url;
    const open = () => {
      const u = url || `https://search.bilibili.com/bangumi?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(u).catch(() => {});
    };

    const scoreRaw = item?.media_score?.score ?? item?.score ?? item?.rating;
    const score = typeof scoreRaw === 'number' ? scoreRaw : (typeof scoreRaw === 'string' ? Number(scoreRaw) : null);
    const scoreText = typeof score === 'number' && Number.isFinite(score) ? score.toFixed(1).replace(/\.0$/, '') : '';

    const yearText = extractYear(item?.pubtime || item?.pub_time || item?.pubdate);
    const areaText = strip(item?.areas || '');
    const tags = (() => {
      const stylesText = String(item?.styles || item?.style || '').trim();
      if (!stylesText) return [] as string[];
      return stylesText
        .split(/\s*[\/、,，|]\s*/g)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
    })();

    const cornerBadgeText = String(item?.badge || item?.badge_info?.text || '').trim() || undefined;
    const bottomBadgeText =
      String(item?.index_show || item?.index || '').trim() ||
      (typeof item?.total_count === 'number' && item.total_count > 0 ? `全${item.total_count}话` : '') ||
      undefined;

    return (
      <BangumiListItem
        coverUrl={normalizeUrl(item?.cover || item?.pic || '')}
        cornerBadgeText={cornerBadgeText}
        bottomBadgeText={bottomBadgeText}
        titleHtml={String(item?.title || item?.name || '')}
        scoreText={scoreText || undefined}
        yearText={yearText || undefined}
        areaText={areaText || undefined}
        tags={tags}
        desc={strip(item?.desc || item?.desc_text || '') || undefined}
        updateInfo={buildBangumiUpdateInfo(item) || undefined}
        onPress={open}
        onPressFav={open}
      />
    );
  };

  const renderLiveItem = ({ item }: { item: any }) => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };

    const kw = searchedKeyword.trim();
    const roomid = item?.roomid || item?.room_id || item?.roomId || item?.id;
    const uid = item?.uid || item?.mid || item?.user_id || item?.userId;
    const open = () => {
      const rid = typeof roomid === 'number' ? roomid : (typeof roomid === 'string' ? Number(roomid) : NaN);
      if (Number.isFinite(rid) && rid > 0) {
        try {
          navigation.push('LiveRoom', { roomid: rid });
          return;
        } catch {}
      }
      const url = roomid ? `https://live.bilibili.com/${roomid}` : `https://search.bilibili.com/live?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(url).catch(() => {});
    };

    const titleHtml = String(item?.title || item?.room_title || item?.roomTitle || '');
    const username = strip(item?.uname || item?.username || item?.user_name || item?.up_name || item?.upName || item?.anchor || '');
    const category = strip(item?.area_name || item?.areaName || item?.cate_name || item?.category || item?.parent_name || '');

    const coverUrl = normalizeUrl(item?.cover || item?.pic || item?.keyframe || item?.room_cover || item?.roomCover || '');
    const avatarUrl = normalizeUrl(item?.face || item?.avatar || item?.uface || item?.upic || '');

    const onlineNum = Number(item?.online ?? item?.watching ?? item?.watched_show ?? item?.watch ?? item?.viewer ?? item?.viewer_count ?? 0) || 0;
    const viewersText = onlineNum > 0 ? `${formatCount(onlineNum)} 观众` : undefined;

    const tags = (() => {
      const raw = item?.tags ?? item?.tag ?? item?.live_tag ?? item?.liveTag;
      if (Array.isArray(raw)) return raw.map((x: any) => strip(x)).filter(Boolean);
      const s = String(raw || '').trim();
      if (!s) return [] as string[];
      return s
        .split(/\s*[\/、,，|]\s*/g)
        .map((x) => x.trim())
        .filter(Boolean);
    })();

    return (
      <View style={activeTab === 'live' ? { width: liveCardWidth } : undefined}>
        <LiveListItem
          coverUrl={coverUrl || undefined}
          liveBadgeText="LIVE"
          viewersText={viewersText}
          avatarUrl={avatarUrl || undefined}
          titleHtml={titleHtml}
          username={username || (uid ? `UID ${uid}` : undefined)}
          category={category || undefined}
          tags={tags}
          onPress={open}
        />
      </View>
    );
  };

  const renderUserItem = ({ item }: { item: any }) => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };

    const kw = searchedKeyword.trim();
    const mid = item?.mid || item?.uid || item?.id;
    const openAvatar = () => {
      const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
      if (Number.isFinite(m) && m > 0) {
        try {
          navigation.push('UserSpace', { mid: m });
          return;
        } catch {}
      }
    };
    const open = () => {
      const m = typeof mid === 'number' ? mid : (typeof mid === 'string' ? Number(mid) : NaN);
      if (Number.isFinite(m) && m > 0) {
        try {
          navigation.push('UserSpace', { mid: m });
          return;
        } catch {}
      }
      const url = `https://search.bilibili.com/upuser?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(url).catch(() => {});
    };

    const nameHtml = String(item?.uname || item?.name || item?.title || '');
    const avatarUrl = normalizeUrl(item?.upic || item?.pic || item?.face || '');
    const bio = strip(item?.usign || item?.desc || '');

    const levelText = (() => {
      const lv = item?.level ?? item?.lv;
      if (typeof lv === 'number' && lv > 0) return `LV ${lv}`;
      if (typeof lv === 'string' && lv.trim()) return `LV ${lv.trim()}`;
      return '';
    })();

    const verified = (() => {
      const typeRaw = item?.official_verify?.type ?? item?.official?.type;
      const typeNum = typeof typeRaw === 'number' ? typeRaw : (typeof typeRaw === 'string' ? Number(typeRaw) : NaN);
      if (typeNum === 0 || typeNum === 1) return true;

      const desc = String(item?.official_verify?.desc ?? item?.official?.desc ?? '').trim();
      const title = String(item?.official_verify?.title ?? '').trim();
      const hint = (desc || title).trim();
      if (!hint) return false;
      if (/未认证|暂无|无认证|无/i.test(hint)) return false;
      return true;
    })();

    const fansNum = Number(item?.fans ?? item?.follower ?? item?.fans_count ?? item?.fansNum ?? 0) || 0;
    const likesNum = Number(item?.like_num ?? item?.like ?? item?.likes ?? item?.praise ?? item?.praise_num ?? item?.likeNum ?? 0) || 0;
    const videosNum = Number(item?.videos ?? item?.archive_count ?? item?.video_count ?? item?.archives ?? item?.archiveCount ?? 0) || 0;

    return (
      <UserListItem
        avatarUrl={avatarUrl || undefined}
        nameHtml={nameHtml}
        levelText={levelText || undefined}
        verified={verified}
        bio={bio || undefined}
        fansText={fansNum > 0 ? formatCount(fansNum) : undefined}
        likesText={likesNum > 0 ? formatCount(likesNum) : undefined}
        videosText={videosNum > 0 ? String(videosNum) : undefined}
        onPressAvatar={openAvatar}
        onPress={open}
        onPressFollow={open}
      />
    );
  };

  const renderArticleItem = ({ item }: { item: any }) => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };

    const kw = searchedKeyword.trim();
    const url = item?.url || item?.goto_url || item?.arcurl || item?.jump_url;
    const open = () => {
      const rawId = item?.id ?? item?.aid ?? item?.cid;
      const idNum = typeof rawId === 'number' ? rawId : (typeof rawId === 'string' ? Number(rawId) : NaN);
      const u = String(url || '').trim();
      const cvMatch = u.match(/\/read\/cv(\d+)/i) || u.match(/\bcv(\d+)\b/i);
      const idMatch = u.match(/[?&]id=(\d+)/i);
      const cvId =
        Number.isFinite(idNum) && idNum > 0
          ? idNum
          : cvMatch && cvMatch[1]
            ? Number(cvMatch[1])
            : idMatch && idMatch[1]
              ? Number(idMatch[1])
              : NaN;

      if (Number.isFinite(cvId) && cvId > 0) {
        try {
          navigation.push('Article', { cvId });
          return;
        } catch {}
      }

      const fallback = `https://search.bilibili.com/article?keyword=${encodeURIComponent(kw)}`;
      const openUrl = u || fallback;
      Linking.openURL(openUrl).catch(() => {});
    };

    const titleHtml = String(item?.title || item?.name || '');
    const desc = strip(item?.desc || item?.desc_text || item?.summary || item?.content || '') || undefined;

    const coverUrl = (() => {
      const u =
        item?.cover ||
        item?.pic ||
        item?.image ||
        item?.img ||
        (Array.isArray(item?.image_urls) && item.image_urls.length ? item.image_urls[0] : '') ||
        (Array.isArray(item?.imageUrls) && item.imageUrls.length ? item.imageUrls[0] : '') ||
        '';
      return normalizeUrl(u);
    })();

    const categoryText =
      strip(item?.category_name || item?.categoryName || item?.category || item?.type_name || item?.typename || item?.tag || '') ||
      undefined;

    const authorName = strip(item?.author || item?.uname || item?.up_name || item?.upName || item?.user_name || item?.userName || item?.user?.name || '') || undefined;
    const authorAvatarUrl = normalizeUrl(item?.upic || item?.face || item?.avatar || item?.author_face || item?.authorFace || item?.user?.face || item?.user?.avatar || '');

    const authorMidRaw =
      item?.mid ??
      item?.author_mid ??
      item?.authorMid ??
      item?.user_mid ??
      item?.userMid ??
      item?.user?.mid ??
      item?.owner?.mid;
    const authorMid = typeof authorMidRaw === 'number' ? authorMidRaw : (typeof authorMidRaw === 'string' ? Number(authorMidRaw) : NaN);
    const openAuthor = () => {
      if (Number.isFinite(authorMid) && authorMid > 0) {
        try {
          navigation.push('UserSpace', { mid: authorMid });
          return;
        } catch {}
      }
    };

    const dateText = (() => {
      const raw = item?.pub_time ?? item?.pubtime ?? item?.ctime ?? item?.timestamp ?? item?.date;
      const s = String(raw || '').trim();
      if (s.includes('前') || s.includes('刚刚')) return s;
      const n = typeof raw === 'number' ? raw : (typeof raw === 'string' && /^\d{10,13}$/.test(raw) ? Number(raw) : null);
      if (n && Number.isFinite(n)) {
        const ms = n > 1e12 ? n : n * 1000;
        const diff = Date.now() - ms;
        const min = Math.floor(diff / 60000);
        const hour = Math.floor(diff / 3600000);
        const day = Math.floor(diff / 86400000);
        if (day >= 1) return `${day}天前`;
        if (hour >= 1) return `${hour}小时前`;
        if (min >= 1) return `${min}分钟前`;
        return '刚刚';
      }
      return s || '';
    })();

    const like = Number(item?.like ?? item?.likes ?? item?.stat?.like ?? item?.stats?.like ?? 0) || 0;
    const reply = Number(item?.reply ?? item?.reply_count ?? item?.comment ?? item?.comments ?? item?.stat?.reply ?? item?.stat?.comment ?? 0) || 0;

    return (
      <ArticleListItem
        coverUrl={coverUrl || undefined}
        categoryText={categoryText}
        titleHtml={titleHtml}
        desc={desc}
        authorName={authorName}
        authorAvatarUrl={authorAvatarUrl || undefined}
        onPressAuthorAvatar={Number.isFinite(authorMid) && authorMid > 0 ? openAuthor : undefined}
        dateText={dateText || undefined}
        likeText={like > 0 ? formatCount(like) : undefined}
        replyText={reply > 0 ? formatCount(reply) : undefined}
        onPress={open}
      />
    );
  };

  const renderFtItem = ({ item }: { item: any }) => {
    const strip = (t: any) => String(t || '').replace(/<em\s+class=\"keyword\">/g, '').replace(/<em\s+class="keyword">/g, '').replace(/<\/em>/g, '');
    const normalizeUrl = (u: any) => {
      const s = String(u || '').trim();
      if (!s) return '';
      if (/^(https?:\/\/|data:|file:|content:|asset:)/i.test(s)) return s;
      if (s.startsWith('//')) return `https:${s}`;
      if (/^\w[\w.+-]*:\/\//.test(s)) return s;
      if (s.startsWith('/')) return `https://i0.hdslb.com${s}`;
      if (s.includes('.')) return `https://${s.replace(/^\/+/, '')}`;
      return s;
    };
    const extractYear = (v: any) => {
      if (v === null || v === undefined) return '';
      if (typeof v === 'number' && Number.isFinite(v)) {
        const n = v;
        const ms = n > 1e12 ? n : (n > 1e9 ? n * 1000 : 0);
        if (ms > 0) {
          const d = new Date(ms);
          const y = d.getFullYear();
          return y > 1900 && y < 2200 ? String(y) : '';
        }
      }
      const s = String(v || '').trim();
      if (!s) return '';
      const m = s.match(/(19\d{2}|20\d{2}|21\d{2})/);
      if (m && m[1]) return m[1];
      if (/^\d{10,13}$/.test(s)) {
        const n = Number(s);
        if (Number.isFinite(n)) {
          const ms = s.length === 13 ? n : n * 1000;
          const d = new Date(ms);
          const y = d.getFullYear();
          return y > 1900 && y < 2200 ? String(y) : '';
        }
      }
      return '';
    };

    const kw = searchedKeyword.trim();
    const url = item?.url || item?.goto_url;
    const open = () => {
      const u = url || `https://search.bilibili.com/pgc?keyword=${encodeURIComponent(kw)}`;
      Linking.openURL(u).catch(() => {});
    };

    const titleHtml = String(item?.title || item?.name || '');
    const titlePlain = strip(titleHtml);
    const yearText = extractYear(item?.pubtime || item?.pub_time || item?.pubdate);

    const subtitle = (() => {
      const org = strip(item?.org_title || item?.original_title || item?.subtitle || '');
      const y = yearText ? ` (${yearText})` : '';
      if (org) return `${org}${y}`;
      if (y) return `${titlePlain}${y}`;
      return '';
    })();

    const scoreRaw = item?.media_score?.score ?? item?.score ?? item?.rating;
    const scoreNum = typeof scoreRaw === 'number' ? scoreRaw : (typeof scoreRaw === 'string' ? Number(scoreRaw) : null);
    const ratingText = typeof scoreNum === 'number' && Number.isFinite(scoreNum) ? scoreNum.toFixed(1).replace(/\.0$/, '') : '';

    const tags = (() => {
      const stylesText = String(item?.styles || item?.style || '').trim();
      if (!stylesText) return [] as string[];
      return stylesText
        .split(/\s*[\/、,，|]\s*/g)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
    })();

    const metaText = (() => {
      const parts: string[] = [];
      const duration = strip(item?.duration || '');
      const area = strip(item?.areas || '');
      const staff = strip(item?.staff || item?.director || '');
      if (duration) parts.push(duration);
      if (area) parts.push(area);
      if (staff) parts.push(staff);
      if (!parts.length) return '';
      return `· ${parts.join(' · ')}`;
    })();

    const badgeText = String(item?.badge || item?.badge_info?.text || '').trim();
    const badge = (() => {
      const t = badgeText;
      if (!t) return null;
      const isVip = /vip|会员/i.test(t);
      const is4k = /4k/i.test(t);
      if (isVip) return { text: t, bg: ACCENT, fg: '#fff' };
      if (is4k) return { text: t, bg: '#FFD700', fg: '#000' };
      return { text: t, bg: '#FFD700', fg: '#000' };
    })();

    return (
      <MovieListItem
        coverUrl={normalizeUrl(item?.cover || item?.pic || '')}
        badgeText={badge?.text}
        badgeColor={badge?.bg}
        badgeTextColor={badge?.fg}
        titleHtml={titleHtml}
        subtitle={subtitle || undefined}
        ratingText={ratingText || undefined}
        ratingLabel={String(item?.media_score?.type || '').trim() || undefined}
        tags={tags}
        metaText={metaText || undefined}
        desc={strip(item?.desc || item?.desc_text || '') || undefined}
        primaryLabel="立即播放"
        secondaryLabel="加入片单"
        onPress={open}
        onPressPrimary={open}
        onPressSecondary={open}
      />
    );
  };

  const trending = useMemo(
    () => hotSearchList.map((item, idx) => ({
      text: item.show_name || item.keyword,
      keyword: item.keyword,
      meta: `#${idx + 1} 热搜`,
    })),
    [hotSearchList]
  );

  const SharpFilterPanel = useRef(
    (props: {
      activeTab: FilterTab;
      setActiveTab: (t: FilterTab) => void;
      videoOrder: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores';
      setVideoOrder: (v: 'totalrank' | 'click' | 'pubdate' | 'dm' | 'stow' | 'scores') => void;
      videoDuration: 0 | 1 | 2 | 3 | 4;
      setVideoDuration: (v: 0 | 1 | 2 | 3 | 4) => void;
      videoTid: 0 | 1 | 4 | 36 | 188;
      setVideoTid: (v: 0 | 1 | 4 | 36 | 188) => void;
    }) => {
      const { activeTab, setActiveTab, videoOrder, setVideoOrder, videoDuration, setVideoDuration, videoTid, setVideoTid } = props;
      const heightAnim = useRef(new Animated.Value(0)).current;
      const contentOpacityAnim = useRef(new Animated.Value(1)).current;
      const panelInnerRef = useRef<View>(null as any);
      const readyRef = useRef(false);
      const [ready, setReady] = useState(false);
      const pendingMeasureRef = useRef(false);
      const lastHeightRef = useRef(0);
      const heightByTabRef = useRef<Partial<Record<FilterTab, number>>>({});

      useEffect(() => {
        // 首次渲染：等待 onLayout 设置初始高度
        return () => {};
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      useEffect(() => {
        // 切换内容后，等待 panelInner 的 onLayout 回调拿到新高度，再做一次 height 动画
        if (!readyRef.current) return;

        // 内容先淡出，再淡入（避免短暂重绘导致的闪烁）
        contentOpacityAnim.stopAnimation();
        if (reduceMotion) {
          contentOpacityAnim.setValue(1);
        } else {
          contentOpacityAnim.setValue(0);
          Animated.timing(contentOpacityAnim, {
            toValue: 1,
            duration: 200,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }).start();
        }

        pendingMeasureRef.current = true;

        // 如果已经缓存过目标高度，则无需等待 onLayout（减少 layout 抖动）
        const cached = heightByTabRef.current[activeTab];
        if (typeof cached === 'number' && cached > 0) {
          lastHeightRef.current = cached;
          if (reduceMotion) {
            heightAnim.setValue(cached);
          } else {
            Animated.timing(heightAnim, {
              toValue: cached,
              duration: 300,
              easing: Easing.bezier(0.2, 0, 0, 1),
              useNativeDriver: false,
            }).start();
          }
          pendingMeasureRef.current = false;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [activeTab, contentOpacityAnim, heightAnim, reduceMotion]);

      const CatBtn = (props2: { tab: FilterTab; icon: string; label: string }) => {
        const active = activeTab === props2.tab;
      return (
        <Pressable
          style={({ pressed }) => [styles.catBtn, active && styles.catBtnActive, pressed && styles.catBtnPressed]}
          onPress={() => {
            // 先锁定当前高度，避免切换时出现短暂的高度跳变导致闪烁
            if (readyRef.current && lastHeightRef.current > 0) {
              heightAnim.stopAnimation();
              heightAnim.setValue(lastHeightRef.current);
            }
            setActiveTab(props2.tab);
          }}
          android_ripple={{ color: 'rgba(255,255,255,0.06)' }}
        >
          <MaterialCommunityIcons name={props2.icon as any} size={22} color={active ? BRAND : colors.textSecondary} />
          <Text style={[styles.catLabel, active && styles.catLabelActive]}>{props2.label}</Text>
        </Pressable>
      );
      };

    const SectionHeader = (props: { title: string }) => {
      return (
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionDot} />
          <Text style={styles.sectionHeaderText}>{props.title}</Text>
        </View>
      );
    };

    const ChipsGrid = (props: { children: React.ReactNode }) => {
      const items = React.Children.toArray(props.children);
      const rem = items.length % 3;
      const fillers = rem === 0 ? 0 : 3 - rem;
      return (
        <View style={styles.chipsGrid}>
          {items}
          {Array.from({ length: fillers }).map((_, i) => (
            <View key={`chip-filler-${i}`} style={styles.chipFiller} />
          ))}
        </View>
      );
    };

    const Chip = (props: { label: string; selected: boolean; onPress: () => void }) => {
      return (
        <Pressable
          style={({ pressed }) => [styles.sharpChip, props.selected && styles.sharpChipSelected, pressed && styles.sharpChipPressed]}
          onPress={props.onPress}
          android_ripple={{ color: 'rgba(255,255,255,0.08)' }}
        >
          <Text style={[styles.sharpChipText, props.selected && styles.sharpChipTextSelected]}>{props.label}</Text>
        </Pressable>
      );
    };

      const VideoFilters = () => {
      return (
        <View style={styles.filterGroup}>
          <View>
            <SectionHeader title="综合排序" />
            <ChipsGrid>
              <Chip label="综合" selected={videoOrder === 'totalrank'} onPress={() => setVideoOrder('totalrank')} />
              <Chip label="播放多" selected={videoOrder === 'click'} onPress={() => setVideoOrder('click')} />
              <Chip label="新发布" selected={videoOrder === 'pubdate'} onPress={() => setVideoOrder('pubdate')} />
              <Chip label="弹幕多" selected={videoOrder === 'dm'} onPress={() => setVideoOrder('dm')} />
              <Chip label="收藏多" selected={videoOrder === 'stow'} onPress={() => setVideoOrder('stow')} />
              <Chip label="评论多" selected={videoOrder === 'scores'} onPress={() => setVideoOrder('scores')} />
            </ChipsGrid>
          </View>

          <View>
            <SectionHeader title="视频时长" />
            <ChipsGrid>
              <Chip label="全部" selected={videoDuration === 0} onPress={() => setVideoDuration(0)} />
              <Chip label="10分内" selected={videoDuration === 1} onPress={() => setVideoDuration(1)} />
              <Chip label="10-30分" selected={videoDuration === 2} onPress={() => setVideoDuration(2)} />
              <Chip label="30-60分" selected={videoDuration === 3} onPress={() => setVideoDuration(3)} />
              <Chip label="60分+" selected={videoDuration === 4} onPress={() => setVideoDuration(4)} />
            </ChipsGrid>
          </View>

          <View>
            <SectionHeader title="分区筛选" />
            <ChipsGrid>
              <Chip label="全部" selected={videoTid === 0} onPress={() => setVideoTid(0)} />
              <Chip label="动画" selected={videoTid === 1} onPress={() => setVideoTid(1)} />
              <Chip label="游戏" selected={videoTid === 4} onPress={() => setVideoTid(4)} />
              <Chip label="科技" selected={videoTid === 36} onPress={() => setVideoTid(36)} />
              <Chip label="数码" selected={videoTid === 188} onPress={() => setVideoTid(188)} />
            </ChipsGrid>
          </View>
        </View>
      );
      };

    const PlaceholderBox = (props: { text: string }) => (
      <View style={styles.infoBox}>
        <Text style={styles.infoBoxText}>{props.text}</Text>
      </View>
    );

      return (
        <Animated.View style={[styles.sharpPanel, ready ? { height: heightAnim } : null]}>
          <View
            style={styles.panelInner}
            ref={panelInnerRef}
            collapsable={false}
            onLayout={(e) => {
              const hh = Number(e?.nativeEvent?.layout?.height || 0) || 0;
              if (!hh || hh <= 0) return;

              heightByTabRef.current[activeTab] = hh;

              // 初始：直接设置高度，不做动画
              if (!readyRef.current) {
                readyRef.current = true;
                lastHeightRef.current = hh;
                setReady(true);
                heightAnim.setValue(hh);
                return;
              }

              // 非 pending：只更新记录，不触发动画（避免每次布局都动画导致抖动/卡顿）
              if (!pendingMeasureRef.current) {
                lastHeightRef.current = hh;
                return;
              }
              pendingMeasureRef.current = false;
              lastHeightRef.current = hh;

              if (reduceMotion) {
                heightAnim.setValue(hh);
              } else {
                Animated.timing(heightAnim, {
                  toValue: hh,
                  duration: 300,
                  easing: Easing.bezier(0.2, 0, 0, 1),
                  useNativeDriver: false,
                }).start();
              }
            }}
          >
          <View style={styles.categoryGrid}>
            <CatBtn tab="video" icon="play-box-multiple-outline" label="视频" />
            <CatBtn tab="bangumi" icon="movie-open-outline" label="番剧" />
            <CatBtn tab="ft" icon="movie-filter-outline" label="影视" />
            <CatBtn tab="live" icon="broadcast" label="直播" />
            <CatBtn tab="article" icon="file-document-outline" label="专栏" />
            <CatBtn tab="user" icon="account-outline" label="用户" />
          </View>

          <Animated.View style={[styles.detailsWrapper, { opacity: contentOpacityAnim }]}>
            {activeTab === 'video' && <VideoFilters />}
            {activeTab === 'bangumi' && <PlaceholderBox text="番剧搜索结果按相关度展示" />}
            {activeTab === 'ft' && <PlaceholderBox text="影视搜索结果按相关度展示" />}
            {activeTab === 'live' && <PlaceholderBox text="直播搜索结果按相关度展示" />}
            {activeTab === 'article' && <PlaceholderBox text="专栏搜索结果按相关度展示" />}
            {activeTab === 'user' && <PlaceholderBox text="用户搜索结果按相关度展示" />}

            <Text style={styles.panelHint}>提示：当前仅“视频”分类会影响搜索请求参数。</Text>
          </Animated.View>
          </View>
        </Animated.View>
      );
    }
  ).current;

  const showEmpty = searchedKeyword.trim().length === 0 && videos.length === 0;

  if (showEmpty) {
    return (
      <View style={[styles.container, styles.emptyContainer]}>
        <ScrollView
          style={styles.emptyScrollView}
          contentContainerStyle={styles.emptyScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* 搜索框区域 */}
          <View style={styles.emptySearchSection}>
            <View style={styles.emptySearchRow}>
          <AnimatedSearchBar
            value={keyword}
            onChangeText={setKeyword}
            isFocused={isFocused}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={defaultSearch?.show_name || '搜索视频、番剧、UP主...'}
            returnKeyType="search"
            onSubmitEditing={handleSubmit}
            onClear={() => {
              setSearchedKeyword('');
              setTopPick(null);
            }}
          />
            </View>
          </View>

          {/* 主内容区 - 横向布局 */}
          <View style={styles.emptyMainRow}>
            {/* 左侧 - 热搜榜 */}
            <View style={styles.emptyHotSection}>
              <View style={styles.emptySectionHeader}>
                <MaterialCommunityIcons name="fire" size={20} color="#FB7299" />
                <Text style={styles.emptySectionTitle}>热搜榜</Text>
              </View>
              <View style={styles.hotListContainer}>
                {hotSearchList.slice(0, 10).map((item, idx) => {
                  const isTop3 = idx < 3;
                  return (
                    <Pressable
                      key={`hot-${idx}`}
                      style={({ pressed }) => [
                        styles.hotItem,
                        pressed && styles.hotItemPressed,
                      ]}
                      onPress={() => searchWithKeyword(item.keyword)}
                    >
                      <Text style={[styles.hotRank, isTop3 && styles.hotRankTop]}>
                        {idx + 1}
                      </Text>
                      <Text style={styles.hotText} numberOfLines={1}>
                        {item.show_name || item.keyword}
                      </Text>
                      {isTop3 && (
                        <View style={styles.hotBadge}>
                          <Text style={styles.hotBadgeText}>热</Text>
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* 右侧 - 搜索历史 */}
            <View style={styles.emptyHistorySection}>
              <View style={styles.emptySectionHeader}>
                <MaterialCommunityIcons name="history" size={20} color="rgba(255,255,255,0.5)" />
                <Text style={styles.emptySectionTitle}>搜索历史</Text>
                {searchHistory.length > 0 && (
                  <Pressable
                    style={styles.clearHistoryBtn}
                    onPress={clearSearchHistory}
                  >
                    <MaterialCommunityIcons name="delete-outline" size={18} color="rgba(255,255,255,0.4)" />
                  </Pressable>
                )}
              </View>
              {searchHistory.length > 0 ? (
                <View style={styles.historyTagsContainer}>
                  {searchHistory.slice(0, 12).map((t, idx) => (
                    <Pressable
                      key={`history-${idx}`}
                      style={({ pressed }) => [
                        styles.historyTag,
                        pressed && styles.historyTagPressed,
                      ]}
                      onPress={() => searchWithKeyword(t)}
                    >
                      <Text style={styles.historyTagText} numberOfLines={1}>
                        {t}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View style={styles.emptyHistoryPlaceholder}>
                  <MaterialCommunityIcons name="history" size={40} color="rgba(255,255,255,0.1)" />
                  <Text style={styles.emptyHistoryText}>暂无搜索历史</Text>
                  <Text style={styles.emptyHistoryHint}>试试热搜榜里的内容吧</Text>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, isLandscape && styles.containerLandscape]}>
      <View style={styles.header}>
        <View style={styles.emptySearchRow}>
          <AnimatedSearchBar
            value={keyword}
            onChangeText={setKeyword}
            isFocused={isFocused}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={defaultSearch?.show_name || '搜索视频、番剧、UP主...'}
            returnKeyType="search"
            onSubmitEditing={handleSubmit}
            onClear={() => setSearchedKeyword('')}
          />
        </View>
      </View>
      <View style={styles.bodyRow}>
        <View
          style={styles.resultsColumn}
          onLayout={(e) => {
            const w = e?.nativeEvent?.layout?.width;
            if (typeof w === 'number' && Number.isFinite(w) && w > 0) setResultsWidth(w);
          }}
        >
          <FlatList
            key={activeTab === 'live' ? `live_${liveNumColumns}` : 'list'}
            data={
              (
                activeTab === 'bangumi'
                  ? bangumiResults
                  : (activeTab === 'ft'
                      ? ftResults
                      : (activeTab === 'article'
                          ? articleResults
                          : (activeTab === 'user'
                              ? userResults
                              : (activeTab === 'live' ? liveResults : mixedData))))
              ) as any
            }
            keyExtractor={keyExtractor}
            renderItem={
              activeTab === 'bangumi'
                ? (renderBangumiItem as any)
                : (activeTab === 'ft'
                    ? (renderFtItem as any)
                    : (activeTab === 'article'
                        ? (renderArticleItem as any)
                        : (activeTab === 'user'
                            ? (renderUserItem as any)
                            : (activeTab === 'live' ? (renderLiveItem as any) : (renderMixedItem as any)))))
            }
            numColumns={activeTab === 'live' ? liveNumColumns : 1}
            columnWrapperStyle={activeTab === 'live' && liveNumColumns > 1 ? { gap: LIVE_GRID_GAP } : undefined}
            contentContainerStyle={styles.listContent}
            refreshing={loading}
            onRefresh={handleSubmit}
            // 性能优化参数
            removeClippedSubviews={true}
            maxToRenderPerBatch={6}
            windowSize={3}
            initialNumToRender={5}
            updateCellsBatchingPeriod={100}
            // 延迟渲染优化
            onEndReachedThreshold={0.5}
            // 避免不必要的重渲染
            extraData={activeTab}
          />
        </View>

        <View style={styles.filterPanel}>
          <SharpFilterPanel
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            videoOrder={videoOrder}
            setVideoOrder={setVideoOrder}
            videoDuration={videoDuration}
            setVideoDuration={setVideoDuration}
            videoTid={videoTid}
            setVideoTid={setVideoTid}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  emptyContainer: {
    backgroundColor: '#0a0a0a',
  },
  emptyScrollView: {
    flex: 1,
  },
  emptyScrollContent: {
    paddingVertical: 32,
  },
  emptySearchSection: {
    marginBottom: 32,
    paddingHorizontal: 24,
  },
  emptySearchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 480,
  },
  emptyMainRow: {
    flexDirection: 'row',
    gap: 48,
    paddingHorizontal: 24,
  },
  emptyHotSection: {
    flex: 1,
    maxWidth: 400,
  },
  emptyHistorySection: {
    flex: 1,
    maxWidth: 500,
  },
  emptySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  emptySectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    flex: 1,
  },
  clearHistoryBtn: {
    padding: 4,
  },
  hotListContainer: {
    gap: 2,
  },
  hotItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 12,
  },
  hotItemPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  hotRank: {
    width: 24,
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.25)',
    textAlign: 'center',
  },
  hotRankTop: {
    color: '#FB7299',
  },
  hotText: {
    flex: 1,
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
  },
  hotBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(251,114,153,0.15)',
  },
  hotBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#FB7299',
  },
  historyTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  historyTag: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  historyTagPressed: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  historyTagText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
  },
  emptyHistoryPlaceholder: {
    paddingVertical: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderStyle: 'dashed',
  },
  emptyHistoryText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.4)',
    fontWeight: '500',
  },
  emptyHistoryHint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.25)',
  },
  suggestContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  suggestTag: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: 'rgba(78,156,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(78,156,255,0.2)',
  },
  suggestTagPressed: {
    backgroundColor: 'rgba(78,156,255,0.2)',
  },
  suggestTagText: {
    fontSize: 13,
    color: '#4e9cff',
  },
  // 保留旧样式以防其他地方使用
  emptyGrid: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: 50,
    paddingVertical: 40,
    gap: 40,
  },
  emptyLeftZone: {
    flex: 1,
    minWidth: 0,
    gap: 30,
  },
  heroCard: {
    height: 380,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroBg: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    padding: 32,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  heroPlayCircle: {
    width: 50,
    height: 50,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    marginBottom: 12,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  heroTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
    maxWidth: '80%',
  },
  historyArea: {
    flex: 1,
    minHeight: 0,
    gap: 12,
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyHeaderText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.45)',
    letterSpacing: 1,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  historyClearBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  historyClearBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  historyClearText: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
  },
  historyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingRight: 8,
  },
  historyItem: {
    width: '48%',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyItemPressed: {
    backgroundColor: '#1e1e1e',
    borderColor: 'rgba(255,255,255,0.12)',
  },
  historyItemText: {
    flex: 1,
    minWidth: 0,
    color: 'rgba(255,255,255,0.75)',
    fontSize: 14,
  },
  emptyRightZone: {
    width: 360,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    paddingLeft: 40,
    minWidth: 0,
  },
  trendingHeader: {
    paddingTop: 10,
    marginBottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trendingTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#fff',
    letterSpacing: 0.5,
  },
  trendingScroll: {
    flex: 1,
  },
  trendingList: {
    gap: 16,
    paddingBottom: 24,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  trendRowPressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  trendIdx: {
    minWidth: 28,
    fontSize: 18,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.18)',
    lineHeight: 22,
  },
  trendIdxTop: {
    color: '#FF6B6B',
  },
  trendContent: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  trendText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 20,
    fontWeight: '500',
  },
  trendMeta: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.35)',
  },
  trendBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,107,107,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickCategoriesSection: {
    gap: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryCard: {
    width: '23%',
    aspectRatio: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  categoryCardPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
  },
  containerLandscape: {
    flexDirection: 'column',
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 8,
    backgroundColor: colors.background,
  },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    height: 40,
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: colors.surfaceMuted,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginRight: 8,
  },
  searchButton: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchButtonText: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  resultsColumn: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  filterPanel: {
    width: 280,
    paddingTop: 12,
    paddingRight: 18,
    paddingLeft: 16,
    alignSelf: 'flex-start',
    backgroundColor: colors.background,
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.08)',
    zIndex: 2,
  },
  sharpPanel: {
    width: '100%',
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  panelInner: {
    padding: 20,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  catBtn: {
    width: '32%',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    marginBottom: 8,
  },
  catBtnPressed: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  catBtnActive: {
    backgroundColor: BRAND_BG,
  },
  catLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  catLabelActive: {
    color: BRAND,
    fontWeight: '700',
  },
  detailsWrapper: {
  },
  filterGroup: {
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionDot: {
    width: 4,
    height: 4,
    borderRadius: 999,
    backgroundColor: BRAND,
    marginRight: 6,
  },
  sectionHeaderText: {
    fontSize: 12,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.42)',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  sharpChip: {
    width: '32%',
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  chipFiller: {
    width: '32%',
    marginBottom: 8,
    opacity: 0,
  },
  sharpChipPressed: {
    opacity: 0.9,
  },
  sharpChipSelected: {
    backgroundColor: BRAND,
  },
  sharpChipText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '500',
  },
  sharpChipTextSelected: {
    color: '#fff',
  },
  infoBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255,255,255,0.03)',
    paddingVertical: 22,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBoxText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.45)',
    textAlign: 'center',
  },
  panelHint: {
    fontSize: 12,
    color: colors.textSecondary,
    opacity: 0.75,
    lineHeight: 16,
  },
  listContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  topPickCard: {
    width: '100%',
    marginTop: 12,
    borderRadius: 14,
    padding: 12,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    overflow: 'hidden',
  },
  topPickCardPressed: {
    backgroundColor: 'transparent',
  },
  topPickBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: 10,
  },
  topPickBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: BRAND_BG,
    borderWidth: 1,
    borderColor: 'rgba(251,114,153,0.35)',
  },
  topPickBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: BRAND,
  },
  topPickBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  topPickCover: {
    width: 90,
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: '#202020',
    overflow: 'hidden',
  },
  topPickCoverImg: {
    width: '100%',
    height: '100%',
  },
  topPickInfo: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  topPickTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 22,
  },
  topPickSub: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    opacity: 0.9,
  },
  listItem: {
    width: '100%',
    marginTop: 12,
    borderRadius: 12,
    padding: 8,
    flexDirection: 'row',
    gap: 16,
    overflow: 'hidden',
  },
  listItemPressed: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  thumbWide: {
    width: VIDEO_THUMB_WIDTH,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    backgroundColor: '#202020',
    overflow: 'hidden',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  badgeTime: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  badgeTimeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#fff',
  },
  infoCol: {
    flex: 1,
    paddingTop: 4,
    minWidth: 0,
  },
  titleLg: {
    fontSize: 18,
    fontWeight: '500',
    marginBottom: 6,
    lineHeight: 24,
    color: colors.textPrimary,
  },
  metaText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 8,
  },
  descText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    opacity: 0.9,
  },
  shelfSection: {
    width: '100%',
    marginTop: 18,
    marginBottom: 4,
    gap: 12,
  },
  shelfRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 8,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  shelfHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  shelfTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  shelfScroll: {
    flex: 1,
    minWidth: 0,
  },
  shelfScrollContent: {
    paddingBottom: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  articleCard: {
    width: ARTICLE_CARD_WIDTH,
    minWidth: ARTICLE_CARD_WIDTH,
    gap: 8,
  },
  articleCardPressed: {
    opacity: 0.9,
  },
  thumbSquare: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#333',
  },
  thumbSquareImg: {
    width: '100%',
    height: '100%',
  },
  thumbSquareBg: {
    ...StyleSheet.absoluteFillObject,
  },
  thumbSquareBgOverlay: {
    position: 'absolute',
    left: '-20%',
    top: '-20%',
    width: '140%',
    height: '140%',
    opacity: 0.65,
    transform: [{ rotate: '22deg' }],
  },
  tagOverlay: {
    position: 'absolute',
    left: 6,
    top: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  tagOverlayText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
  titleSm: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 18,
    color: colors.textPrimary,
  },
  metaSm: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  moreCard: {
    width: MORE_CARD_WIDTH,
    minWidth: MORE_CARD_WIDTH,
    height: ARTICLE_CARD_WIDTH,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  moreCardPressed: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
});
