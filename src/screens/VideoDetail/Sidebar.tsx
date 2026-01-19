import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, ActivityIndicator } from 'react-native';
import SmartImage from '@components/SmartImage';
import { colors } from '../../theme/colors';
import { fetchReplyReplies } from '../../api/bilibili';
import type { VideoCard } from '../../types/video';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CommentsPanel } from './SidebarRoutes/CommentsPanel';
import { MusicPanel } from './SidebarRoutes/MusicPanel';
import { SubtitlePanel } from './SidebarRoutes/SubtitlePanel';
import { EmojiText } from '../../components/EmojiText';
import { extractReplyEmojiMap } from '../../utils/biliEmoji';

interface PrimaryInfo {
  title: string;
  upName: string;
  desc: string;
  tag?: string;
  duration?: number;
  playCount: number;
  danmakuCount: number;
  aid?: number;
}

interface SidebarCommentItem {
  id: number;
  uname: string;
  mid?: number;
  avatar?: string;
  message: string;
  emojiMap?: Record<string, string>;
  ctime: number;
  like: number;
  rcount?: number;
  previewAvatars?: string[];
  parentId?: number;
  replyToName?: string;
  previewReplies?: Array<{
    id: number;
    uname: string;
    mid?: number;
    avatar?: string;
    message: string;
    emojiMap?: Record<string, string>;
    ctime: number;
    like: number;
    rcount?: number;
    parentId?: number;
    replyToName?: string;
  }>;
}

interface SidebarProps {
  upNext: VideoCard[];
  onSelectVideo: (video: VideoCard) => void;
  primaryInfo?: PrimaryInfo;
  onPressUser?: (mid: number) => void;
  mode?: 'upnext' | 'desc' | 'comments' | 'music' | 'subtitle';
  musicAid?: number;
  musicCid?: number;
  musicTagName?: string;
  musicMusicId?: string;
  musicJumpUrl?: string;
  onMusicPlayingChange?: (playing: boolean) => void;
  subtitles?: Array<{
    id: number;
    lan: string;
    lan_doc: string;
    subtitle_url: string;
  }>;
  onBackFromSubtitle?: () => void;
  commentOid?: number;
  comments?: SidebarCommentItem[];
  commentsLoading?: boolean;
  commentsLoadingMore?: boolean;
  commentsError?: string | null;
  commentsTotal?: number;
  commentsHasMore?: boolean;
  commentsSort?: 0 | 2;
  onChangeCommentsSort?: (sort: 0 | 2) => void;
  onLoadMoreComments?: () => void;
  onBackFromComments: () => void;
  onBackFromMusic?: () => void;
  pages?: {
    cid: number;
    page: number;
    part: string;
    duration?: number;
  }[];
  currentCid?: number;
  onSelectPage?: (page: { cid: number; page: number; part: string; duration?: number }) => void;
  collectionTitle?: string;
  collectionItems?: {
    aid?: number;
    bvid?: string;
    cid?: number;
    title: string;
    cover?: string;
    duration?: number;
    index?: number;
  }[];
  currentBvid?: string;
  onSelectCollectionItem?: (item: {
    aid?: number;
    bvid?: string;
    cid?: number;
    title: string;
    cover?: string;
    duration?: number;
    index?: number;
  }) => void;
}

function mapReplyToSidebarCommentItem(r: any): SidebarCommentItem {
  const previewAvatars = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => rr?.member?.avatar || rr?.member?.face || '')
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const rawParentId =
    typeof r?.parent === 'number'
      ? r.parent
      : typeof r?.parent_rpid === 'number'
      ? r.parent_rpid
      : undefined;
  const parentId = typeof rawParentId === 'number' && rawParentId > 0 ? rawParentId : undefined;
  const replyToName =
    (typeof r?.reply_control?.reply_to_name === 'string' && r.reply_control.reply_to_name) ||
    (typeof r?.reply_control?.reply_to_uname === 'string' && r.reply_control.reply_to_uname) ||
    undefined;
  const previewReplies = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => ({
          id: rr?.rpid,
          uname: rr?.member?.uname || '匿名用户',
          mid: typeof rr?.member?.mid === 'number' ? rr.member.mid : (typeof rr?.member?.mid === 'string' ? Number(rr.member.mid) : undefined),
          avatar: rr?.member?.avatar || rr?.member?.face || '',
          message: rr?.content?.message || '',
          emojiMap: extractReplyEmojiMap(rr),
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
    mid: typeof r?.member?.mid === 'number' ? r.member.mid : (typeof r?.member?.mid === 'string' ? Number(r.member.mid) : undefined),
    avatar: r.member?.avatar || r.member?.face || '',
    message: r.content?.message || '',
    emojiMap: extractReplyEmojiMap(r),
    ctime: r.ctime || 0,
    like: r.like || 0,
    rcount: typeof r?.rcount === 'number' ? r.rcount : undefined,
    previewAvatars,
    parentId,
    replyToName,
    previewReplies,
  };
}

function renderTextWithAtHighlight(text: string, textStyle: any) {
  const content = typeof text === 'string' ? text : '';
  const regex = /@([0-9A-Za-z_\-\u4e00-\u9fa5]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const start = match.index;
    const full = match[0];
    const end = start + full.length;
    if (start > lastIndex) {
      parts.push(content.slice(lastIndex, start));
    }
    parts.push(
      <Text key={`at_${start}_${end}`} style={styles.atUserText}>
        {full}
      </Text>
    );
    lastIndex = end;
  }
  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex));
  }

  return <Text style={textStyle}>{parts}</Text>;
}

