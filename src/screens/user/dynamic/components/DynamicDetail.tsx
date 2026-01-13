import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Pressable,
  ScrollView,
  Image,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import SmartImage from '@components/SmartImage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../../../theme/colors';
import { fetchReplies, fetchReplyReplies } from '../../../../api/bilibili';
import { EmojiText } from '../../../../components/EmojiText';
import { extractReplyEmojiMap } from '../../../../utils/biliEmoji';
import { useReducedMotionFlag } from '../../../../utils/motion';

const COLORS = {
  bg: colors.background,
  card: colors.surface,
  textMain: colors.textPrimary,
  textSub: colors.textSecondary,
  border: colors.borderSoft,
  brand: '#FB7299',
};

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const RIGHT_COL_WIDTH = SCREEN_WIDTH * 0.25;

// 主体类型枚举
const MAJOR_TYPE = {
  NONE: 'MAJOR_TYPE_NONE',
  OPUS: 'MAJOR_TYPE_OPUS',
  ARCHIVE: 'MAJOR_TYPE_ARCHIVE',
  DRAW: 'MAJOR_TYPE_DRAW',
  ARTICLE: 'MAJOR_TYPE_ARTICLE',
  MUSIC: 'MAJOR_TYPE_MUSIC',
  LIVE: 'MAJOR_TYPE_LIVE',
  LIVE_RCMD: 'MAJOR_TYPE_LIVE_RCMD',
  PGC: 'MAJOR_TYPE_PGC',
  COMMON: 'MAJOR_TYPE_COMMON',
};

// 评论类型枚举
const COMMENT_TYPE = {
  VIDEO: 1,
  TOPIC: 11,  // 话题
  ACTIVITY: 17, // 动态
  ARTICLE: 12, // 专栏
  PHOTO: 11, // 相簿
};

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
  previewReplies?: SidebarCommentItem[];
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

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

interface DynamicDetailProps {
  item: any;
  onClose: () => void;
  onPressUser?: (mid: number) => void;
}

