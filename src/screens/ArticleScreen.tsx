import { FlashList } from '@shopify/flash-list';
import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Animated,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import RenderHtml, { defaultSystemFonts } from 'react-native-render-html';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { fetchArticleDetail, fetchArticleReadList, fetchReplies, searchByType } from '../api/bilibili';
import { extractReplyEmojiMap, getBiliEmojiMap } from '../utils/biliEmoji';
import SmartImage from '@components/SmartImage';
import { EmojiText } from '../components/EmojiText';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useColors } from '../theme/ThemeContext';

type Route = RouteProp<RootStackParamList, 'Article'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

// 布局配置
const SIDEBAR_WIDTH = 380;
const GAP = 12;
const ARTICLE_MAX_WIDTH = 680;

interface CommentItem {
  id: number;
  uname: string;
  mid?: number;
  avatar?: string;
  message: string;
  emojiMap?: Record<string, string>;
  ctime: number;
  like: number;
  rcount?: number;
  previewReplies?: Array<{
    id: number;
    uname: string;
    mid?: number;
    avatar?: string;
    message: string;
    emojiMap?: Record<string, string>;
    ctime: number;
    like: number;
    parentId?: number;
    replyToName?: string;
  }>;
}

function mapReplyToCommentItem(r: any): CommentItem {
  const previewReplies = Array.isArray(r?.replies)
    ? (r.replies as any[])
        .map((rr: any) => ({
          id: rr?.rpid,
          uname: rr?.member?.uname || '匿名用户',
          mid: typeof rr?.member?.mid === 'number' ? rr.member.mid : undefined,
          avatar: rr?.member?.avatar || rr?.member?.face || '',
          message: rr?.content?.message || '',
          emojiMap: extractReplyEmojiMap(rr),
          ctime: rr?.ctime || 0,
          like: rr?.like || 0,
          parentId: typeof rr?.parent === 'number' ? rr.parent : typeof rr?.parent_rpid === 'number' ? rr.parent_rpid : undefined,
          replyToName: rr?.reply_control?.reply_to_name || rr?.reply_control?.reply_to_uname || undefined,
        }))
        .filter((x: any) => x && typeof x.id === 'number')
        .slice(0, 3)
    : [];
  return {
    id: r.rpid,
    uname: r.member?.uname || '匿名用户',
    mid: typeof r?.member?.mid === 'number' ? r.member.mid : undefined,
    avatar: r.member?.avatar || r.member?.face || '',
    message: r.content?.message || '',
    emojiMap: extractReplyEmojiMap(r),
    ctime: r.ctime || 0,
    like: r.like || 0,
    rcount: typeof r?.rcount === 'number' ? r.rcount : undefined,
    previewReplies,
  };
}