function mapPreviewToSidebarCommentItem(p: any): SidebarCommentItem {
  const rawParentId = typeof p?.parentId === 'number' ? p.parentId : undefined;
  const parentId = typeof rawParentId === 'number' && rawParentId > 0 ? rawParentId : undefined;
  return {
    id: typeof p?.id === 'number' ? p.id : 0,
    uname: typeof p?.uname === 'string' ? p.uname : '匿名用户',
    mid: typeof p?.mid === 'number' ? p.mid : (typeof p?.mid === 'string' ? Number(p.mid) : undefined),
    avatar: typeof p?.avatar === 'string' ? p.avatar : undefined,
    message: typeof p?.message === 'string' ? p.message : '',
    ctime: typeof p?.ctime === 'number' ? p.ctime : 0,
    like: typeof p?.like === 'number' ? p.like : 0,
    rcount: typeof p?.rcount === 'number' ? p.rcount : undefined,
    parentId,
    replyToName: typeof p?.replyToName === 'string' ? p.replyToName : undefined,
  };
}

const FOLLOWUP_PREVIEW_COUNT = 2;
const FOLLOWUP_SMALL_SHOW_ALL_COUNT = 3;

const FollowupList: React.FC<{
  oid?: number;
  rootId: number;
  parentId: number;
  totalCount: number;
  initialItems?: SidebarCommentItem[];
  prefetch?: boolean;
  showAvatars?: boolean;
  rootUname?: string;
}> = ({ oid, rootId, parentId, totalCount, initialItems, prefetch = false, showAvatars = false, rootUname }) => {
  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<SidebarCommentItem[]>(() => (Array.isArray(initialItems) ? initialItems : []));
  const [page, setPage] = useState(1);
  const prefetchDoneRef = useRef(false);
  const [serverHasMore, setServerHasMore] = useState(true);

  const initialKey = useMemo(() => {
    if (!Array.isArray(initialItems) || initialItems.length <= 0) return '';
    return initialItems
      .map((x) => (typeof x?.id === 'number' ? String(x.id) : ''))
      .filter(Boolean)
      .join('_');
  }, [initialItems]);

  const filterToThisParentThread = useCallback(
    (list: SidebarCommentItem[]) => {
      if (!Array.isArray(list) || list.length <= 0) return [];
      const byId = new Map<number, SidebarCommentItem>();
      list.forEach((x) => {
        if (x && typeof x.id === 'number') byId.set(x.id, x);
      });

      const belongs = (x: SidebarCommentItem): boolean => {
        if (!x || typeof x.id !== 'number') return false;
        if (x.id === parentId) return false;
        if (typeof x.parentId !== 'number') return false;
        if (x.parentId === parentId) return true;
        let p: number | undefined = x.parentId;
        let guard = 0;
        while (typeof p === 'number' && guard < 12) {
          if (p === parentId) return true;
          const parent = byId.get(p);
          if (!parent || typeof parent.parentId !== 'number') break;
          p = parent.parentId;
          guard += 1;
        }
        return false;
      };

      return list.filter(belongs);
    },
    [parentId]
  );

  const hasMore = useMemo(() => {
    if (totalCount > 0) return items.length < totalCount;
    return serverHasMore;
  }, [items.length, serverHasMore, totalCount]);

  useEffect(() => {
    // 当切换不同的 parent/root 时，重置状态
    setExpanded(false);
    setLoading(false);
    setLoadingMore(false);
    setError(null);
    setItems(Array.isArray(initialItems) ? initialItems : []);
    setPage(1);
    prefetchDoneRef.current = false;
    setServerHasMore(true);
  }, [parentId, rootId]);

  useEffect(() => {
    // initialItems 在父组件每次 render 可能都会生成新数组引用：这里仅同步内容，不重置 expanded
    if (expanded) return;
    if (!Array.isArray(initialItems) || initialItems.length <= 0) return;
    setItems((prev) => {
      if (!Array.isArray(prev) || prev.length <= 0) return initialItems;
      const seen = new Set<number>();
      prev.forEach((x) => {
        if (x && typeof x.id === 'number') seen.add(x.id);
      });
      const next = [...prev];
      initialItems.forEach((x) => {
        if (!x || typeof x.id !== 'number') return;
        if (seen.has(x.id)) return;
        seen.add(x.id);
        next.push(x);
      });
      return next;
    });
  }, [expanded, initialKey, initialItems]);

  useEffect(() => {
    // 一级页：预拉取前 N 条追评
    // 二级页：默认不预拉取，但当追评数量很少时直接拉全量以满足“少则全显示”
    if (!oid) return;
    if (!rootId || !parentId) return;
    if (expanded) return;
    if (!totalCount || totalCount <= 0) return;
    if (!prefetch && totalCount > FOLLOWUP_SMALL_SHOW_ALL_COUNT) return;
    if (prefetchDoneRef.current) return;
    if (items.length > 0) {
      prefetchDoneRef.current = true;
      return;
    }

    let cancelled = false;
    prefetchDoneRef.current = true;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const ps = prefetch ? FOLLOWUP_PREVIEW_COUNT : Math.min(totalCount, 20);
        const data = await fetchReplyReplies({ oid, type: 1, root: rootId, parent: parentId, pn: 1, ps });
        if (cancelled) return;
        const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
        const mapped = list.map(mapReplyToSidebarCommentItem);
        const filtered = filterToThisParentThread(mapped);
        setItems(filtered);
        setServerHasMore(list.length >= ps);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || '加载追评失败');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [expanded, items.length, oid, parentId, prefetch, rootId, totalCount]);

  useEffect(() => {
    if (!oid) return;
    if (!rootId || !parentId) return;
    // 优先展示 initialItems；只有当用户点击展开时才拉全量，避免二级页一屏触发多次网络请求
    if (!expanded) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        setPage(1);
        const ps = 20;
        const data = await fetchReplyReplies({ oid, type: 1, root: rootId, parent: parentId, pn: 1, ps });
        if (cancelled) return;
        const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
        const mapped = list.map(mapReplyToSidebarCommentItem);
        const filtered = filterToThisParentThread(mapped);
        setItems(filtered);
        setServerHasMore(list.length >= ps);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || '加载追评失败');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [expanded, oid, parentId, rootId]);

  const handleLoadMore = useCallback(() => {
    if (!oid) return;
    if (!hasMore) return;
    if (loading || loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    (async () => {
      try {
        const ps = 20;
        const data = await fetchReplyReplies({ oid, type: 1, root: rootId, parent: parentId, pn: nextPage, ps });
        const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
        const mapped = list.map(mapReplyToSidebarCommentItem);
        const filtered = filterToThisParentThread(mapped);
        if (list.length < ps) setServerHasMore(false);
        setItems((prev) => {
          const seen = new Set<number>();
          prev.forEach((x) => seen.add(x.id));
          const next = [...prev];
          filtered.forEach((x) => {
            if (!seen.has(x.id)) {
              seen.add(x.id);
              next.push(x);
            }
          });
          return next;
        });
        setPage(nextPage);
      } finally {
        setLoadingMore(false);
      }
    })();
  }, [hasMore, loading, loadingMore, oid, page, parentId, rootId]);

  const handleFollowupScroll = useCallback(
    (e: any) => {
      if (!expanded) return;
      if (!hasMore) return;
      if (loading || loadingMore) return;
      const ne = e?.nativeEvent;
      const layoutH = ne?.layoutMeasurement?.height || 0;
      const offsetY = ne?.contentOffset?.y || 0;
      const contentH = ne?.contentSize?.height || 0;
      if (layoutH + offsetY >= contentH - 40) {
        handleLoadMore();
      }
    },
    [expanded, handleLoadMore, hasMore, loading, loadingMore]
  );

  const isTotalKnown = totalCount > 0;
  const effectiveTotal = isTotalKnown ? totalCount : (Array.isArray(items) ? items.length : 0);
  if (!oid) return null;
  if (!expanded && items.length <= 0) return null;

  // 小量追评：直接全展示，不提供“展开”入口
  // total 未知时也做该处理，避免“只有两条追评仍显示加载更多/展开”的误判
  const showAllWhenCollapsed =
    !expanded &&
    ((isTotalKnown && effectiveTotal <= FOLLOWUP_SMALL_SHOW_ALL_COUNT) ||
      (!isTotalKnown && items.length <= FOLLOWUP_SMALL_SHOW_ALL_COUNT));
  const visibleItems = expanded || showAllWhenCollapsed ? items : items.slice(0, FOLLOWUP_PREVIEW_COUNT);
  const canExpand =
    !expanded &&
    !showAllWhenCollapsed &&
    (isTotalKnown ? effectiveTotal > visibleItems.length : hasMore);

  return (
    <View style={styles.followupBox}>
      <View style={styles.followupHeaderRow}>
        <Text style={styles.followupHint}>追评</Text>
        {isTotalKnown ? <Text style={styles.followupHint}>· {formatCount(effectiveTotal)}</Text> : null}
      </View>

      {!!error && !loading && (
        <Text style={styles.followupHint}>{error}</Text>
      )}

      {!error && visibleItems.length > 0 && (
        expanded ? (
          <ScrollView
            style={styles.followupScroll}
            contentContainerStyle={styles.followupScrollContent}
            nestedScrollEnabled
            scrollEventThrottle={16}
            onScroll={handleFollowupScroll}
          >
            {visibleItems.map((x) => {
              const isReplyToRoot = !!rootUname && !!x.replyToName && x.replyToName === rootUname;
              return (
                <View key={x.id} style={styles.followupItem}>
                  <View style={styles.followupItemRow}>
                    {showAvatars && (
                      <SmartImage
                      uri={x.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                      variant="avatar"
                      style={styles.followupAvatar}
                    />
                    )}
                    <View style={styles.followupItemBody}>
                      <Text style={styles.followupName} numberOfLines={1}>{x.uname}</Text>
                      {x.replyToName ? (
                        <Text style={styles.followupText}>
                          <Text style={styles.replyMetaText}> 回复 </Text>
                          <Text style={isReplyToRoot ? styles.atRootUserText : styles.atUserText}>@{x.replyToName}</Text>
                        </Text>
                      ) : null}
                      <EmojiText text={x.message || ''} textStyle={styles.followupText} atStyle={styles.atUserText} emojiMap={x.emojiMap} />
                    </View>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        ) : (
          <View style={styles.followupCollapsedList}>
            {visibleItems.map((x) => {
              const isReplyToRoot = !!rootUname && !!x.replyToName && x.replyToName === rootUname;
              return (
                <View key={x.id} style={styles.followupItem}>
                  <View style={styles.followupItemRow}>
                    {showAvatars && (
                      <SmartImage
                      uri={x.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                      variant="avatar"
                      style={styles.followupAvatar}
                    />
                    )}
                    <View style={styles.followupItemBody}>
                      <Text style={styles.followupName} numberOfLines={1}>{x.uname}</Text>
                      {x.replyToName ? (
                        <Text style={styles.followupText}>
                          <Text style={styles.replyMetaText}> 回复 </Text>
                          <Text style={isReplyToRoot ? styles.atRootUserText : styles.atUserText}>@{x.replyToName}</Text>
                        </Text>
                      ) : null}
                      <EmojiText text={x.message || ''} textStyle={styles.followupText} atStyle={styles.atUserText} />
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )
      )}

      {!loading && !error && canExpand && (
        <Pressable onPress={() => setExpanded(true)} style={styles.followupExpandBtn}>
          <Text style={styles.followupExpandText}>
            {isTotalKnown ? `展开 ${formatCount(effectiveTotal)} 条追评 ↓` : '展开追评 ↓'}
          </Text>
        </Pressable>
      )}

    </View>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  upNext,
  onSelectVideo,
  primaryInfo,
  onPressUser,
  mode = 'upnext',
  musicAid,
  musicCid,
  musicTagName,
  musicMusicId,
  musicJumpUrl,
  onMusicPlayingChange,
  subtitles,
  commentOid,
  comments,
  commentsLoading,
  commentsLoadingMore,
  commentsError,
  commentsTotal,
  commentsHasMore,
  commentsSort,
  onChangeCommentsSort,
  onLoadMoreComments,
  onBackFromComments,
  onBackFromMusic,
  onBackFromSubtitle,
  pages,
  currentCid,
  onSelectPage,
  collectionTitle,
  collectionItems,
  currentBvid,
  onSelectCollectionItem,
}) => {
  const [showPagesSheet, setShowPagesSheet] = useState(false);
  const [threadRoot, setThreadRoot] = useState<SidebarCommentItem | null>(null);
  const [threadReplies, setThreadReplies] = useState<SidebarCommentItem[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadLoadingMore, setThreadLoadingMore] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const [threadTotal, setThreadTotal] = useState<number | null>(null);
  const [threadPage, setThreadPage] = useState(1);
  const threadRootIdRef = useRef<number | null>(null);

  const commentsLoadMoreLockRef = useRef(false);
  const threadLoadMoreLockRef = useRef(false);

  useEffect(() => {
    if (!commentsLoadingMore && !commentsLoading) {
      commentsLoadMoreLockRef.current = false;
    }
  }, [commentsLoading, commentsLoadingMore]);

  useEffect(() => {
    if (!threadLoadingMore && !threadLoading) {
      threadLoadMoreLockRef.current = false;
    }
  }, [threadLoading, threadLoadingMore]);

  const threadTotalCount = useMemo(() => {
    if (typeof threadTotal === 'number') return threadTotal;
    if (typeof threadRoot?.rcount === 'number') return threadRoot.rcount;
    return null;
  }, [threadRoot?.rcount, threadTotal]);

  const threadHasMore = useMemo(() => {
    if (typeof threadTotalCount !== 'number') return false;
    return threadReplies.length < threadTotalCount;
  }, [threadReplies.length, threadTotalCount]);

  const threadRootId = threadRoot?.id;

  const threadGrouped = useMemo(() => {
    if (!threadRootId) {
      return {
        mainReplies: threadReplies,
        followupsByTopReplyId: new Map<number, SidebarCommentItem[]>(),
      };
    }

    const byId = new Map<number, SidebarCommentItem>();
    threadReplies.forEach((r) => {
      if (typeof r?.id === 'number') byId.set(r.id, r);
    });

    const followupsByTopReplyId = new Map<number, SidebarCommentItem[]>();

    const resolveTopReplyId = (r: SidebarCommentItem): number | undefined => {
      // 追评可能是对“对楼主的回复”的追评，也可能是对追评的追评：沿父链找到 parentId==root 的那条顶层回复
      let current: SidebarCommentItem | undefined = r;
      let parentId = current?.parentId;
      let guard = 0;
      while (typeof parentId === 'number' && parentId !== threadRootId && guard < 12) {
        const parent = byId.get(parentId);
        if (!parent) break;
        current = parent;
        parentId = current?.parentId;
        guard += 1;
      }
      if (typeof parentId === 'number' && parentId === threadRootId && current && typeof current.id === 'number') {
        return current.id;
      }
      // 回退：挂到直接 parentId 上（至少别吞）
      if (typeof r.parentId === 'number') return r.parentId;
      return undefined;
    };

    threadReplies.forEach((r) => {
      if (!r || typeof r.id !== 'number') return;
      if (typeof r.parentId !== 'number') return;
      if (r.parentId === threadRootId) return; // 对楼主的回复

      const topId = resolveTopReplyId(r);
      if (!topId || topId === threadRootId) return;
      const arr = followupsByTopReplyId.get(topId) || [];
      arr.push(r);
      followupsByTopReplyId.set(topId, arr);
    });

    const mainReplies = threadReplies.filter((r) => !r.parentId || r.parentId === threadRootId);

    return { mainReplies, followupsByTopReplyId };
  }, [threadReplies, threadRootId]);

  const hasMultiPages = Array.isArray(pages) && pages.length > 1;
  const hasCollection = Array.isArray(collectionItems) && collectionItems.length > 0;
  const hasPlaylist = hasMultiPages || hasCollection;

  useEffect(() => {
    threadRootIdRef.current = threadRoot ? threadRoot.id : null;
  }, [threadRoot?.id]);

  useEffect(() => {
    if (mode !== 'upnext' && showPagesSheet) {
      setShowPagesSheet(false);
    }
  }, [mode, showPagesSheet]);

  useEffect(() => {
    if (mode !== 'comments') {
      setThreadRoot(null);
      setThreadReplies([]);
      setThreadError(null);
      setThreadTotal(null);
      setThreadPage(1);
      setThreadLoading(false);
      setThreadLoadingMore(false);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'comments') return;
    if (!threadRoot) return;

    const rootId = threadRoot.id;
    threadRootIdRef.current = rootId;

    if (!commentOid) {
      setThreadReplies([]);
      setThreadTotal(null);
      setThreadError('无法获取评论区 id');
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setThreadLoading(true);
        setThreadLoadingMore(false);
        setThreadError(null);
        setThreadTotal(null);
        setThreadPage(1);

        const data = await fetchReplyReplies({ oid: commentOid, type: 1, root: rootId, pn: 1, ps: 20 });
        if (cancelled) return;
        if (threadRootIdRef.current !== rootId) return;

        const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
        const mapped: SidebarCommentItem[] = list.map(mapReplyToSidebarCommentItem);
        const totalCount: number =
          (data && (data.page?.count as number | undefined)) ||
          (typeof threadRoot.rcount === 'number' ? threadRoot.rcount : mapped.length);

        setThreadReplies(mapped);
        setThreadTotal(typeof totalCount === 'number' ? totalCount : mapped.length);
      } catch (e: any) {
        if (!cancelled) {
          setThreadError(e?.message || '加载回复失败');
        }
      } finally {
        if (!cancelled) {
          setThreadLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [commentOid, mode, threadRoot?.id]);

  const handleLoadMoreThread = useCallback(() => {
    const rootId = threadRoot?.id;
    if (mode !== 'comments') return;
    if (!rootId) return;
    if (!commentOid) return;
    if (threadLoading || threadLoadingMore) return;

    if (typeof threadTotalCount === 'number' && threadReplies.length >= threadTotalCount) {
      return;
    }

    const nextPage = threadPage + 1;
    setThreadLoadingMore(true);

    (async () => {
      try {
        const data = await fetchReplyReplies({ oid: commentOid, type: 1, root: rootId, pn: nextPage, ps: 20 });
        if (threadRootIdRef.current !== rootId) return;

        const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
        const mapped: SidebarCommentItem[] = list.map(mapReplyToSidebarCommentItem);

        setThreadReplies((prev) => {
          const seen = new Set<number>();
          prev.forEach((x) => seen.add(x.id));
          const next = [...prev];
          mapped.forEach((x) => {
            if (!seen.has(x.id)) {
              seen.add(x.id);
              next.push(x);
            }
          });
          return next;
        });

        const totalCount: number | undefined = data && (data.page?.count as number | undefined);
        if (typeof totalCount === 'number') {
          setThreadTotal(totalCount);
        }
        setThreadPage(nextPage);
      } catch (e: any) {
        setThreadError(e?.message || '加载更多失败');
      } finally {
        setThreadLoadingMore(false);
      }
    })();
  }, [commentOid, mode, threadLoading, threadLoadingMore, threadPage, threadReplies.length, threadRoot?.id, threadTotalCount]);

  const handleCommentsScroll = useCallback(
    (e: any) => {
      if (!onLoadMoreComments) return;
      if (commentsLoading || commentsLoadingMore) return;
      if (!commentsHasMore) return;
      if (commentsLoadMoreLockRef.current) return;
      const ne = e?.nativeEvent;
      const layoutH = ne?.layoutMeasurement?.height || 0;
      const offsetY = ne?.contentOffset?.y || 0;
      const contentH = ne?.contentSize?.height || 0;
      if (layoutH + offsetY >= contentH - 120) {
        commentsLoadMoreLockRef.current = true;
        onLoadMoreComments();
      }
    },
    [commentsHasMore, commentsLoading, commentsLoadingMore, onLoadMoreComments]
  );

  const handleThreadScroll = useCallback(
    (e: any) => {
      if (threadLoading || threadLoadingMore) return;
      if (!threadHasMore) return;
      if (threadLoadMoreLockRef.current) return;
      const ne = e?.nativeEvent;
      const layoutH = ne?.layoutMeasurement?.height || 0;
      const offsetY = ne?.contentOffset?.y || 0;
      const contentH = ne?.contentSize?.height || 0;
      if (layoutH + offsetY >= contentH - 120) {
        threadLoadMoreLockRef.current = true;
        handleLoadMoreThread();
      }
    },
    [handleLoadMoreThread, threadHasMore, threadLoading, threadLoadingMore]
  );

  const currentPageIndex =
    hasMultiPages && currentCid
      ? pages!.findIndex((p) => p.cid === currentCid)
      : -1;

  let triggerMainText = '';
  if (hasCollection && collectionItems && collectionItems.length > 0) {
    triggerMainText += `合辑 · ${collectionItems.length}`;
  }
  if (hasMultiPages && pages && pages.length > 1) {
    if (triggerMainText) triggerMainText += ' · ';
    triggerMainText += `分P · ${pages.length}`;
  }
  if (!triggerMainText && hasMultiPages && pages) {
    triggerMainText = `分P · ${pages.length}`;
  }
  const currentPartSuffix =
    currentPageIndex >= 0 && pages
      ? ` · 正在播放 P${pages[currentPageIndex].page}`
      : '';

  return (
    <View style={[styles.root, mode === 'music' ? styles.rootNoPadding : null]}>
      {mode === 'upnext' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>为你推荐</Text>
          <View style={styles.upnextList}>
            {upNext.map((v) => (
              <Pressable key={v.bvid} style={styles.card} onPress={() => onSelectVideo(v)}>
                <View style={styles.thumbBox}>
                  <SmartImage uri={v.cover} variant="cover" style={styles.thumbImg} />
                  {!!v.duration && (
                    <View style={styles.durationPill}>
                      <Text style={styles.durationText}>{formatDuration(v.duration)}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.cardInfo}>
                  <View style={styles.cardMetaLeft} />
                  <View style={styles.cardMetaRight}>
                    <Text style={styles.cardTitle} numberOfLines={2}>{v.title}</Text>
                    <View style={styles.metaRow}>
                      <Text style={styles.metaText} numberOfLines={1}>{v.upName}</Text>
                      <View style={styles.dot} />
                      <Text style={styles.metaText}>{formatCount(v.play)}播放</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      {mode === 'music' && typeof musicAid === 'number' && typeof musicCid === 'number' && (
        <MusicPanel
          aid={musicAid}
          cid={musicCid}
          bgmTagName={musicTagName}
          bgmMusicId={musicMusicId}
          bgmJumpUrl={musicJumpUrl}
          onPlayingChange={onMusicPlayingChange}
          onBack={() => (onBackFromMusic ? onBackFromMusic() : onBackFromComments())}
        />
      )}

      {mode === 'subtitle' && (
        <SubtitlePanel
          subtitles={subtitles || []}
          aid={primaryInfo?.aid || 0}
          cid={currentCid || 0}
          bvid={currentBvid || ''}
          onBack={() => (onBackFromSubtitle ? onBackFromSubtitle() : null)}
        />
      )}

      {mode === 'desc' && (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionTitle}>简介</Text>
          <View style={styles.descBox}>
            <Text style={styles.descTitle}>{primaryInfo?.title || ''}</Text>
            <View style={styles.rowBetween}>
              <Text style={styles.subMeta}>UP · {primaryInfo?.upName || ''}</Text>
              <Text style={styles.subMeta}>{primaryInfo?.tag || ''}</Text>
            </View>
            <View style={styles.rowBetween}>
              <Text style={styles.subMeta}>{formatDuration(primaryInfo?.duration || 0)}</Text>
              <Text style={styles.subMeta}>{formatCount(primaryInfo?.playCount || 0)}播放 · {formatCount(primaryInfo?.danmakuCount || 0)}弹幕</Text>
            </View>
            <Text style={styles.descText}>{primaryInfo?.desc || ''}</Text>
          </View>
        </ScrollView>
      )}

      {mode === 'comments' && (
        <View style={styles.commentsRoot}>
          {!threadRoot ? (
            <CommentsPanel
              comments={comments}
              loading={commentsLoading}
              loadingMore={commentsLoadingMore}
              error={commentsError}
              total={commentsTotal}
              commentOid={commentOid}
              sort={commentsSort}
              onChangeSort={onChangeCommentsSort}
              hasMore={commentsHasMore}
              onLoadMore={onLoadMoreComments}
              onEnterThread={(root) => setThreadRoot(root as any)}
              FollowupListComponent={FollowupList as any}
              onPressUser={onPressUser}
              onBack={onBackFromComments}
            />
          ) : (
            <>
              <View style={styles.commentsHeader}>
                <Pressable style={styles.backBtn} onPress={() => setThreadRoot(null)}>
                  <MaterialCommunityIcons name="arrow-left" size={18} color="#ddd" />
                  <Text style={styles.backText}>评论</Text>
                </Pressable>
                <Text style={styles.sectionTitle}>回复{typeof threadTotalCount === 'number' ? ` · ${threadTotalCount}` : ''}</Text>
                <Pressable style={styles.closeBtn} onPress={onBackFromComments}>
                  <MaterialCommunityIcons name="close" size={18} color="#ddd" />
                  <Text style={styles.closeText}>关闭</Text>
                </Pressable>
              </View>

              {threadLoading && (
                <View style={styles.centerBox}>
                  <ActivityIndicator color={colors.accent} />
                  <Text style={styles.hintText}>加载中...</Text>
                </View>
              )}
              {!!threadError && !threadLoading && (
                <View style={styles.centerBox}>
                  <Text style={styles.hintText}>加载失败：{threadError}</Text>
                </View>
              )}
              {!threadLoading && !threadError && (
                <View style={styles.threadPage}>
                  <View style={styles.threadRootPinned}>
                    <View style={styles.threadRootCard}>
                      <Pressable
                        onPress={() => {
                          const m = typeof (threadRoot as any)?.mid === 'number' ? (threadRoot as any).mid : NaN;
                          if (Number.isFinite(m) && m > 0) onPressUser && onPressUser(m);
                        }}
                        disabled={!(typeof (threadRoot as any)?.mid === 'number' && Number.isFinite((threadRoot as any).mid) && (threadRoot as any).mid > 0)}
                      >
                        <SmartImage
                          uri={threadRoot.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                          variant="avatar"
                          style={styles.commentAvatar}
                        />
                      </Pressable>
                      <View style={styles.commentBody}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.commentName} numberOfLines={1}>{threadRoot.uname}</Text>
                          <Text style={styles.commentLike}>{formatCount(threadRoot.like)}</Text>
                        </View>
                        <EmojiText text={threadRoot.message || ''} textStyle={styles.commentText} atStyle={styles.atUserText} emojiMap={threadRoot.emojiMap} />
                      </View>
                    </View>
                  </View>

                  <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.threadContentScrollable}
                    scrollEventThrottle={16}
                    onScroll={handleThreadScroll}
                  >
                    <View style={styles.threadList}>
                      {threadGrouped.mainReplies.map((r) => {
                        const followups = threadGrouped.followupsByTopReplyId.get(r.id) || [];
                        const previewFromApi = Array.isArray((r as any)?.previewReplies)
                          ? ((r as any).previewReplies as any[]).map(mapPreviewToSidebarCommentItem).filter((x) => x.id)
                          : [];
                        const initialItems = (() => {
                          const seen = new Set<number>();
                          const merged: SidebarCommentItem[] = [];
                          [...followups, ...previewFromApi].forEach((x) => {
                            if (!x || typeof x.id !== 'number' || x.id <= 0) return;
                            if (seen.has(x.id)) return;
                            seen.add(x.id);
                            merged.push(x);
                          });
                          return merged;
                        })();

                        const apiTotal = typeof r.rcount === 'number' ? r.rcount : 0;
                        // r.rcount 可能为 0 但服务端仍有追评：此时把 totalCount 视为未知(0)，允许“展开追评”并触底继续拉
                        const followupTotal = apiTotal > 0 ? Math.max(apiTotal, initialItems.length) : 0;
                        const shouldRenderFollowups = initialItems.length > 0 || apiTotal > 0;

                        return (
                        <View key={r.id} style={styles.threadReplyItem}>
                          <View style={styles.threadGuide}>
                            <View style={styles.threadGuideVertical} />
                            <View style={styles.threadGuideHorizontal} />
                          </View>
                          <Pressable
                            onPress={() => {
                              const m = typeof (r as any)?.mid === 'number' ? (r as any).mid : NaN;
                              if (Number.isFinite(m) && m > 0) onPressUser && onPressUser(m);
                            }}
                            disabled={!(typeof (r as any)?.mid === 'number' && Number.isFinite((r as any).mid) && (r as any).mid > 0)}
                          >
                            <SmartImage
                              uri={r.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                              variant="avatar"
                              style={styles.threadAvatar}
                            />
                          </Pressable>
                          <View style={styles.threadReplyBody}>
                            <View style={styles.rowBetween}>
                              <Text style={styles.commentName} numberOfLines={1}>{r.uname}</Text>
                              <Text style={styles.commentLike}>{formatCount(r.like)}</Text>
                            </View>
                            <EmojiText text={r.message || ''} textStyle={styles.commentText} atStyle={styles.atUserText} emojiMap={r.emojiMap} />
                            {shouldRenderFollowups && (
                              <FollowupList
                                oid={commentOid}
                                rootId={threadRoot.id}
                                parentId={r.id}
                                totalCount={followupTotal}
                                initialItems={initialItems}
                                showAvatars
                                rootUname={threadRoot.uname}
                              />
                            )}
                          </View>
                        </View>
                        );
                      })}
                    </View>

                    {threadLoadingMore && (
                      <View style={styles.centerBox}>
                        <ActivityIndicator color={colors.accent} />
                        <Text style={styles.hintText}>加载中...</Text>
                      </View>
                    )}
                  </ScrollView>
                </View>
              )}
            </>
          )}
        </View>
      )}

      {hasPlaylist && mode === 'upnext' && (
        <View style={styles.pagesTriggerContainer}>
          <Pressable style={styles.pagesTrigger} onPress={() => setShowPagesSheet(true)}>
            <MaterialCommunityIcons name="playlist-play" size={16} color={colors.accent} />
            <Text style={styles.pagesTriggerText} numberOfLines={1}>
              {triggerMainText || '播放列表'}
              {currentPartSuffix}
            </Text>
            <MaterialCommunityIcons name="chevron-up" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>
      )}

      {hasPlaylist && mode === 'upnext' && showPagesSheet && (
        <View style={styles.pagesSheetOverlay} pointerEvents="box-none">
          <Pressable style={styles.pagesSheetMask} onPress={() => setShowPagesSheet(false)} />
          <View style={styles.pagesSheet}>
            <View style={styles.pagesSheetHandleRow}>
              <View style={styles.pagesSheetHandle} />
            </View>
            <View style={styles.pagesSheetHeader}>
              <View>
                <Text style={styles.pagesSheetTitle}>
                  {collectionTitle
                    ? `合辑 · ${collectionTitle}`
                    : hasMultiPages
                    ? '分P 播放列表'
                    : '播放列表'}
                </Text>
                {!!collectionTitle && (
                  <Text style={styles.pagesSheetSubTitle}>该视频来自合集或播放列表</Text>
                )}
              </View>
              <Pressable onPress={() => setShowPagesSheet(false)} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={18} color={colors.textSecondary} />
              </Pressable>
            </View>
            <View style={styles.pagesControlBar}>
              <MaterialCommunityIcons name="repeat" size={18} color={colors.textPrimary} />
              <MaterialCommunityIcons name="shuffle-variant" size={18} color={colors.textPrimary} />
            </View>
            <ScrollView style={styles.pagesScroll} contentContainerStyle={styles.pagesScrollContent}>
              {hasCollection && collectionItems && collectionItems.length > 0 && (
                <>
                  <Text style={styles.playlistSectionTitle}>合辑</Text>
                  {collectionItems.map((item) => {
                    const isCurrent =
                      (currentBvid && item.bvid === currentBvid) || false;
                    const key = item.bvid || (item.aid ? String(item.aid) : undefined) || item.title;
                    return (
                      <Pressable
                        key={key}
                        style={[styles.collectionRow, isCurrent && styles.collectionRowActive]}
                        onPress={() => {
                          setShowPagesSheet(false);
                          onSelectCollectionItem && onSelectCollectionItem(item);
                        }}
                      >
                        <MaterialCommunityIcons
                          name="drag-vertical"
                          size={16}
                          color={colors.textSecondary}
                          style={styles.collectionDragIcon}
                        />
                        <View style={styles.collectionInfo}>
                          <Text
                            numberOfLines={2}
                            style={[
                              styles.collectionTitle,
                              isCurrent && styles.collectionTitleActive,
                            ]}
                          >
                            {item.title}
                          </Text>
                          {!!item.duration && (
                            <Text style={styles.collectionMeta}>{formatDuration(item.duration)}</Text>
                          )}
                        </View>
                        {isCurrent && (
                          <MaterialCommunityIcons
                            name="equalizer"
                            size={16}
                            color={colors.accent}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </>
              )}

              {hasMultiPages && pages && pages.length > 0 && (
                <>
                  <Text style={styles.playlistSectionTitle}>分P</Text>
                  {pages.map((p) => {
                    const active = currentCid === p.cid;
                    return (
                      <Pressable
                        key={p.cid}
                        style={[styles.pageItem, active && styles.pageItemActive]}
                        onPress={() => {
                          setShowPagesSheet(false);
                          onSelectPage && onSelectPage(p);
                        }}
                      >
                        <Text style={[styles.pageIndex, active && styles.pageIndexActive]}>P{p.page}</Text>
                        <View style={styles.pageInfo}>
                          <Text
                            numberOfLines={2}
                            style={[styles.pageTitle, active && styles.pageTitleActive]}
                          >
                            {p.part || `P${p.page}`}
                          </Text>
                          {!!p.duration && (
                            <Text style={styles.pageMeta}>{formatDuration(p.duration)}</Text>
                          )}
                        </View>
                        {active && (
                          <MaterialCommunityIcons
                            name="equalizer"
                            size={16}
                            color={colors.accent}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
};

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds <= 0) return '';
  const s = Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0');
  const m = Math.floor((seconds / 60) % 60)
    .toString()
    .padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  if (h > 0) {
    return `${h}:${m}:${s}`;
  }
  return `${m}:${s}`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    paddingVertical: 12,
    paddingHorizontal: 12,
    position: 'relative',
  },
  rootNoPadding: {
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  upnextList: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  thumbBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 11,
    color: '#fff',
  },
  cardInfo: {
    flexDirection: 'row',
    padding: 10,
    columnGap: 10,
  },
  cardMetaLeft: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  cardMetaRight: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#555',
    marginHorizontal: 6,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  descBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    gap: 8,
  },
  descTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  subMeta: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  descText: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textPrimary,
    marginTop: 6,
  },
  commentsRoot: {
    flex: 1,
  },
  commentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commentsToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
    marginBottom: 8,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  sortPillActive: {
    backgroundColor: 'rgba(251, 114, 153, 0.15)',
    borderColor: 'rgba(251, 114, 153, 0.35)',
  },
  sortText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  sortTextActive: {
    color: colors.accent,
    fontWeight: '600',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  backText: {
    color: '#ddd',
    fontSize: 12,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  hintText: {
    marginTop: 8,
    color: colors.textSecondary,
  },
  commentsContent: {
    paddingBottom: 40,
    gap: 10,
  },
  commentBlock: {
    marginBottom: 4,
  },
  rootRow: {
    flexDirection: 'row',
    columnGap: 12,
  },
  avatarBox: {
    width: 40,
    alignItems: 'center',
  },
  rootAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 2,
    borderColor: colors.background,
  },
  threadSpine: {
    width: 2,
    flexGrow: 1,
    marginTop: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  threadSpineHidden: {
    backgroundColor: 'transparent',
  },
  contentBox: {
    flex: 1,
    paddingBottom: 12,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  rootActions: {
    marginTop: 6,
    flexDirection: 'row',
    columnGap: 12,
  },
  actionText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  subList: {
    paddingLeft: 40,
    marginTop: 8,
    gap: 10,
  },
  subItem: {
    flexDirection: 'row',
    columnGap: 10,
    alignItems: 'flex-start',
  },
  subAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
  },
  subContent: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  replyMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginBottom: 2,
  },
  subUserName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  replyMetaText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  atUserText: {
    fontSize: 12,
    color: colors.accent,
  },
  atRootUserText: {
    fontSize: 12,
    color: 'rgba(251, 114, 153, 0.65)',
  },
  subText: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  subActions: {
    marginTop: 4,
    flexDirection: 'row',
    columnGap: 12,
  },
  subActionText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  followupBox: {
    marginTop: 6,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  followupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 6,
    marginBottom: 6,
  },
  followupHint: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  followupScroll: {
    maxHeight: 120,
  },
  followupScrollContent: {
    gap: 8,
    paddingBottom: 2,
  },
  followupCollapsedList: {
    gap: 8,
  },
  followupItem: {
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  followupItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    columnGap: 8,
  },
  followupAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    marginTop: 2,
  },
  followupItemBody: {
    flex: 1,
    minWidth: 0,
  },
  followupName: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  followupText: {
    fontSize: 12,
    color: colors.textPrimary,
    marginTop: 2,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  followupExpandBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  followupExpandText: {
    fontSize: 12,
    color: colors.accent,
  },
  collapseBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  collapseBtnDisabled: {
    opacity: 0.55,
  },
  collapseText: {
    fontSize: 12,
    color: colors.accent,
    marginLeft: 8,
  },
  commentItem: {
    flexDirection: 'row',
    paddingVertical: 8,
    columnGap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  commentAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
  },
  commentBody: {
    flex: 1,
  },
  commentName: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  commentLike: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  commentText: {
    fontSize: 14,
    color: colors.textPrimary,
    marginTop: 2,
  },
  replyPreviewBar: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  replyPreviewBarDisabled: {
    opacity: 0.6,
  },
  replyPreviewAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  replyPreviewAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.background,
  },
  replyPreviewText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginRight: 4,
  },
  closeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  closeText: {
    color: '#ddd',
    fontSize: 12,
  },
  threadContent: {
    paddingBottom: 40,
    gap: 10,
  },
  threadPage: {
    flex: 1,
  },
  threadRootPinned: {
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  threadContentScrollable: {
    paddingTop: 10,
    paddingBottom: 40,
    gap: 10,
  },
  threadRootCard: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 8,
    columnGap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  threadList: {
    gap: 10,
  },
  threadReplyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 8,
    columnGap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSoft,
  },
  threadGuide: {
    width: 18,
    position: 'relative',
    marginTop: 2,
  },
  threadGuideVertical: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 8,
    width: 1,
    backgroundColor: colors.borderSoft,
  },
  threadGuideHorizontal: {
    position: 'absolute',
    top: 16,
    left: 8,
    right: 0,
    height: 1,
    backgroundColor: colors.borderSoft,
  },
  threadAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    marginTop: 2,
  },
  threadReplyBody: {
    flex: 1,
  },
  loadMoreBtn: {
    alignSelf: 'center',
    marginTop: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  loadMoreText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  pagesTriggerContainer: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
  },
  pagesTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  pagesTriggerText: {
    flex: 1,
    marginHorizontal: 8,
    fontSize: 12,
    color: colors.textSecondary,
  },
  pagesSheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
  },
  pagesSheetMask: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  pagesSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 12,
    maxHeight: 420,
  },
  pagesSheetHandleRow: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  pagesSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  pagesSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  pagesSheetTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  pagesScroll: {
    maxHeight: 360,
  },
  pagesScrollContent: {
    paddingHorizontal: 8,
    paddingBottom: 16,
  },
  pagesControlBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  pageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
  },
  pageItemActive: {
    backgroundColor: 'rgba(251, 114, 153, 0.15)',
  },
  pageIndex: {
    width: 32,
    textAlign: 'center',
    fontSize: 12,
    color: colors.textSecondary,
  },
  pageIndexActive: {
    color: colors.accent,
    fontWeight: '600',
  },
  pageInfo: {
    flex: 1,
    paddingHorizontal: 4,
  },
  pageTitle: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  pageTitleActive: {
    color: colors.accent,
  },
  pageMeta: {
    marginTop: 2,
    fontSize: 11,
    color: colors.textSecondary,
  },
  pagesSheetSubTitle: {
    marginTop: 2,
    fontSize: 11,
    color: colors.textSecondary,
  },
  playlistSectionTitle: {
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 12,
    fontSize: 12,
    color: colors.textSecondary,
  },
  collectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
  },
  collectionRowActive: {
    backgroundColor: 'rgba(251, 114, 153, 0.15)',
  },
  collectionDragIcon: {
    width: 28,
    textAlign: 'center',
    marginRight: 4,
  },
  collectionInfo: {
    flex: 1,
    paddingHorizontal: 4,
  },
  collectionTitle: {
    fontSize: 13,
    color: colors.textPrimary,
  },
  collectionTitleActive: {
    color: colors.accent,
  },
  collectionMeta: {
    marginTop: 2,
    fontSize: 11,
    color: colors.textSecondary,
  },
});