export default function DynamicDetail({ item, onClose, onPressUser }: DynamicDetailProps) {
  const detailAnim = useRef(new Animated.Value(1)).current;
  const isFirstMount = useRef(true);
  const reduceMotion = useReducedMotionFlag();

  // 评论区状态
  const [comments, setComments] = useState<SidebarCommentItem[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [commentsTotal, setCommentsTotal] = useState<number>(0);
  const [commentsHasMore, setCommentsHasMore] = useState(true);
  const [commentsSort, setCommentsSort] = useState<0 | 2>(2); // 2=热度, 0=最新
  const [commentsPage, setCommentsPage] = useState(1);
  const loadMoreLockRef = useRef(false);

  // 展开的回复状态 { [rootId]: { items, page, hasMore, loading, loadingMore } }
  const [expandedReplies, setExpandedReplies] = useState<Record<number, {
    items: SidebarCommentItem[];
    page: number;
    hasMore: boolean;
    loading: boolean;
    loadingMore: boolean;
  }>>({});

  // 获取动态的评论区 oid 和 type
  // 动态评论区的 oid 来自 basic.comment_id_str
  // type 来自 basic.comment_type
  const commentOid = useMemo(() => {
    // 首选：basic.comment_id_str
    const basicId = item?.basic?.comment_id_str;
    if (basicId) {
      const num = Number(basicId);
      if (Number.isFinite(num) && num > 0) return num;
    }
    // 备选：basic.rid_str
    const ridStr = item?.basic?.rid_str;
    if (ridStr) {
      const num = Number(ridStr);
      if (Number.isFinite(num) && num > 0) return num;
    }
    return null;
  }, [item]);

  // 评论区类型
  const commentType = useMemo(() => {
    // 优先使用 basic.comment_type
    const ct = item?.basic?.comment_type;
    if (typeof ct === 'number' && ct > 0) return ct;
    // 默认动态类型为 17
    return COMMENT_TYPE.ACTIVITY;
  }, [item]);

  useEffect(() => {
    if (isFirstMount.current) {
      if (reduceMotion) {
        detailAnim.setValue(1);
      } else {
        detailAnim.setValue(0);
        Animated.spring(detailAnim, {
          toValue: 1,
          tension: 65,
          friction: 10,
          useNativeDriver: true,
        }).start();
      }
      isFirstMount.current = false;
    }
  }, [reduceMotion]);

  // 加载评论
  const loadComments = useCallback(async (page: number = 1, sort: 0 | 2 = commentsSort) => {
    if (!commentOid) {
      console.log('[DynamicDetail] No commentOid, skipping load');
      return;
    }
    console.log('[DynamicDetail] Loading comments', { oid: commentOid, type: commentType, page, sort });
    if (page === 1) {
      setCommentsLoading(true);
      setCommentsError(null);
    } else {
      setCommentsLoadingMore(true);
    }

    try {
      // 使用动态自带的评论类型
      const data = await fetchReplies({ oid: commentOid, type: commentType, pn: page, ps: 20, sort });
      console.log('[DynamicDetail] Comments loaded', { replies: data?.replies?.length, total: data?.page?.count });
      const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
      const mapped = list.map(mapReplyToSidebarCommentItem);
      const total = data?.page?.count || data?.page?.acount || 0;

      if (page === 1) {
        setComments(mapped);
      } else {
        setComments(prev => {
          const seen = new Set(prev.map(c => c.id));
          return [...prev, ...mapped.filter(c => !seen.has(c.id))];
        });
      }

      setCommentsTotal(total);
      setCommentsHasMore(list.length >= 20);
      setCommentsPage(page);
    } catch (e: any) {
      setCommentsError(e?.message || '加载评论失败');
    } finally {
      setCommentsLoading(false);
      setCommentsLoadingMore(false);
      loadMoreLockRef.current = false;
    }
  }, [commentOid, commentType, commentsSort]);

  // 初始加载评论
  useEffect(() => {
    if (commentOid) {
      loadComments(1, commentsSort);
    }
  }, [commentOid, commentType, commentsSort]);

  // 切换排序
  const handleChangeSort = useCallback((sort: 0 | 2) => {
    if (sort === commentsSort) return;
    setCommentsSort(sort);
    setComments([]);
    setCommentsPage(1);
    loadComments(1, sort);
  }, [commentsSort, loadComments]);

  // 加载更多评论
  const handleLoadMore = useCallback(() => {
    if (!commentsHasMore || commentsLoading || commentsLoadingMore || loadMoreLockRef.current) return;
    loadMoreLockRef.current = true;
    loadComments(commentsPage + 1, commentsSort);
  }, [commentsHasMore, commentsLoading, commentsLoadingMore, commentsPage, commentsSort, loadComments]);

  // 滚动到底部时加载更多
  const handleScroll = useCallback((e: any) => {
    if (!commentsHasMore || commentsLoading || commentsLoadingMore || loadMoreLockRef.current) return;
    const ne = e?.nativeEvent;
    const layoutH = ne?.layoutMeasurement?.height || 0;
    const offsetY = ne?.contentOffset?.y || 0;
    const contentH = ne?.contentSize?.height || 0;
    if (layoutH + offsetY >= contentH - 120) {
      handleLoadMore();
    }
  }, [commentsHasMore, commentsLoading, commentsLoadingMore, handleLoadMore]);

  // 加载评论的回复（展开）
  const handleExpandReplies = useCallback(async (rootComment: SidebarCommentItem) => {
    if (!commentOid || !rootComment.id) return;
    const rootId = rootComment.id;
    const existing = expandedReplies[rootId];

    // 如果正在加载，忽略
    if (existing?.loading || existing?.loadingMore) return;

    // 如果未展开，开始加载
    if (!existing) {
      setExpandedReplies(prev => ({
        ...prev,
        [rootId]: { items: [], page: 1, hasMore: true, loading: true, loadingMore: false }
      }));

      try {
        const data = await fetchReplyReplies({
          oid: commentOid,
          type: commentType,
          root: rootId,
          pn: 1,
          ps: 20,
        });
        const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
        const mapped = list.map(mapReplyToSidebarCommentItem);
        setExpandedReplies(prev => ({
          ...prev,
          [rootId]: {
            items: mapped,
            page: 1,
            hasMore: list.length >= 20,
            loading: false,
            loadingMore: false,
          }
        }));
      } catch (e: any) {
        console.log('[DynamicDetail] Failed to load replies', e?.message);
        setExpandedReplies(prev => {
          const next = { ...prev };
          delete next[rootId];
          return next;
        });
      }
    }
  }, [commentOid, commentType, expandedReplies]);

  // 加载更多回复（内部滚动触发）
  const handleLoadMoreReplies = useCallback(async (rootId: number) => {
    if (!commentOid) return;
    const existing = expandedReplies[rootId];
    if (!existing || !existing.hasMore || existing.loading || existing.loadingMore) return;

    const nextPage = existing.page + 1;
    setExpandedReplies(prev => ({
      ...prev,
      [rootId]: { ...prev[rootId], loadingMore: true }
    }));

    try {
      const data = await fetchReplyReplies({
        oid: commentOid,
        type: commentType,
        root: rootId,
        pn: nextPage,
        ps: 20,
      });
      const list: any[] = Array.isArray(data?.replies) ? data.replies : [];
      const mapped = list.map(mapReplyToSidebarCommentItem);

      setExpandedReplies(prev => {
        const old = prev[rootId];
        if (!old) return prev;
        const seen = new Set(old.items.map(x => x.id));
        const newItems = mapped.filter(x => !seen.has(x.id));
        return {
          ...prev,
          [rootId]: {
            items: [...old.items, ...newItems],
            page: nextPage,
            hasMore: list.length >= 20,
            loading: false,
            loadingMore: false,
          }
        };
      });
    } catch (e: any) {
      console.log('[DynamicDetail] Failed to load more replies', e?.message);
      setExpandedReplies(prev => ({
        ...prev,
        [rootId]: { ...prev[rootId], loadingMore: false }
      }));
    }
  }, [commentOid, commentType, expandedReplies]);

  const handleClose = () => {
    if (reduceMotion) {
      onClose();
      return;
    }
    Animated.timing(detailAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(onClose);
  };

  const author = item.modules?.module_author;
  const stat = item.modules?.module_stat;
  const moduleDynamic = item.modules?.module_dynamic;
  const major = moduleDynamic?.major;
  const content = moduleDynamic?.desc?.text || '';

  // 渲染主要内容
  const renderMajorContent = () => {
    if (!major) return null;
    const majorType = major.type;

    // 图片类型
    if (majorType === MAJOR_TYPE.DRAW) {
      const draw = major.draw;
      if (!draw?.items?.length) return null;
      return (
        <View style={styles.imageGrid}>
          {draw.items.map((img: any, idx: number) => (
            <Image
              key={idx}
              source={{ uri: img.src }}
              style={[
                styles.gridImage,
                draw.items.length === 1 && styles.gridImageSingle,
              ]}
              resizeMode="cover"
            />
          ))}
        </View>
      );
    }

    // 图文动态 (opus)
    if (majorType === MAJOR_TYPE.OPUS) {
      const opus = major.opus;
      if (!opus?.pics?.length) return null;
      return (
        <View style={styles.imageGrid}>
          {opus.pics.map((img: any, idx: number) => (
            <Image
              key={idx}
              source={{ uri: img.url }}
              style={[
                styles.gridImage,
                opus.pics.length === 1 && styles.gridImageSingle,
              ]}
              resizeMode="cover"
            />
          ))}
        </View>
      );
    }

    // 视频类型
    if (majorType === MAJOR_TYPE.ARCHIVE) {
      const archive = major.archive;
      if (!archive) return null;
      return (
        <View style={styles.videoCard}>
          <SmartImage uri={archive.cover} variant="cover" style={styles.videoCover} />
          <View style={styles.videoInfo}>
            <Text style={styles.videoTitle} numberOfLines={2}>{archive.title}</Text>
            <Text style={styles.videoMeta}>
              {archive.duration_text || ''} · {archive.stat?.play || 0}播放
            </Text>
          </View>
        </View>
      );
    }

    return null;
  };

  // 渲染评论项
  const renderCommentItem = (c: SidebarCommentItem) => {
    const rcount = typeof c.rcount === 'number' ? c.rcount : 0;
    const previewReplies = Array.isArray(c.previewReplies) ? c.previewReplies : [];
    const repliesToRoot = previewReplies.filter(r => !r.parentId || r.parentId === c.id);
    const previewAvatars = Array.isArray(c.previewAvatars) ? c.previewAvatars.filter(Boolean).slice(0, 3) : [];

    // 检查是否有展开的回复
    const expandedData = expandedReplies[c.id];
    const isExpanded = !!expandedData;
    const isLoading = expandedData?.loading;
    const isLoadingMore = expandedData?.loadingMore;
    const displayReplies = isExpanded ? expandedData.items : repliesToRoot;
    const hasMoreReplies = !isExpanded && rcount > repliesToRoot.length;
    const showSpine = displayReplies.length > 0 || hasMoreReplies;

    // 安全获取头像URL
    const getAvatarUri = (avatar?: string) => {
      if (avatar && avatar.startsWith('http')) return avatar;
      return 'https://i0.hdslb.com/bfs/face/member/noface.jpg';
    };

    // 内部滚动事件处理
    const handleReplyScroll = (e: any) => {
      if (!isExpanded || !expandedData?.hasMore || isLoading || isLoadingMore) return;
      const ne = e?.nativeEvent;
      const layoutH = ne?.layoutMeasurement?.height || 0;
      const offsetY = ne?.contentOffset?.y || 0;
      const contentH = ne?.contentSize?.height || 0;
      if (layoutH + offsetY >= contentH - 40) {
        handleLoadMoreReplies(c.id);
      }
    };

    // 渲染回复项
    const renderReplyItem = (r: SidebarCommentItem) => (
      <View key={r.id} style={styles.subItem}>
        <Pressable
          onPress={() => {
            const m = typeof r.mid === 'number' ? r.mid : NaN;
            if (Number.isFinite(m) && m > 0) onPressUser?.(m);
          }}
          disabled={!(typeof r.mid === 'number' && Number.isFinite(r.mid) && r.mid > 0)}
        >
          <SmartImage uri={getAvatarUri(r.avatar)} variant="cover" style={styles.subAvatar}
          />
        </Pressable>
        <View style={styles.subContent}>
          <View style={styles.replyMetaRow}>
            <Text style={styles.subUserName} numberOfLines={1}>{r.uname}</Text>
            {r.replyToName && (
              <>
                <Text style={styles.replyMetaText}> 回复 </Text>
                <Text style={styles.atUserText}>@{r.replyToName}</Text>
              </>
            )}
          </View>
          <EmojiText text={r.message || ''} textStyle={styles.subText} atStyle={styles.atUserText} emojiMap={r.emojiMap} />
        </View>
      </View>
    );

    return (
      <View key={c.id} style={styles.commentBlock}>
        <View style={styles.rootRow}>
          <View style={styles.avatarBox}>
            <Pressable
              onPress={() => {
                const m = typeof c.mid === 'number' ? c.mid : NaN;
                if (Number.isFinite(m) && m > 0) onPressUser?.(m);
              }}
              disabled={!(typeof c.mid === 'number' && Number.isFinite(c.mid) && c.mid > 0)}
            >
              <SmartImage uri={getAvatarUri(c.avatar)} variant="cover" style={styles.rootAvatar}
              />
            </Pressable>
            <View style={[styles.threadSpine, !showSpine && styles.threadSpineHidden]} />
          </View>

          <View style={styles.contentBox}>
            <View style={styles.userHeader}>
              <Text style={styles.username} numberOfLines={1}>{c.uname}</Text>
              <Text style={styles.likeText}>{formatCount(c.like)}</Text>
            </View>

            <EmojiText text={c.message || ''} textStyle={styles.commentText} atStyle={styles.atUserText} emojiMap={c.emojiMap} />

            {/* 回复区域 */}
            {(displayReplies.length > 0 || hasMoreReplies || isLoading) && (
              <View style={styles.replyBox}>
                {/* 展开前：显示预览回复和展开按钮 */}
                {!isExpanded && (
                  <>
                    {repliesToRoot.map(renderReplyItem)}
                    {hasMoreReplies && (
                      <Pressable
                        style={styles.moreReplyBtn}
                        onPress={() => handleExpandReplies(c)}
                      >
                        <View style={styles.previewAvatars}>
                          {previewAvatars.map((uri, idx) => (
                            <Image
                              key={`${c.id}_more_${idx}`}
                              source={{ uri: getAvatarUri(uri) }}
                              style={[styles.previewAvatar, idx > 0 && { marginLeft: -10 }]}
                            />
                          ))}
                          {previewAvatars.length === 0 && (
                            <View style={[styles.previewAvatar, { backgroundColor: colors.surfaceMuted }]} />
                          )}
                        </View>
                        <Text style={styles.moreReplyText}>
                          展开 {formatCount(rcount)} 条回复 ↓
                        </Text>
                      </Pressable>
                    )}
                  </>
                )}

                {/* 展开后：固定高度的内部可滚动回复列表 */}
                {isExpanded && (
                  <View style={styles.expandedReplyContainer}>
                    <View style={styles.replyHeader}>
                      <Text style={styles.replyHeaderText}>回复 · {formatCount(rcount)}</Text>
                      <Pressable
                        onPress={() => {
                          setExpandedReplies(prev => {
                            const next = { ...prev };
                            delete next[c.id];
                            return next;
                          });
                        }}
                        style={styles.collapseBtn}
                      >
                        <Text style={styles.collapseBtnText}>收起 ↑</Text>
                      </Pressable>
                    </View>
                    {isLoading ? (
                      <View style={styles.replyLoadingBox}>
                        <ActivityIndicator size="small" color={colors.accent} />
                        <Text style={styles.replyLoadingText}>加载中...</Text>
                      </View>
                    ) : (
                      <ScrollView
                        style={styles.replyScrollFixed}
                        contentContainerStyle={styles.replyScrollContent}
                        nestedScrollEnabled
                        scrollEventThrottle={16}
                        onScroll={handleReplyScroll}
                        showsVerticalScrollIndicator
                      >
                        {displayReplies.map(renderReplyItem)}
                        {isLoadingMore && (
                          <View style={styles.replyLoadingMore}>
                            <ActivityIndicator size="small" color={colors.accent} />
                          </View>
                        )}
                        {!expandedData?.hasMore && displayReplies.length > 0 && (
                          <Text style={styles.noMoreReplyText}>没有更多了</Text>
                        )}
                      </ScrollView>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </View>
    );
  };

  return (
    <Animated.View
      style={[
        styles.detailLayer,
        {
          transform: [
            {
              translateX: detailAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [RIGHT_COL_WIDTH, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.detailHeader}>
        <Pressable onPress={handleClose} style={styles.closeBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.textMain} />
        </Pressable>
        <Text style={styles.detailTitle}>动态详情</Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        scrollEventThrottle={16}
        onScroll={handleScroll}
      >
        <View style={styles.detailContent}>
          <View style={styles.cardHeader}>
            {author?.avatar?.url ? (
              <SmartImage uri={author.avatar.url} variant="cover" style={styles.avatar}
              />
            ) : (
              <View style={[styles.avatar, { backgroundColor: COLORS.border }]} />
            )}
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{author?.name || 'UP主'}</Text>
              <Text style={styles.userMeta}>
                {item.modules?.module_author?.pub_time || '刚刚'}
              </Text>
            </View>
          </View>

          {/* 文字内容 */}
          {content ? (
            <Text style={styles.detailContentText}>{content}</Text>
          ) : null}

          {/* 图片/视频等主要内容 */}
          {renderMajorContent()}

          {/* 统计信息 */}
          <View style={styles.statBar}>
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="share-variant" size={16} color={COLORS.textSub} />
              <Text style={styles.statText}>{stat?.forward?.count || 0}</Text>
            </View>
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="message-outline" size={16} color={COLORS.textSub} />
              <Text style={styles.statText}>{stat?.comment?.count || 0}</Text>
            </View>
            <View style={styles.statItem}>
              <MaterialCommunityIcons name="heart-outline" size={16} color={COLORS.textSub} />
              <Text style={styles.statText}>{stat?.like?.count || 0}</Text>
            </View>
          </View>

          {/* 评论区头部 */}
          <View style={styles.commentHeader}>
            <View style={styles.commentHeaderLeft}>
              <Text style={styles.sectionTitle}>评论</Text>
              {commentsTotal > 0 && (
                <Text style={styles.commentCount}>{formatCount(commentsTotal)}</Text>
              )}
            </View>
            <View style={styles.sortBar}>
              <Pressable
                style={[styles.sortPill, commentsSort === 2 && styles.sortPillActive]}
                onPress={() => handleChangeSort(2)}
              >
                <Text style={[styles.sortPillText, commentsSort === 2 && styles.sortPillTextActive]}>热度</Text>
              </Pressable>
              <Pressable
                style={[styles.sortPill, commentsSort === 0 && styles.sortPillActive]}
                onPress={() => handleChangeSort(0)}
              >
                <Text style={[styles.sortPillText, commentsSort === 0 && styles.sortPillTextActive]}>最新</Text>
              </Pressable>
            </View>
          </View>

          {/* 评论列表 */}
          <View style={styles.commentSection}>
            {commentsLoading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.loadingText}>评论加载中...</Text>
              </View>
            ) : commentsError ? (
              <Text style={styles.errorText}>{commentsError}</Text>
            ) : comments.length === 0 ? (
              <Text style={styles.emptyText}>暂无评论</Text>
            ) : (
              comments.map(renderCommentItem)
            )}

            {commentsLoadingMore && (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={colors.accent} size="small" />
                <Text style={styles.loadingText}>正在加载更多...</Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.inputSim}>
          <Text style={{ color: COLORS.textSub }}>发条友善的评论吧...</Text>
        </View>
        <MaterialCommunityIcons name="heart-outline" size={24} color={COLORS.textSub} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  detailLayer: {
    position: 'absolute',
    top: 12,
    right: 12,
    bottom: 12,
    width: RIGHT_COL_WIDTH - 12,
    backgroundColor: COLORS.bg,
    zIndex: 10,
    elevation: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    // 添加手机屏幕的阴影效果
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  detailHeader: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.border,
  },
  closeBtn: {
    padding: 8,
  },
  detailTitle: {
    color: COLORS.textMain,
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 12,
  },
  detailContent: {
    padding: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  userInfo: {
    marginLeft: 12,
    flex: 1,
  },
  userName: {
    color: COLORS.textMain,
    fontSize: 15,
    fontWeight: '600',
  },
  userMeta: {
    color: COLORS.textSub,
    fontSize: 12,
    marginTop: 2,
  },
  detailContentText: {
    color: COLORS.textMain,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 12,
  },
  // 图片网格
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginBottom: 12,
  },
  gridImage: {
    width: 80,
    height: 80,
    borderRadius: 6,
    backgroundColor: '#333',
  },
  gridImageSingle: {
    width: '100%',
    height: 180,
  },
  // 视频卡片
  videoCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 12,
  },
  videoCover: {
    width: 100,
    height: 62,
    backgroundColor: '#333',
  },
  videoInfo: {
    flex: 1,
    padding: 8,
    justifyContent: 'space-between',
  },
  videoTitle: {
    color: COLORS.textMain,
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 16,
  },
  videoMeta: {
    color: COLORS.textSub,
    fontSize: 10,
  },
  // 统计栏
  statBar: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.border,
    marginBottom: 12,
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  statText: {
    color: COLORS.textSub,
    fontSize: 12,
  },
  commentSection: {
    marginTop: 8,
  },
  sectionTitle: {
    color: COLORS.textMain,
    fontSize: 16,
    fontWeight: '600',
  },
  // 评论区头部
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 12,
  },
  commentHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  commentCount: {
    marginLeft: 8,
    fontSize: 14,
    color: COLORS.textSub,
  },
  sortBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.card,
  },
  sortPillActive: {
    backgroundColor: 'rgba(251, 114, 153, 0.15)',
    borderColor: 'rgba(251, 114, 153, 0.25)',
  },
  sortPillText: {
    fontSize: 12,
    color: COLORS.textSub,
  },
  sortPillTextActive: {
    color: COLORS.textMain,
    fontWeight: '600',
  },
  // 评论块样式
  commentBlock: {
    marginBottom: 10,
  },
  rootRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarBox: {
    width: 36,
    alignItems: 'center',
    position: 'relative',
  },
  rootAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
  threadSpine: {
    position: 'absolute',
    top: 36,
    bottom: 0,
    width: 2,
    backgroundColor: colors.borderSoft,
    borderRadius: 2,
  },
  threadSpineHidden: {
    opacity: 0,
  },
  contentBox: {
    flex: 1,
    minWidth: 0,
    paddingBottom: 6,
  },
  userHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  username: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textMain,
    marginRight: 6,
  },
  likeText: {
    fontSize: 12,
    color: COLORS.textSub,
  },
  commentText: {
    fontSize: 14,
    color: COLORS.textMain,
    marginBottom: 4,
  },
  replyBox: {
    marginTop: 8,
  },
  atUserText: {
    fontSize: 12,
    color: colors.accent,
  },
  // 子回复样式
  subList: {
    marginTop: 8,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: colors.borderSoft,
    gap: 10,
  },
  subItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  subAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
  },
  subContent: {
    flex: 1,
    minWidth: 0,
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
    color: COLORS.textSub,
  },
  replyMetaText: {
    fontSize: 11,
    color: COLORS.textSub,
  },
  subText: {
    fontSize: 13,
    color: COLORS.textMain,
  },
  // 展开更多回复按钮
  moreReplyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  previewAvatars: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  previewAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.background,
  },
  moreReplyText: {
    fontSize: 12,
    color: colors.accent,
  },
  // 展开后的回复容器
  expandedReplyContainer: {
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    overflow: 'hidden',
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.borderSoft,
  },
  replyHeaderText: {
    fontSize: 12,
    color: COLORS.textSub,
    fontWeight: '500',
  },
  collapseBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  collapseBtnText: {
    fontSize: 12,
    color: colors.accent,
  },
  replyScrollFixed: {
    maxHeight: 200,
  },
  replyScrollContent: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 10,
  },
  replyLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  replyLoadingText: {
    fontSize: 12,
    color: COLORS.textSub,
  },
  replyLoadingMore: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  noMoreReplyText: {
    fontSize: 11,
    color: COLORS.textSub,
    textAlign: 'center',
    paddingVertical: 8,
  },
  // 加载状态
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    color: COLORS.textSub,
  },
  errorText: {
    fontSize: 12,
    color: '#ff6b6b',
    textAlign: 'center',
    paddingVertical: 20,
  },
  emptyText: {
    fontSize: 12,
    color: COLORS.textSub,
    textAlign: 'center',
    paddingVertical: 20,
  },
  bottomBar: {
    height: 60,
    backgroundColor: COLORS.card,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderTopWidth: 0.5,
    borderTopColor: COLORS.border,
  },
  inputSim: {
    flex: 1,
    height: 36,
    backgroundColor: COLORS.bg,
    borderRadius: 18,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginRight: 12,
  },
});
