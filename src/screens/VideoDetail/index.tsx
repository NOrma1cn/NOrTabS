import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, useWindowDimensions, Animated, Alert, Pressable, Easing } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { WebView } from 'react-native-webview';
import { colors } from '../../theme/colors';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import {
  fetchVideoDetail,
  fetchVideoPlayUrl,
  fetchVideoPlayUrlDetail,
  fetchDanmakuXml,
  fetchReplies,
  fetchHotReplies,
  fetchVideoTags,
  fetchUpStats,
  checkLogin,
} from '../../api/bilibili';
import { fetchVideoPlayDash, fetchVideoRelated } from '../../api/bilibili';
import type { VideoCard } from '../../types/video';
import { FocusPlayer } from './FocusPlayer';
import { Sidebar } from './Sidebar';
import { InfoBlock } from './InfoBlock';
import { RandomCommentTickerCard } from './InfoCards/RandomCommentTickerCard';

type Route = RouteProp<RootStackParamList, 'VideoDetail'>;
type Navigation = NativeStackNavigationProp<RootStackParamList, 'VideoDetail'>;

interface DetailState {
  title: string;
  desc: string;
  upName: string;
  play: number;
  danmaku: number;
  aid?: number;
  cid?: number;
  tag?: string;
  duration?: number;
  upMid?: number;
  upFans?: number;
}

interface PageInfo {
  cid: number;
  page: number;
  part: string;
  duration?: number;
}

interface CollectionItem {
  aid?: number;
  bvid?: string;
  cid?: number;
  title: string;
  cover?: string;
  duration?: number;
  index?: number;
}

interface DanmakuConfig {
  opacity: number;
  area: number;
  density: number;
  blockScroll: boolean;
  blockTop: boolean;
  blockBottom: boolean;
  blockColor: boolean;
}

const DEFAULT_DANMAKU_CONFIG: DanmakuConfig = {
  opacity: 1,
  area: 1,
  density: 0,
  blockScroll: false,
  blockTop: false,
  blockBottom: false,
  blockColor: false,
};

interface DanmakuItem {
  time: number;
  text: string;
  color: string;
  mode: number;
  size: number;
  uidHash?: string;
}

interface CommentItem {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  ctime: number;
  like: number;
  rcount?: number;
  previewAvatars?: string[];
  previewReplies?: Array<{
    id: number;
    uname: string;
    avatar?: string;
    message: string;
    ctime: number;
    like: number;
    rcount?: number;
    parentId?: number;
    replyToName?: string;
  }>;
}

function mapReplyToCommentItem(r: any): CommentItem {
  const previewAvatars = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => rr?.member?.avatar || rr?.member?.face || '')
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const previewReplies = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => ({
          id: rr?.rpid,
          uname: rr?.member?.uname || '匿名用户',
          avatar: rr?.member?.avatar || rr?.member?.face || '',
          message: rr?.content?.message || '',
          ctime: rr?.ctime || 0,
          like: rr?.like || 0,
          rcount: typeof rr?.rcount === 'number' ? rr.rcount : undefined,
          parentId:
            typeof rr?.parent === 'number'
              ? rr.parent
              : typeof rr?.parent_rpid === 'number'
              ? rr.parent_rpid
              : undefined,
          replyToName:
            (typeof rr?.reply_control?.reply_to_name === 'string' && rr.reply_control.reply_to_name) ||
            (typeof rr?.reply_control?.reply_to_uname === 'string' && rr.reply_control.reply_to_uname) ||
            undefined,
        }))
        .filter((x: any) => x && typeof x.id === 'number')
        .slice(0, 3)
    : [];
  return {
    id: r.rpid,
    uname: r.member?.uname || '匿名用户',
    avatar: r.member?.avatar || r.member?.face || '',
    message: r.content?.message || '',
    ctime: r.ctime || 0,
    like: r.like || 0,
    rcount: typeof r?.rcount === 'number' ? r.rcount : undefined,
    previewAvatars,
    previewReplies,
  };
}