function formatDate(ts?: number) {
  if (!ts || !Number.isFinite(ts)) return '';
  const ms = ts > 1e12 ? ts : ts * 1000;
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatCount(n: number) {
  const v = Number(n) || 0;
  if (v < 1000) return String(v);
  if (v < 10000) return `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return `${(v / 10000).toFixed(1).replace(/\.0$/, '')}万`;
}

// 侧边栏标签类型
type SidebarTab = 'comments' | 'related';

export default function ArticleScreen() {
  const route = useRoute<Route>();
  const navigation = useNavigation<Navigation>();
  const { width } = useWindowDimensions();
  const colors = useColors();

  const cvId = Number(route.params?.cvId);

  // 互动状态
  const [liked, setLiked] = useState(false);
  const [coined, setCoined] = useState(false);
  const [faved, setFaved] = useState(false);
  const likeScale = useRef(new Animated.Value(1)).current;
  const coinScale = useRef(new Animated.Value(1)).current;
  const favScale = useRef(new Animated.Value(1)).current;

  const runBounce = (value: Animated.Value) => {
    value.setValue(0.85);
    Animated.spring(value, {
      toValue: 1,
      friction: 4,
      useNativeDriver: true,
    }).start();
  };

  // 侧边栏当前tab
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('comments');

  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState('');
  const [data, setData] = useState<Awaited<ReturnType<typeof fetchArticleDetail>>>(null);

  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState('');
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentsTotal, setCommentsTotal] = useState<number | undefined>(undefined);
  const [commentsSort, setCommentsSort] = useState<0 | 2>(2);
  const [commentsPage, setCommentsPage] = useState(1);
  const [commentsHasMore, setCommentsHasMore] = useState(false);
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false);

  const [readListLoading, setReadListLoading] = useState(false);
  const [readListError, setReadListError] = useState('');
  const [readList, setReadList] = useState<any>(null);

  const [authorMoreLoading, setAuthorMoreLoading] = useState(false);
  const [authorMoreError, setAuthorMoreError] = useState('');
  const [authorMore, setAuthorMore] = useState<any[]>([]);

  const [emojiMap, setEmojiMap] = useState<Record<string, string>>({});

  // 计算内容区宽度
  const contentWidth = width - SIDEBAR_WIDTH - GAP * 3;

  // 加载文章详情
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        setErrorText('');
        const d = await fetchArticleDetail(cvId);
        if (!mounted) return;
        if (!d) {
          setErrorText('加载失败');
          setData(null);
          return;
        }
        setData(d);
      } catch (e: any) {
        if (!mounted) return;
        setErrorText(String(e?.message || e || '加载失败'));
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [cvId]);

  // 加载表情
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const map = await getBiliEmojiMap();
        if (cancelled) return;
        setEmojiMap(map || {});
      } catch {
        if (cancelled) return;
        setEmojiMap({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 加载评论
  const loadComments = useCallback(async (page: number, sort: 0 | 2, reset: boolean) => {
    if (!cvId || !Number.isFinite(cvId)) return;

    if (reset) {
      setCommentsLoading(true);
      setCommentsError('');
      setComments([]);
      setCommentsTotal(undefined);
    } else {
      setCommentsLoadingMore(true);
    }

    try {
      const res = await fetchReplies({ oid: cvId, type: 12, pn: page, ps: 20, sort, nohot: 1 });
      const list: any[] = Array.isArray((res as any)?.replies) ? ((res as any).replies as any[]) : [];
      const totalFromApi =
        (typeof (res as any)?.page?.count === 'number' ? (res as any).page.count : undefined) ??
        (typeof (res as any)?.cursor?.all_count === 'number' ? (res as any).cursor.all_count : undefined);

      const mapped = list.map(mapReplyToCommentItem);

      if (reset) {
        setComments(mapped);
        setCommentsTotal(typeof totalFromApi === 'number' ? totalFromApi : mapped.length);
        setCommentsHasMore(mapped.length < (totalFromApi || mapped.length));
      } else {
        setComments(prev => {
          const seen = new Set(prev.map(c => c.id));
          const newItems = mapped.filter(c => !seen.has(c.id));
          return [...prev, ...newItems];
        });
        setCommentsHasMore(mapped.length > 0);
      }
      setCommentsPage(page);
    } catch (e: any) {
      setCommentsError(String(e?.message || e || '加载评论失败'));
    } finally {
      setCommentsLoading(false);
      setCommentsLoadingMore(false);
    }
  }, [cvId]);

  useEffect(() => {
    loadComments(1, commentsSort, true);
  }, [cvId, commentsSort]);

  const handleLoadMoreComments = useCallback(() => {
    if (commentsLoading || commentsLoadingMore || !commentsHasMore) return;
    loadComments(commentsPage + 1, commentsSort, false);
  }, [commentsLoading, commentsLoadingMore, commentsHasMore, commentsPage, commentsSort, loadComments]);

  // 加载文集
  useEffect(() => {
    const listId = Number((data as any)?.listId || 0) || 0;
    if (listId <= 0) {
      setReadList(null);
      setReadListError('');
      setReadListLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setReadListLoading(true);
        setReadListError('');
        const rl = await fetchArticleReadList(listId);
        if (cancelled) return;
        setReadList(rl);
      } catch (e: any) {
        if (cancelled) return;
        setReadList(null);
        setReadListError(String(e?.message || e || '加载文集失败'));
      } finally {
        if (!cancelled) setReadListLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [data]);

  // 加载作者更多文章
  useEffect(() => {
    const listId = Number((data as any)?.listId || 0) || 0;
    const authorMid = Number((data as any)?.authorMid || 0) || 0;
    const authorName = String((data as any)?.authorName || '').trim();
    if (listId > 0) {
      setAuthorMore([]);
      setAuthorMoreError('');
      setAuthorMoreLoading(false);
      return;
    }
    if (!(authorMid > 0) || !authorName) {
      setAuthorMore([]);
      setAuthorMoreError('');
      setAuthorMoreLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setAuthorMoreLoading(true);
        setAuthorMoreError('');
        const res = await searchByType<any>(authorName, { searchType: 'article', page: 1 });
        if (cancelled) return;
        const list = Array.isArray(res) ? res : [];
        const filtered = list
          .filter((it: any) => {
            const midRaw = it?.mid ?? it?.author_mid ?? it?.authorMid ?? it?.user_mid ?? it?.userMid;
            const mid = typeof midRaw === 'number' ? midRaw : typeof midRaw === 'string' ? Number(midRaw) : 0;
            const idRaw = it?.id ?? it?.aid ?? it?.cv_id ?? it?.cvid;
            const id = typeof idRaw === 'number' ? idRaw : typeof idRaw === 'string' ? Number(idRaw) : 0;
            if (!(id > 0)) return false;
            if (id === cvId) return false;
            return mid === authorMid;
          })
          .slice(0, 8);
        setAuthorMore(filtered);
      } catch (e: any) {
        if (cancelled) return;
        setAuthorMore([]);
        setAuthorMoreError(String(e?.message || e || '加载作者推荐失败'));
      } finally {
        if (!cancelled) setAuthorMoreLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cvId, data]);

  const handlePressUser = useCallback((mid: number) => {
    if (mid > 0) navigation.push('UserSpace', { mid });
  }, [navigation]);

  const handlePressArticle = useCallback((articleCvId: number) => {
    if (articleCvId > 0) navigation.push('Article', { cvId: articleCvId });
  }, [navigation]);

  // 解析文章内容为 HTML
  const bodyHtml = useMemo(() => {
    const escapeHtml = (s: any) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const tryDeltaToHtml = (s: string) => {
      const t = String(s || '').trim();
      if (!t) return '';
      if (!(t.startsWith('[') || t.startsWith('{'))) return null;
      if (!t.includes('"insert"')) return null;
      try {
        const parsed = JSON.parse(t);
        const ops = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.ops) ? parsed.ops : null;
        if (!Array.isArray(ops)) return null;
        let out = '';
        for (const op of ops) {
          const ins = op?.insert;
          if (typeof ins === 'string') {
            out += escapeHtml(ins).replace(/\n/g, '<br/>');
            continue;
          }
          const imgUrl = ins?.['native-image']?.url || ins?.image || ins?.img || ins?.['bili-image']?.url;
          if (typeof imgUrl === 'string' && imgUrl) {
            out += `<img src="${escapeHtml(imgUrl)}" />`;
          }
        }
        return out || null;
      } catch {
        return null;
      }
    };

    const rawBody = String((data as any)?.content || '');
    return tryDeltaToHtml(rawBody) ?? rawBody;
  }, [data]);

  // 文章元数据
  const articleMeta = useMemo(() => ({
    title: String((data as any)?.title || '').trim(),
    bannerUrl: String((data as any)?.bannerUrl || '').trim(),
    authorName: String((data as any)?.authorName || '').trim(),
    authorFace: String((data as any)?.authorFace || '').trim(),
    authorMid: Number((data as any)?.authorMid || 0) || 0,
    publishTime: (data as any)?.publishTime,
    preId: Number((data as any)?.pre || 0) || 0,
    nextId: Number((data as any)?.next || 0) || 0,
  }), [data]);

  // RenderHtml 标签样式 - 使用主题色
  const tagsStyles = useMemo(() => ({
    body: {
      color: colors.textSecondary,
      fontSize: 16,
      lineHeight: 30,
    },
    p: {
      color: colors.textSecondary,
      fontSize: 16,
      lineHeight: 30,
      marginBottom: 18,
    },
    h1: {
      color: colors.textPrimary,
      fontSize: 26,
      fontWeight: '700' as const,
      marginTop: 36,
      marginBottom: 18,
    },
    h2: {
      color: colors.textPrimary,
      fontSize: 22,
      fontWeight: '700' as const,
      marginTop: 32,
      marginBottom: 16,
      borderLeftWidth: 4,
      borderLeftColor: colors.accent,
      paddingLeft: 14,
    },
    h3: {
      color: colors.textPrimary,
      fontSize: 18,
      fontWeight: '600' as const,
      marginTop: 28,
      marginBottom: 14,
    },
    img: {
      borderRadius: 14,
      marginVertical: 20,
    },
    a: {
      color: colors.accent,
      textDecorationLine: 'none' as const,
    },
    blockquote: {
      borderLeftWidth: 3,
      borderLeftColor: colors.accent,
      paddingLeft: 18,
      marginVertical: 20,
      color: colors.textSecondary,
      fontStyle: 'italic' as const,
      backgroundColor: 'rgba(78, 156, 255, 0.06)',
      paddingVertical: 12,
      paddingRight: 18,
      borderRadius: 8,
    },
    strong: {
      color: colors.textPrimary,
      fontWeight: '700' as const,
    },
    em: {
      fontStyle: 'italic' as const,
    },
    ul: {
      marginVertical: 14,
      paddingLeft: 24,
    },
    ol: {
      marginVertical: 14,
      paddingLeft: 24,
    },
    li: {
      color: colors.textSecondary,
      marginBottom: 10,
      lineHeight: 26,
    },
    code: {
      backgroundColor: 'rgba(251, 114, 153, 0.12)',
      color: '#fb7299',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      fontFamily: 'monospace',
      fontSize: 14,
    },
    pre: {
      backgroundColor: 'rgba(255,255,255,0.04)',
      padding: 18,
      borderRadius: 14,
      marginVertical: 20,
      overflow: 'hidden' as const,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.06)',
    },
    figcaption: {
      color: colors.textSecondary,
      fontSize: 12,
      textAlign: 'center' as const,
      marginTop: 10,
    },
  }), [colors]);

  // 系统字体
  const systemFonts = useMemo(() => [...defaultSystemFonts, 'PingFang SC', 'Microsoft YaHei'], []);

  // 评论项渲染
  const renderCommentItem = useCallback(({ item }: { item: CommentItem }) => {
    return (
      <View style={styles.commentItem}>
        <Pressable onPress={() => item.mid && handlePressUser(item.mid)}>
          <SmartImage
            uri={item.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
            variant="avatar"
            style={styles.commentAvatar}
          />
        </Pressable>
        <View style={styles.commentBody}>
          <View style={styles.commentHead}>
            <Pressable onPress={() => item.mid && handlePressUser(item.mid)}>
              <Text style={styles.commentUname} numberOfLines={1}>{item.uname}</Text>
            </Pressable>
            <Text style={styles.commentLike}>{formatCount(item.like)}</Text>
          </View>
          <EmojiText
            text={item.message}
            emojiMap={{ ...emojiMap, ...item.emojiMap }}
            textStyle={styles.commentText}
          />
          <Text style={styles.commentTime}>{formatDate(item.ctime)}</Text>
          {/* 子评论预览 */}
          {item.previewReplies && item.previewReplies.length > 0 && (
            <View style={styles.subReplies}>
              {item.previewReplies.map((sub) => (
                <View key={sub.id} style={styles.subItem}>
                  <Pressable onPress={() => sub.mid && handlePressUser(sub.mid)}>
                    <SmartImage
                      uri={sub.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                      variant="avatar"
                      style={styles.subAvatar}
                    />
                  </Pressable>
                  <View style={styles.subBody}>
                    <Pressable onPress={() => sub.mid && handlePressUser(sub.mid)}>
                      <Text style={styles.subUname}>{sub.uname}</Text>
                    </Pressable>
                    <EmojiText
                      text={sub.message}
                      emojiMap={{ ...emojiMap, ...sub.emojiMap }}
                      textStyle={styles.subText}
                      numberOfLines={2}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  }, [emojiMap, handlePressUser]);

  // 相关文章项渲染
  const renderRelatedItem = useCallback((item: any) => {
    const idRaw = item?.id ?? item?.aid ?? item?.cv_id ?? item?.cvid;
    const id = typeof idRaw === 'number' ? idRaw : typeof idRaw === 'string' ? Number(idRaw) : 0;
    const titleHtmlRaw = String(item?.title || item?.name || '').trim();
    const title = titleHtmlRaw.replace(/<[^>]+>/g, '').trim() || `cv${id}`;
    const pubRaw = item?.pub_time ?? item?.pubtime ?? item?.ctime ?? item?.timestamp;
    const pub = typeof pubRaw === 'number' ? pubRaw : 0;

    return (
      <Pressable
        key={id}
        style={styles.relatedItem}
        onPress={() => handlePressArticle(id)}
      >
        <Text style={styles.relatedTitle} numberOfLines={2}>{title}</Text>
        <Text style={styles.relatedSub}>{formatDate(pub)}</Text>
      </Pressable>
    );
  }, [handlePressArticle]);

  // 文集项渲染
  const renderReadListItem = useCallback((item: any) => {
    const id = Number(item?.id || 0) || 0;
    const title = String(item?.title || '').trim() || `cv${id}`;
    const pt = typeof item?.publishTime === 'number' ? item.publishTime : 0;
    const isCurrent = id === cvId;

    return (
      <Pressable
        key={id}
        style={[styles.relatedItem, isCurrent && styles.relatedItemActive]}
        onPress={() => !isCurrent && handlePressArticle(id)}
      >
        <Text style={[styles.relatedTitle, isCurrent && styles.relatedTitleActive]} numberOfLines={2}>{title}</Text>
        <Text style={styles.relatedSub}>{formatDate(pt)}</Text>
      </Pressable>
    );
  }, [cvId, handlePressArticle]);

  // 侧边栏内容
  const renderSidebarContent = () => {
    if (sidebarTab === 'comments') {
      return (
        <View style={styles.sidebarPanel}>
          {/* 评论排序切换 */}
          <View style={styles.sortRow}>
            <Pressable
              style={[styles.sortBtn, commentsSort === 2 && styles.sortBtnActive]}
              onPress={() => setCommentsSort(2)}
            >
              <Text style={[styles.sortBtnText, commentsSort === 2 && styles.sortBtnTextActive]}>最热</Text>
            </Pressable>
            <Pressable
              style={[styles.sortBtn, commentsSort === 0 && styles.sortBtnActive]}
              onPress={() => setCommentsSort(0)}
            >
              <Text style={[styles.sortBtnText, commentsSort === 0 && styles.sortBtnTextActive]}>最新</Text>
            </Pressable>
          </View>
          {commentsLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colors.accent} />
              <Text style={styles.loadingHint}>加载评论中...</Text>
            </View>
          ) : commentsError ? (
            <Text style={styles.errorHint}>{commentsError}</Text>
          ) : (
            <FlashList
              data={comments}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderCommentItem}
              contentContainerStyle={styles.commentsList}
              showsVerticalScrollIndicator={false}
              onEndReached={handleLoadMoreComments}
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                commentsLoadingMore ? (
                  <ActivityIndicator size="small" color={colors.accent} style={{ marginVertical: 16 }} />
                ) : !commentsHasMore && comments.length > 0 ? (
                  <Text style={styles.noMoreText}>没有更多评论了</Text>
                ) : null
              }
              ListEmptyComponent={
                <Text style={styles.emptyText}>暂无评论</Text>
              }
            />
          )}
        </View>
      );
    }

    // 相关文章 / 文集
    const listId = Number((data as any)?.listId || 0) || 0;

    if (listId > 0) {
      // 显示文集
      const articles: any[] = Array.isArray(readList?.articles) ? readList.articles : [];
      const listName = String(readList?.list?.name || '').trim() || '文集';

      return (
        <View style={styles.sidebarPanel}>
          <Text style={styles.relatedHeader}>{listName}</Text>
          {readListLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="small" color={colors.accent} />
            </View>
          ) : readListError ? (
            <Text style={styles.errorHint}>{readListError}</Text>
          ) : (
            <ScrollView style={styles.relatedScroll} showsVerticalScrollIndicator={false}>
              {articles.map(renderReadListItem)}
            </ScrollView>
          )}
        </View>
      );
    }

    // 显示作者更多文章
    return (
      <View style={styles.sidebarPanel}>
        <Text style={styles.relatedHeader}>更多文章</Text>
        {authorMoreLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="small" color={colors.accent} />
          </View>
        ) : authorMoreError ? (
          <Text style={styles.errorHint}>{authorMoreError}</Text>
        ) : authorMore.length === 0 ? (
          <Text style={styles.emptyText}>暂无更多文章</Text>
        ) : (
          <ScrollView style={styles.relatedScroll} showsVerticalScrollIndicator={false}>
            {authorMore.map(renderRelatedItem)}
          </ScrollView>
        )}
      </View>
    );
  };

  // 获取文章统计数据
  const stats = (data as any)?.stats as { view: number; like: number; reply: number; favorite: number; coin: number } | undefined;

  // 动态样式
  const dynamicStyles = useMemo(() => StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingText: {
      marginTop: 12,
      color: colors.textSecondary,
      fontSize: 13,
    },
    errorText: {
      color: colors.danger,
      fontSize: 14,
      textAlign: 'center',
      padding: 20,
    },
    articleTitle: {
      fontSize: 26,
      fontWeight: '700',
      color: colors.textPrimary,
      lineHeight: 36,
      marginBottom: 20,
      letterSpacing: -0.3,
    },
    authorName: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    authorSub: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 3,
    },
    commentUname: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    commentText: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },
    relatedTitle: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.textPrimary,
      lineHeight: 20,
    },
  }), [colors]);

  if (loading) {
    return (
      <View style={dynamicStyles.root}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.accent} />
          <Text style={dynamicStyles.loadingText}>加载中...</Text>
        </View>
      </View>
    );
  }

  if (errorText) {
    return (
      <View style={dynamicStyles.root}>
        <View style={styles.center}>
          <MaterialCommunityIcons name="alert-circle-outline" size={48} color={colors.danger} />
          <Text style={dynamicStyles.errorText}>{errorText}</Text>
          <Pressable style={styles.retryBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.retryText}>返回</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={dynamicStyles.root}>
      {/* 主要内容区域 */}
      <View style={styles.mainContainer}>
        {/* 文章内容区 */}
        <View style={[styles.contentArea, { flex: 1 }]}>
          <ScrollView
            style={styles.contentScroll}
            contentContainerStyle={styles.contentScrollInner}
            showsVerticalScrollIndicator={false}
          >
            {/* 封面图 */}
            {articleMeta.bannerUrl ? (
              <SmartImage
                uri={articleMeta.bannerUrl}
                style={styles.coverImage}
                resizeMode="cover"
              />
            ) : null}

            {/* 文章容器 */}
            <View style={styles.articleContainer}>
              {/* 文章标题 */}
              <Text style={dynamicStyles.articleTitle}>{articleMeta.title}</Text>

              {/* 作者信息卡片 */}
              <View style={styles.authorCard}>
                <Pressable
                  style={styles.authorLeft}
                  onPress={() => articleMeta.authorMid > 0 && handlePressUser(articleMeta.authorMid)}
                >
                  <SmartImage
                    uri={articleMeta.authorFace || 'https://i0.hdslb.com/bfs/face/member/noface.jpg'}
                    variant="avatar"
                    style={styles.authorAvatar}
                  />
                  <View style={styles.authorInfo}>
                    <Text style={dynamicStyles.authorName}>{articleMeta.authorName || 'UP主'}</Text>
                    <Text style={dynamicStyles.authorSub}>
                      {formatDate(articleMeta.publishTime)} · {formatCount(stats?.view || 0)} 阅读
                    </Text>
                  </View>
                </Pressable>
                <Pressable style={styles.followBtn}>
                  <Text style={styles.followBtnText}>关注</Text>
                </Pressable>
              </View>

              {/* 互动栏 */}
              <View style={styles.actionsBar}>
                <Pressable
                  style={styles.actionPill}
                  onPress={() => { setLiked(!liked); runBounce(likeScale); }}
                >
                  <Animated.View style={{ transform: [{ scale: likeScale }] }}>
                    <MaterialCommunityIcons
                      name={liked ? 'thumb-up' : 'thumb-up-outline'}
                      size={20}
                      color={liked ? '#FB7299' : colors.textSecondary}
                    />
                  </Animated.View>
                  <Text style={[styles.actionPillText, liked && styles.actionPillTextActive]}>
                    {formatCount(stats?.like || 0)}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.actionPill}
                  onPress={() => { setCoined(!coined); runBounce(coinScale); }}
                >
                  <Animated.View style={{ transform: [{ scale: coinScale }] }}>
                    <MaterialCommunityIcons
                      name="cash-multiple"
                      size={20}
                      color={coined ? '#00AEEC' : colors.textSecondary}
                    />
                  </Animated.View>
                  <Text style={[styles.actionPillText, coined && styles.actionPillTextCoin]}>
                    {formatCount(stats?.coin || 0)}
                  </Text>
                </Pressable>

                <Pressable
                  style={styles.actionPill}
                  onPress={() => { setFaved(!faved); runBounce(favScale); }}
                >
                  <Animated.View style={{ transform: [{ scale: favScale }] }}>
                    <MaterialCommunityIcons
                      name={faved ? 'star' : 'star-outline'}
                      size={20}
                      color={faved ? '#F3A034' : colors.textSecondary}
                    />
                  </Animated.View>
                  <Text style={[styles.actionPillText, faved && styles.actionPillTextFav]}>
                    {formatCount(stats?.favorite || 0)}
                  </Text>
                </Pressable>

                <Pressable style={styles.actionPill}>
                  <MaterialCommunityIcons name="share-variant" size={20} color={colors.textSecondary} />
                  <Text style={styles.actionPillText}>分享</Text>
                </Pressable>
              </View>

              {/* 文章正文 */}
              <View style={styles.articleBody}>
                <RenderHtml
                  contentWidth={Math.min(contentWidth - 64, ARTICLE_MAX_WIDTH)}
                  source={{ html: bodyHtml }}
                  tagsStyles={tagsStyles}
                  systemFonts={systemFonts}
                  enableExperimentalMarginCollapsing
                />
              </View>

              {/* 上一篇/下一篇导航 */}
              {(articleMeta.preId > 0 || articleMeta.nextId > 0) && (
                <View style={styles.pagerRow}>
                  {articleMeta.preId > 0 ? (
                    <Pressable
                      style={styles.pagerBtn}
                      onPress={() => handlePressArticle(articleMeta.preId)}
                    >
                      <MaterialCommunityIcons name="chevron-left" size={18} color={colors.textSecondary} />
                      <Text style={styles.pagerBtnText}>上一篇</Text>
                    </Pressable>
                  ) : <View />}
                  {articleMeta.nextId > 0 ? (
                    <Pressable
                      style={styles.pagerBtn}
                      onPress={() => handlePressArticle(articleMeta.nextId)}
                    >
                      <Text style={styles.pagerBtnText}>下一篇</Text>
                      <MaterialCommunityIcons name="chevron-right" size={18} color={colors.textSecondary} />
                    </Pressable>
                  ) : <View />}
                </View>
              )}
            </View>
          </ScrollView>
        </View>

        {/* 侧边栏 */}
        <View style={styles.sidebar}>
          {/* 标签切换 */}
          <View style={styles.tabBar}>
            <Pressable
              style={[styles.tabItem, sidebarTab === 'comments' && styles.tabItemActive]}
              onPress={() => setSidebarTab('comments')}
            >
              <MaterialCommunityIcons
                name="comment-text-outline"
                size={18}
                color={sidebarTab === 'comments' ? colors.accent : colors.textSecondary}
              />
              <Text style={[styles.tabText, sidebarTab === 'comments' && styles.tabTextActive]}>
                评论 {commentsTotal !== undefined ? formatCount(commentsTotal) : ''}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tabItem, sidebarTab === 'related' && styles.tabItemActive]}
              onPress={() => setSidebarTab('related')}
            >
              <MaterialCommunityIcons
                name="file-document-multiple-outline"
                size={18}
                color={sidebarTab === 'related' ? colors.accent : colors.textSecondary}
              />
              <Text style={[styles.tabText, sidebarTab === 'related' && styles.tabTextActive]}>
                相关
              </Text>
            </Pressable>
          </View>

          {/* 侧边栏内容 */}
          {renderSidebarContent()}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: 'rgba(78, 156, 255, 0.15)',
    borderRadius: 12,
  },
  retryText: {
    color: '#4e9cff',
    fontSize: 14,
    fontWeight: '600',
  },
  // 主容器
  mainContainer: {
    flex: 1,
    flexDirection: 'row',
    padding: GAP,
    gap: GAP,
  },
  // 内容区
  contentArea: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  contentScroll: {
    flex: 1,
  },
  contentScrollInner: {
    paddingBottom: 40,
  },
  coverImage: {
    width: '100%',
    height: 280,
    marginBottom: 0,
  },
  articleContainer: {
    maxWidth: ARTICLE_MAX_WIDTH,
    paddingHorizontal: 32,
    paddingTop: 28,
    alignSelf: 'center',
    width: '100%',
  },
  // 作者卡片
  authorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    marginBottom: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  authorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  authorInfo: {
    flex: 1,
  },
  followBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#FB7299',
    borderRadius: 20,
  },
  followBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  // 互动栏
  actionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 28,
    flexWrap: 'wrap',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  actionPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
  },
  actionPillTextActive: {
    color: '#FB7299',
  },
  actionPillTextCoin: {
    color: '#00AEEC',
  },
  actionPillTextFav: {
    color: '#F3A034',
  },
  // 文章正文
  articleBody: {
    minHeight: 200,
  },
  // 翻页
  pagerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  pagerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
  },
  pagerBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  // 侧边栏
  sidebar: {
    width: SIDEBAR_WIDTH,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    overflow: 'hidden',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.06)',
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  tabItemActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#4e9cff',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  tabTextActive: {
    color: '#4e9cff',
  },
  sidebarPanel: {
    flex: 1,
  },
  sortRow: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  sortBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  sortBtnActive: {
    backgroundColor: 'rgba(78, 156, 255, 0.15)',
  },
  sortBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  sortBtnTextActive: {
    color: '#4e9cff',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  commentsList: {
    padding: 14,
  },
  commentItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  commentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  commentBody: {
    flex: 1,
  },
  commentHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  commentUname: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  commentLike: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
    fontWeight: '500',
  },
  commentText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    lineHeight: 20,
  },
  commentTime: {
    marginTop: 8,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.3)',
  },
  subReplies: {
    marginTop: 12,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: 'rgba(78, 156, 255, 0.3)',
  },
  subItem: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
  },
  subAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  subBody: {
    flex: 1,
  },
  subUname: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: 3,
  },
  subText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.6)',
    lineHeight: 18,
  },
  emptyText: {
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.35)',
    fontSize: 13,
    marginTop: 50,
  },
  noMoreText: {
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.25)',
    fontSize: 12,
    paddingVertical: 20,
  },
  loadingHint: {
    marginTop: 10,
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
  },
  errorHint: {
    color: '#ff6b6b',
    fontSize: 13,
    textAlign: 'center',
    padding: 16,
  },
  relatedHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.04)',
  },
  relatedScroll: {
    flex: 1,
    padding: 14,
  },
  relatedItem: {
    padding: 14,
    marginBottom: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  relatedItemActive: {
    backgroundColor: 'rgba(78, 156, 255, 0.12)',
    borderColor: 'rgba(78, 156, 255, 0.35)',
  },
  relatedTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
  },
  relatedTitleActive: {
    color: '#4e9cff',
  },
  relatedSub: {
    marginTop: 8,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.35)',
  },
});