export const VideoDetailScreen: React.FC = () => {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();
  const { width, height } = useWindowDimensions();
  const webRef = useRef<WebView>(null);

  const video = route.params?.video as VideoCard | undefined;
  const isNarrow = width < 1200;

  const initialAid = typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined;
  const [resolvedAid, setResolvedAid] = useState<number | undefined>(initialAid);

  // 状态
  const [detail, setDetail] = useState<DetailState>({
    title: video?.title || '',
    desc: '',
    upName: video?.upName || '',
    play: video?.play || 0,
    danmaku: video?.danmaku || 0,
    aid: typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined,
    tag: video?.tag,
    duration: video?.duration,
    upMid: undefined,
    upFans: undefined,
  });

  const commentOid = useMemo(() => {
    if (typeof detail?.aid === 'number' && detail.aid > 0) return detail.aid;
    if (typeof resolvedAid === 'number' && resolvedAid > 0) return resolvedAid;
    if (typeof initialAid === 'number' && initialAid > 0) return initialAid;
    return undefined;
  }, [detail?.aid, resolvedAid, initialAid]);
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [collectionTitle, setCollectionTitle] = useState<string | undefined>(undefined);
  const [collectionItems, setCollectionItems] = useState<CollectionItem[]>([]);
  const [danmakuConfig, setDanmakuConfig] = useState<DanmakuConfig>(DEFAULT_DANMAKU_CONFIG);
  const [playUrl, setPlayUrl] = useState<string>('');
  const [playUrlTried, setPlayUrlTried] = useState(false);
  const [qualities, setQualities] = useState<Array<{ qn: number; label: string }>>([]);
  const [selectedQn, setSelectedQn] = useState<number | null>(null);
  const qualityLabel = useMemo(() => {
    const qn = selectedQn;
    if (!qn) return qualities[0]?.label;
    const found = qualities.find((q) => q.qn === qn);
    return found?.label || qualities[0]?.label;
  }, [qualities, selectedQn]);
  const [isLogin, setIsLogin] = useState(false);
  const [danmakus, setDanmakus] = useState<DanmakuItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsSort, setCommentsSort] = useState<0 | 2>(2);
  const [commentsPage, setCommentsPage] = useState(1);
  const [commentsHasMore, setCommentsHasMore] = useState(false);
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false);
  const [tickerComments, setTickerComments] = useState<CommentItem[]>([]);
  const [tickerActive, setTickerActive] = useState<CommentItem | null>(null);
  const [pinnedComment, setPinnedComment] = useState<CommentItem | null>(null);
  const [bgmTag, setBgmTag] = useState<{
    tagName: string;
    musicId?: string;
    jumpUrl?: string;
  } | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsTotal, setCommentsTotal] = useState<number | null>(null);
  const [showDanmaku, setShowDanmaku] = useState(true);
  const [webReady, setWebReady] = useState(false);
  const [upNext, setUpNext] = useState<VideoCard[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [coverVisible, setCoverVisible] = useState(true);
  const [sidebarMode, setSidebarMode] = useState<'upnext' | 'desc' | 'comments' | 'music'>('upnext');
  const [musicIsPlaying, setMusicIsPlaying] = useState(false);
  const coverOpacity = useRef(new Animated.Value(1)).current;
  const cycleQualityRef = useRef<() => void>(() => {});
  const lastTimeRef = useRef<number>(0);
  const [useDash, setUseDash] = useState(false);

  // 当切换到新视频时，重置侧边栏模式和评论状态
  useEffect(() => {
    setSidebarMode('upnext');
    setComments([]);
    setCommentsPage(1);
    setCommentsHasMore(false);
    setCommentsLoadingMore(false);
    setCommentsError(null);
    setCommentsLoading(false);
    setCommentsTotal(null);
    setCommentsSort(2);
    setResolvedAid(typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined);
    setTickerComments([]);
    setTickerActive(null);
    setPinnedComment(null);
    setBgmTag(null);
    setDetail((prev) => ({
      ...prev,
      aid: typeof video?.aid === 'number' && video.aid > 0 ? video.aid : undefined,
    }));
  }, [video?.bvid, video?.aid]);

  useEffect(() => {
    if (sidebarMode !== 'comments') {
      setPinnedComment(null);
    }
  }, [sidebarMode]);

  const musicAid = useMemo(() => {
    if (typeof video?.aid === 'number' && video.aid > 0) return video.aid;
    if (typeof detail?.aid === 'number' && detail.aid > 0) return detail.aid;
    return undefined;
  }, [detail?.aid, video?.aid]);

  // 合并视频信息
  const merged = useMemo(
    () => ({
      title: detail.title || video?.title || '',
      desc: detail.desc || '',
      upName: detail.upName || video?.upName || '',
      play: detail.play || video?.play || 0,
      danmaku: detail.danmaku || video?.danmaku || 0,
      tag: detail.tag || video?.tag || '',
      duration: detail.duration || video?.duration || 0,
    }),
    [detail, video]
  );

  // 获取视频详情
  useEffect(() => {
    if (!video?.bvid) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetchVideoDetail(video.bvid);
        if (res) {
          if (cancelled) return;
          const aidFromDetail = typeof (res as any).aid === 'number' ? ((res as any).aid as number) : undefined;
          if (aidFromDetail && aidFromDetail > 0) {
            setResolvedAid((prev) => (prev && prev > 0 ? prev : aidFromDetail));
          }
          const pagesData: any[] = ((res as any).pages || []) as any[];
          const ownerMid = res.owner?.mid;
          setDetail({
            title: res.title || video.title,
            desc: res.desc || '',
            upName: res.owner?.name || video.upName,
            play: res.stat?.view ?? video.play,
            danmaku: res.stat?.danmaku ?? video.danmaku,
            aid: typeof (res as any).aid === 'number' ? ((res as any).aid as number) : undefined,
            cid: pagesData[0]?.cid,
            tag: res.tname,
            duration: res.duration,
            upMid: ownerMid,
            upFans: undefined,
          });

          // 进入视频后立刻预拉取热评（失败回退普通评论），避免依赖链导致必须点击才触发
          const oid = aidFromDetail;
          if (oid && oid > 0) {
            console.log('[TICKER_PREFETCH] start', { oid });
            try {
              const hot = await fetchHotReplies({ oid, type: 1, pn: 1, ps: 20 });
              if (!cancelled) {
                const hotList: any[] = hot?.replies || [];
                const hotMapped: CommentItem[] = hotList.map(mapReplyToCommentItem);
                console.log('[TICKER_PREFETCH] hot ok', { oid, count: hotMapped.length });
                if (hotMapped.length > 0) {
                  setTickerComments(hotMapped);
                } else {
                  const data = await fetchReplies({ oid, type: 1, pn: 1, ps: 20 });
                  if (!cancelled) {
                    const list: any[] = data?.replies || [];
                    const mapped: CommentItem[] = list.map(mapReplyToCommentItem).sort((a, b) => b.like - a.like);
                    console.log('[TICKER_PREFETCH] fallback replies ok', { oid, count: mapped.length });
                    setTickerComments(mapped);
                  }
                }
              }
            } catch (e: any) {
              console.log('[TICKER_PREFETCH] hot failed', { oid, message: e?.message || String(e) });
              try {
                const data = await fetchReplies({ oid, type: 1, pn: 1, ps: 20 });
                if (!cancelled) {
                  const list: any[] = data?.replies || [];
                  const mapped: CommentItem[] = list.map(mapReplyToCommentItem).sort((a, b) => b.like - a.like);
                  console.log('[TICKER_PREFETCH] fallback replies ok', { oid, count: mapped.length });
                  setTickerComments(mapped);
                }
              } catch (e2: any) {
                console.log('[TICKER_PREFETCH] fallback replies failed', { oid, message: e2?.message || String(e2) });
              }
            }
          }

          // 进入视频后拉取 tags（用于听歌识曲 bgm）
          if (oid && oid > 0) {
            (async () => {
              try {
                const tags = await fetchVideoTags(oid);
                if (cancelled) return;
                const bgm = (tags || []).find((t) => t?.tag_type === 'bgm' && typeof t?.tag_name === 'string');
                if (bgm && typeof bgm.tag_name === 'string' && bgm.tag_name) {
                  setBgmTag({
                    tagName: bgm.tag_name,
                    musicId: typeof bgm.music_id === 'string' ? bgm.music_id : undefined,
                    jumpUrl: typeof bgm.jump_url === 'string' ? bgm.jump_url : undefined,
                  });
                }
              } catch (e) {
                // ignore
              }
            })();
          }

          setPages(
            pagesData.map((p: any, index: number) => ({
              cid: p.cid,
              page: typeof p.page === 'number' ? p.page : index + 1,
              part: typeof p.part === 'string' ? p.part : '',
              duration: typeof p.duration === 'number' ? p.duration : undefined,
            }))
          );

          const ugcSeason: any = (res as any).ugc_season;
          if (ugcSeason && Array.isArray(ugcSeason.sections)) {
            const episodes: CollectionItem[] = [];
            ugcSeason.sections.forEach((section: any) => {
              const eps: any[] = Array.isArray(section.episodes) ? section.episodes : [];
              eps.forEach((ep: any) => {
                const arc: any = ep.archive || ep.arc || {};
                const aid = typeof ep.aid === 'number' ? ep.aid : arc.aid;
                const bvid = typeof ep.bvid === 'string' && ep.bvid ? ep.bvid : arc.bvid;
                const cid = typeof ep.cid === 'number' ? ep.cid : arc.cid;
                const title = (ep.title as string) || (arc.title as string) || '';
                const cover = (ep.pic as string) || (arc.pic as string) || '';
                const duration =
                  typeof ep.duration === 'number'
                    ? ep.duration
                    : typeof arc.duration === 'number'
                    ? arc.duration
                    : undefined;
                const index =
                  typeof ep.index === 'number'
                    ? ep.index
                    : (typeof ep.episode_id === 'number' ? ep.episode_id : undefined);

                if (!aid && !bvid) return;
                episodes.push({
                  aid: typeof aid === 'number' ? aid : undefined,
                  bvid: typeof bvid === 'string' ? bvid : undefined,
                  cid: typeof cid === 'number' ? cid : undefined,
                  title,
                  cover,
                  duration,
                  index,
                });
              });
            });

            const seen = new Set<string>();
            const deduped = episodes.filter((ep) => {
              const key = ep.bvid || (ep.aid ? String(ep.aid) : '');
              if (!key) return false;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });

            setCollectionItems(deduped);
            setCollectionTitle(
              (typeof ugcSeason.title === 'string' && ugcSeason.title) ||
                (typeof ugcSeason.name === 'string' && ugcSeason.name) ||
                undefined
            );
          } else {
            setCollectionItems([]);
            setCollectionTitle(undefined);
          }

          if (ownerMid) {
            try {
              const up = await fetchUpStats(ownerMid);
              setDetail((prev) => ({
                ...prev,
                upMid: ownerMid,
                upFans: up.fans,
              }));
            } catch (e) {
              console.error('Failed to fetch up stats:', e);
            }
          }
        }
      } catch (err) {
        console.error('Failed to fetch video detail:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [video?.bvid]);

  // 检测登录状态
  useEffect(() => {
    (async () => {
      try {
        const nav = await checkLogin();
        setIsLogin(!!nav.isLogin);
      } catch {}
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('danmaku_settings_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          setDanmakuConfig((prev) => ({
            ...prev,
            ...parsed,
          }));
        }
      } catch {}
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await AsyncStorage.setItem('danmaku_settings_v1', JSON.stringify(danmakuConfig));
      } catch {}
    })();
  }, [danmakuConfig]);

  // 获取播放地址（含清晰度），首次默认最高清晰度
  useEffect(() => {
    if (!video?.bvid || !detail.cid) {
      console.log('Skip fetch playUrl: bvid=', video?.bvid, 'cid=', detail.cid);
      return;
    }

    (async () => {
      try {
        const targetQn = selectedQn ?? 16;
        const res = await fetchVideoPlayUrlDetail({
          bvid: video.bvid,
          cid: detail.cid!,
          qn: targetQn,
        });
        try {
          const aq: number[] = (res as any)?.accept_quality || [];
          const cq: number | undefined = (res as any)?.currentQn;
          console.log('[PROG_FETCH] ok', { accept_quality: aq, currentQn: cq, hasUrl: !!(res as any)?.url });
        } catch {}
        const qualitiesFromAccept: Array<{ qn: number; label: string }> = Array.isArray((res as any)?.accept_quality)
          ? ((res as any).accept_quality as number[]).map((q: number) => ({ qn: q, label: mapQualityOption(q).text }))
          : [];
        setQualities((res as any)?.qualities?.length ? (res as any).qualities : qualitiesFromAccept);
        // 如果尚未选择清晰度，则默认最高（qualities 已按 qn 降序）
        const qualArr: Array<{ qn: number; label: string }> = ((res as any)?.qualities?.length ? (res as any).qualities : qualitiesFromAccept) || [];
        if (selectedQn == null && qualArr.length > 0) {
          const highest = qualArr[0].qn;
          if (highest !== targetQn) {
            setSelectedQn(highest);
            return; // 等下个 effect 用最高清晰度重新获取 URL
          }
        }
        const finalQn = (res as any)?.currentQn || targetQn;
        setSelectedQn(finalQn);
        // 仅用于首次启动播放器（bootstrapping）；后续切换均走 DASH 无缝切换
        if (!playUrl && res.url) {
          setPlayUrl(res.url);
        }
      } catch (err) {
        console.error('Failed to fetch play URL detail:', err);
      } finally {
        setPlayUrlTried(true);
      }
    })();
  }, [video?.bvid, detail.cid, selectedQn, webReady, useDash]);

  // 获取弹幕
  useEffect(() => {
    if (!detail.cid) return;

    (async () => {
      try {
        const xml = await fetchDanmakuXml(detail.cid!);
        const parsed = parseDanmakuXml(xml);
        setDanmakus(parsed);
      } catch (err) {
        console.error('Failed to fetch danmaku:', err);
      }
    })();
  }, [detail.cid]);

  // 获取评论（在评论模式下加载一页）
  useEffect(() => {
    const aid = commentOid;
    if (!aid) return;
    if (sidebarMode !== 'comments') return;

    let cancelled = false;

    (async () => {
      try {
        setCommentsLoading(true);
        setCommentsLoadingMore(false);
        setCommentsError(null);
        setCommentsPage(1);
        const data = await fetchReplies({ oid: aid, type: 1, pn: 1, ps: 20, sort: commentsSort, nohot: 1 });
        if (cancelled) return;
        const list: any[] = data?.replies || [];
        const totalCount: number =
          (data && (data.page?.count as number | undefined)) ||
          (data && (data.cursor?.all_count as number | undefined)) ||
          list.length;
        const mapped: CommentItem[] = list.map((r: any) => ({
          id: r.rpid,
          uname: r.member?.uname || '匿名用户',
          avatar: r.member?.avatar || r.member?.face || '',
          message: r.content?.message || '',
          ctime: r.ctime || 0,
          like: r.like || 0,
          rcount: typeof r?.rcount === 'number' ? r.rcount : undefined,
          previewAvatars: Array.isArray(r?.replies)
            ? (r.replies as any[])
                .map((rr: any) => rr?.member?.avatar || rr?.member?.face || '')
                .filter(Boolean)
                .slice(0, 3)
            : [],
          previewReplies: Array.isArray(r?.replies)
            ? (r.replies as any[])
                .map((rr: any) => ({
                  id: rr?.rpid,
                  uname: rr?.member?.uname || '匿名用户',
                  avatar: rr?.member?.avatar || rr?.member?.face || '',
                  message: rr?.content?.message || '',
                  ctime: rr?.ctime || 0,
                  like: rr?.like || 0,
                  rcount: typeof rr?.rcount === 'number' ? rr.rcount : undefined,
                  parentId:
                    typeof rr?.parent === 'number'
                      ? rr.parent
                      : typeof rr?.parent_rpid === 'number'
                      ? rr.parent_rpid
                      : undefined,
                  replyToName:
                    (typeof rr?.reply_control?.reply_to_name === 'string' && rr.reply_control.reply_to_name) ||
                    (typeof rr?.reply_control?.reply_to_uname === 'string' && rr.reply_control.reply_to_uname) ||
                    undefined,
                }))
                .filter((x: any) => x && typeof x.id === 'number')
                .slice(0, 3)
            : [],
        }));
        setComments(mapped);
        // 如果轮播池为空，则用这次成功结果回填（避免卡片因提前拉取失败而一直为空）
        setTickerComments((prev) => (prev && prev.length > 0 ? prev : mapped));
        setCommentsTotal(totalCount || mapped.length);
        setCommentsHasMore(mapped.length < (totalCount || mapped.length));
      } catch (e: any) {
        if (!cancelled) {
          setCommentsError(e?.message || '加载评论失败');
        }
      } finally {
        if (!cancelled) {
          setCommentsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sidebarMode, commentOid, commentsSort]);

  const handleLoadMoreComments = useCallback(() => {
    const aid = commentOid;
    if (!aid) return;
    if (sidebarMode !== 'comments') return;
    if (commentsLoading || commentsLoadingMore) return;
    if (!commentsHasMore) return;
    const nextPage = commentsPage + 1;
    setCommentsLoadingMore(true);
    (async () => {
      try {
        const data = await fetchReplies({ oid: aid, type: 1, pn: nextPage, ps: 20, sort: commentsSort, nohot: 1 });
        const list: any[] = data?.replies || [];
        const mapped: CommentItem[] = list.map(mapReplyToCommentItem);
        let nextLen = 0;
        setComments((prev) => {
          const seen = new Set<number>();
          prev.forEach((x) => seen.add(x.id));
          const next = [...prev];
          mapped.forEach((x) => {
            if (!seen.has(x.id)) {
              seen.add(x.id);
              next.push(x);
            }
          });
          nextLen = next.length;
          return next;
        });
        const totalCount: number | undefined = data && (data.page?.count as number | undefined);
        const nextTotal = typeof totalCount === 'number' ? totalCount : commentsTotal ?? undefined;
        if (typeof nextTotal === 'number') {
          setCommentsHasMore(nextLen < nextTotal);
        } else {
          // 没有 total 时：本次返回为空则认为到底，否则继续允许加载
          setCommentsHasMore(list.length > 0);
        }
        setCommentsPage(nextPage);
      } catch (e: any) {
        setCommentsError(e?.message || '加载更多评论失败');
      } finally {
        setCommentsLoadingMore(false);
      }
    })();
  }, [commentOid, sidebarMode, commentsHasMore, commentsLoading, commentsLoadingMore, commentsPage, commentsSort, commentsTotal]);

  const displayComments = useMemo(() => {
    if (!pinnedComment) return comments;
    const rest = (comments || []).filter((c) => c?.id !== pinnedComment.id);
    return [pinnedComment, ...rest];
  }, [comments, pinnedComment]);

  const handleTickerActiveChange = useCallback((c: any) => {
    setTickerActive(c ? ({
      id: c.id,
      uname: c.uname,
      avatar: c.avatar,
      message: c.message,
      ctime: typeof c.ctime === 'number' ? c.ctime : 0,
      like: c.like,
    } as CommentItem) : null);
  }, []);

  // 获取为你推荐（单视频推荐）
  useEffect(() => {
    const bvid = video?.bvid;
    const aid = video?.aid;
    if (!bvid && !aid) return;
    (async () => {
      try {
        const res = await fetchVideoRelated({ bvid, aid });
        setUpNext(res.slice(0, 10));
      } catch (err) {
        console.error('Failed to fetch related videos:', err);
      }
    })();
  }, [video?.bvid, video?.aid]);

  // 解析弹幕 XML
  const parseDanmakuXml = (xml: string): DanmakuItem[] => {
    const items: DanmakuItem[] = [];
    // 允许 <d> 上有其他属性，只要包含 p="..." 即可；文本部分允许任意内容
    const regex = /<d[^>]*p="([^"]+)"[^>]*>([\s\S]*?)<\/d>/g;
    let match;

    while ((match = regex.exec(xml)) !== null) {
      const p = match[1].split(',');
      const text = match[2];
      const time = Number(p[0]) || 0;
      const mode = Number(p[1]) || 1;
      const size = Number(p[2]) || 24;
      const colorNum = Number(p[3]) || 0xffffff;
      const uidHash = p[6] || '';
      const color = '#' + colorNum.toString(16).padStart(6, '0');

      items.push({ time, text, mode, size, color, uidHash });
      if (items.length >= 500) break;
    }

    return items.sort((a, b) => a.time - b.time);
  };

  // WebView 消息处理
  const handleWebMessage = useCallback(
    (event: any) => {
      try {
        let data: any = null;
        if (event && typeof event?.nativeEvent?.data === 'string') {
          data = JSON.parse(event.nativeEvent.data);
        } else if (event && typeof event.type === 'string') {
          data = event;
        }
        if (!data) return;

        if (data.type === 'toggle_fullscreen') {
          setIsFullscreen((prev) => !prev);
        } else if (data.type === 'cycle_quality') {
          if (typeof cycleQualityRef.current === 'function') {
            cycleQualityRef.current();
          }
        } else if (data.type === 'time' && typeof data.currentTime === 'number') {
          lastTimeRef.current = data.currentTime;
        } else if (data.type === 'select_quality' && typeof data.qn === 'number') {
          const qn = data.qn as number;
          console.log('[QUALITY] select_quality', { qn });
          setSelectedQn(qn);
        } else if (data.type === 'debug') {
          try {
            console.log('[WV DEBUG]', data.payload || data);
          } catch {}
        } else if (data.type === 'quality_actual') {
          try {
            console.log('[WV QUALITY_ACTUAL]', data);
          } catch {}
        } else if (data.type === 'danmaku_setting_change' && data.payload) {
          const cfg = data.payload;
          setDanmakuConfig((prev) => ({
            ...prev,
            opacity:
              typeof cfg.opacity === 'number' ? cfg.opacity : prev.opacity,
            area:
              typeof cfg.area === 'number' ? cfg.area : prev.area,
            density:
              typeof cfg.density === 'number' ? cfg.density : prev.density,
            blockScroll:
              typeof cfg.blockScroll === 'boolean' ? cfg.blockScroll : prev.blockScroll,
            blockTop:
              typeof cfg.blockTop === 'boolean' ? cfg.blockTop : prev.blockTop,
            blockBottom:
              typeof cfg.blockBottom === 'boolean' ? cfg.blockBottom : prev.blockBottom,
            blockColor:
              typeof cfg.blockColor === 'boolean' ? cfg.blockColor : prev.blockColor,
          }));
        }
      } catch {
        // ignore
      }
    },
    []
  );

  // 发送消息到 WebView
  const sendToWeb = useCallback(
    (message: any) => {
      if (!webRef.current) return;
      const payload = JSON.stringify(message).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      webRef.current.injectJavaScript(`
        (function(){
          try {
            var evt = new MessageEvent('message', { data: '${payload}' });
            window.dispatchEvent(evt);
            document.dispatchEvent(evt);
          } catch (e) {}
        })();
      `);
    },
    []
  );

  useEffect(() => {
    if (!webReady) return;
    // 音乐播放时仅静音视频，不暂停，避免“只是看歌信息视频突然停了”的反直觉
    try {
      sendToWeb({ type: 'set_video_muted', muted: !!musicIsPlaying });
    } catch {}
  }, [musicIsPlaying, sendToWeb, webReady]);

  // 播放器就绪
  const handlePlayerReady = useCallback(() => {
    setWebReady(true);
    if (danmakus.length > 0) {
      sendToWeb({ type: 'danmaku', payload: danmakus });
    }
    sendToWeb({
      type: 'danmaku_config',
      payload: { show: showDanmaku, ...danmakuConfig },
    });
    if (qualityLabel) sendToWeb({ type: 'quality_label', payload: qualityLabel });
    if (qualities && qualities.length > 0) {
      const opts = qualities.map((q) => mapQualityOption(q.qn));
      sendToWeb({ type: 'quality_options', payload: opts });
    }
  }, [danmakus, showDanmaku, danmakuConfig, sendToWeb]);

  // 将弹幕数据推送到 WebView
  useEffect(() => {
    if (!webReady || !webRef.current) return;
    sendToWeb({ type: 'danmaku', payload: danmakus });
  }, [webReady, danmakus, sendToWeb]);

  // 弹幕开关同步到 WebView
  useEffect(() => {
    if (!webReady || !webRef.current) return;
    sendToWeb({
      type: 'danmaku_config',
      payload: { show: showDanmaku, ...danmakuConfig },
    });
    if (!showDanmaku) {
      sendToWeb({ type: 'danmaku', payload: [] });
    } else if (danmakus.length > 0) {
      sendToWeb({ type: 'danmaku', payload: danmakus });
    }
  }, [webReady, showDanmaku, danmakuConfig, danmakus, sendToWeb]);

  // 播放器加载完成
  const handlePlayerLoaded = useCallback(() => {
    Animated.timing(coverOpacity, {
      toValue: 0,
      duration: 260,
      useNativeDriver: true,
    }).start(() => setCoverVisible(false));
  }, []);

  // 选择下一个视频
  const handleSelectUpNext = useCallback(
    (item: VideoCard) => {
      navigation.push('VideoDetail', { video: item });
    },
    [navigation]
  );

  const handleSelectPage = useCallback(
    (page: PageInfo) => {
      setDetail((prev) => ({
        ...prev,
        cid: page.cid,
        duration: page.duration ?? prev.duration,
      }));
      setSelectedQn(null);
      setQualities([]);
      setUseDash(false);
      setPlayUrl('');
      setPlayUrlTried(false);
      setDanmakus([]);
      lastTimeRef.current = 0;
    },
    []
  );

  const handleSelectCollectionItem = useCallback(
    (item: CollectionItem) => {
      const target: VideoCard = {
        aid: item.aid || 0,
        bvid: item.bvid || video?.bvid || '',
        title: item.title || (video?.title || ''),
        cover: item.cover || (video?.cover || ''),
        upName: detail.upName || (video?.upName || ''),
        play: 0,
        danmaku: 0,
        duration: item.duration || detail.duration || video?.duration || 0,
        tag: detail.tag || video?.tag,
      };
      navigation.push('VideoDetail', { video: target });
    },
    [navigation, video, detail]
  );

  // 循环切换清晰度（放在 handleWebMessage 之前，避免 TS 前置引用告警）
  const handleCycleQuality = useCallback(() => {
    if (!qualities || qualities.length === 0) return;
    const current = selectedQn ?? qualities[0].qn;
    const idx = qualities.findIndex((q) => q.qn === current);
    const next = qualities[(idx + 1) % qualities.length];
    setSelectedQn(next.qn);
  }, [qualities, selectedQn]);

  // 保持 ref 指向最新的切换函数
  useEffect(() => {
    cycleQualityRef.current = handleCycleQuality;
  }, [handleCycleQuality]);

  // 将清晰度标签推送到 WebView
  useEffect(() => {
    if (!webReady || !webRef.current) return;
    if (qualityLabel) sendToWeb({ type: 'quality_label', payload: qualityLabel });
  }, [webReady, qualityLabel, sendToWeb]);

  // 同步清晰度选项给播放器
  useEffect(() => {
    if (!webReady) return;
    if (!qualities || qualities.length === 0) return;
    const opts = qualities.map((q) => mapQualityOption(q.qn));
    sendToWeb({ type: 'quality_options', payload: opts });
  }, [webReady, qualities, sendToWeb]);

  // 尝试 DASH（虚拟 MPD）方案：初始化一次，后续切换只发 set_dash_quality
  useEffect(() => {
    if (!webReady) return;
    if (!detail.cid) return;
    (async () => {
      try {
        const qn = selectedQn ?? 16;
        console.log('[DASH_FETCH] start', { cid: detail.cid, qn });
        const dash = await fetchVideoPlayDash({ bvid: video?.bvid, aid: video?.aid, cid: detail.cid!, qn });
        if (dash) {
          const t = lastTimeRef.current || 0;
          sendToWeb({ type: 'dash_sources', payload: { dash, time: t, qn } });
          setUseDash(true);
          try {
            const vlen = Array.isArray((dash as any).video) ? (dash as any).video.length : 0;
            const alen = Array.isArray((dash as any).audio) ? (dash as any).audio.length : 0;
            console.log('[DASH_FETCH] ok', { videoTracks: vlen, audioTracks: alen });
          } catch {}
          try {
            const ids = Array.isArray((dash as any).video) ? (dash as any).video.map((v: any) => Number(v?.id)).filter((n: any) => Number.isFinite(n)) : [];
            if (ids && ids.length) {
              const opts = ids.map((id: number) => mapQualityOption(id));
              // 同步给 WebView，只展示真实可用清晰度
              sendToWeb({ type: 'quality_options', payload: opts });
              // 同步到本地 qualities，便于循环切换和标签显示
              setQualities(opts.map((o: { qn: number; text: string }) => ({ qn: o.qn, label: o.text })));
            }
          } catch {}
        }
      } catch {}
    })();
  }, [webReady, detail.cid]);

  // DASH 下的无缝清晰度切换：仅通知播放器切 Representation
  useEffect(() => {
    if (!webReady) return;
    if (!selectedQn) return;
    if (useDash) {
      // 已经是 DASH，直接切换 Representation
      console.log('[QUALITY] set_dash_quality', { qn: selectedQn });
      sendToWeb({ type: 'set_dash_quality', qn: selectedQn });
    } else {
      // 还未进入 DASH，按当前 qn 拉取 DASH 并初始化，保证切换能落地
      (async () => {
        try {
          if (!detail.cid) return;
          const dash = await fetchVideoPlayDash({ bvid: video?.bvid, aid: video?.aid, cid: detail.cid!, qn: selectedQn });
          if (dash && Array.isArray((dash as any).video) && (dash as any).video.length > 0) {
            const t = lastTimeRef.current || 0;
            sendToWeb({ type: 'dash_sources', payload: { dash, time: t, qn: selectedQn } });
            setUseDash(true);
            // 同步可用清晰度，仅保留真实轨
            try {
              const ids = Array.isArray((dash as any).video) ? (dash as any).video.map((v: any) => Number(v?.id)).filter((n: any) => Number.isFinite(n)) : [];
              if (ids && ids.length) {
                const opts = ids.map((id: number) => mapQualityOption(id));
                sendToWeb({ type: 'quality_options', payload: opts });
                setQualities(opts.map((o: { qn: number; text: string }) => ({ qn: o.qn, label: o.text })));
              }
            } catch {}
          } else {
            // DASH 不可用，退回 progressive URL 切换
            console.log('[QUALITY] dash_unavailable_fallback_progressive', { qn: selectedQn });
            try {
              const res = await fetchVideoPlayUrlDetail({ bvid: video?.bvid!, cid: detail.cid!, qn: selectedQn });
              const url = (res as any)?.url;
              if (url) {
                const t = lastTimeRef.current || 0;
                console.log('[QUALITY] switch_url', { qn: selectedQn, time: t });
                sendToWeb({ type: 'switch_url', url, time: t });
              }
            } catch (e) {
              console.log('[QUALITY] progressive_fetch_failed', (e as any)?.message || e);
            }
          }
        } catch {}
      })();
    }
  }, [webReady, useDash, selectedQn, sendToWeb]);

  function mapQualityOption(qn: number): { qn: number; text: string; tag?: string } {
    if (qn >= 120) return { qn, text: '4K 超清', tag: 'VIP' };
    if (qn >= 112) return { qn, text: '1080P+ 60帧', tag: 'HQ' };
    if (qn >= 80) return { qn, text: '1080P 高清', tag: 'HD' };
    if (qn >= 64) return { qn, text: '720P' };
    if (qn >= 32) return { qn, text: '480P' };
    return { qn, text: '360P' };
  }

  // 每次切到新视频时，重置清晰度选择，以便默认到最高画质
  useEffect(() => {
    setSelectedQn(null);
    setQualities([]);
    setUseDash(false);
  }, [video?.bvid, detail.cid]);

  return (
    <View style={[styles.root, isNarrow && styles.rootNarrow]}>
      <View
        style={[
          styles.mainStage,
          isNarrow && styles.mainStageNarrow,
          isFullscreen && styles.mainStageFullscreen,
        ]}
        pointerEvents="box-none"
      >
        <View style={styles.videoContainer}>
          <FocusPlayer
            ref={webRef}
            playUrl={playUrl}
            danmakus={danmakus}
            showDanmaku={showDanmaku}
            onReady={handlePlayerReady}
            onMessage={handleWebMessage}
            onLoadEnd={handlePlayerLoaded}
            refererBvid={video?.bvid}
          />
          {coverVisible && video?.cover ? (
            <Animated.Image
              source={{ uri: video.cover }}
              style={[styles.coverOverlay, { opacity: coverOpacity }]}
              resizeMode="cover"
            />
          ) : null}
        </View>

        {!isFullscreen && (
          <InfoBlock
            title={merged.title}
            upName={merged.upName}
            desc={merged.desc}
            tag={merged.tag}
            duration={merged.duration}
            playCount={merged.play}
            danmakuCount={merged.danmaku}
            parsedDanmakuCount={danmakus.length}
            showDanmaku={showDanmaku}
            fansCount={detail.upFans}
            onDanmakuToggle={setShowDanmaku}
            onShowInfo={() => setSidebarMode('desc')}
            onShowComments={() => setSidebarMode('comments')}
          />
        )}

        {!isFullscreen && (
          <View style={styles.tickerContainer}>
            <RandomCommentTickerCard
              comments={tickerComments}
              intervalMs={6500}
              onActiveChange={handleTickerActiveChange}
              bgmTagName={bgmTag?.tagName}
              bgmMusicId={bgmTag?.musicId}
              bgmJumpUrl={bgmTag?.jumpUrl}
              onPressMusic={() => setSidebarMode('music')}
              onPress={() => {
                setPinnedComment(tickerActive ? { ...tickerActive } : null);
                setSidebarMode('comments');
              }}
            />
          </View>
        )}
      </View>

      {!isFullscreen && (
        <View style={styles.sidebarColumn}>
          <Sidebar
            upNext={upNext}
            onSelectVideo={handleSelectUpNext}
            primaryInfo={{
              title: merged.title,
              upName: merged.upName,
              desc: merged.desc,
              tag: merged.tag,
              duration: merged.duration,
              playCount: merged.play,
              danmakuCount: merged.danmaku,
            }}
            mode={sidebarMode}
            musicAid={musicAid}
            musicCid={detail.cid}
            musicTagName={bgmTag?.tagName}
            musicMusicId={bgmTag?.musicId}
            musicJumpUrl={bgmTag?.jumpUrl}
            onMusicPlayingChange={setMusicIsPlaying}
            commentOid={commentOid}
            comments={displayComments}
            commentsLoading={commentsLoading}
            commentsLoadingMore={commentsLoadingMore}
            commentsError={commentsError}
            commentsTotal={commentsTotal ?? undefined}
            commentsHasMore={commentsHasMore}
            commentsSort={commentsSort}
            onChangeCommentsSort={setCommentsSort}
            onLoadMoreComments={handleLoadMoreComments}
            onBackFromComments={() => setSidebarMode('upnext')}
            onBackFromMusic={() => setSidebarMode('upnext')}
            pages={pages}
            currentCid={detail.cid}
            onSelectPage={handleSelectPage}
            collectionTitle={collectionTitle}
            collectionItems={collectionItems}
            currentBvid={video?.bvid}
            onSelectCollectionItem={handleSelectCollectionItem}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  rootNarrow: {
    flexDirection: 'column',
  },
  mainStage: {
    flex: 3,
    flexDirection: 'column',
  },
  mainStageNarrow: {
    flex: 0,
  },
  mainStageFullscreen: {
    flex: 1,
  },
  sidebarColumn: {
    flex: 1,
  },
  videoContainer: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    position: 'relative',
  },
  coverOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  tickerContainer: {
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
});
