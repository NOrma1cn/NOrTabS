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
import { useResponsive } from '../utils/responsive';

type Route = RouteProp<RootStackParamList, 'Article'>;
type Navigation = NativeStackNavigationProp<RootStackParamList>;

// 布局配置
const SIDEBAR_WIDTH_BASE = 380;
const GAP_BASE = 12;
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
  const { moderateScale } = useResponsive();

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

  // 封面图比例自适应
  const [bannerRatio, setBannerRatio] = useState<number | null>(null);

  const GAP = moderateScale(GAP_BASE);
  const SIDEBAR_WIDTH = moderateScale(SIDEBAR_WIDTH_BASE);

  // 计算内容区宽度 (确保不小于最小宽度 320dp)
  const contentWidth = Math.max(width - SIDEBAR_WIDTH - GAP * 3, moderateScale(320));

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
    return (data as any)?.content || '';
  }, [data]);

  const tagsStyles = useMemo(() => ({
    body: {
      color: colors.textPrimary,
      fontSize: moderateScale(17),
      lineHeight: moderateScale(28),
      fontFamily: defaultSystemFonts[0],
    },
    p: {
      marginBottom: moderateScale(16),
    },
    h1: {
      color: colors.textPrimary,
      fontSize: moderateScale(24),
      fontWeight: '700' as const,
      marginTop: moderateScale(24),
      marginBottom: moderateScale(16),
    },
    h2: {
      color: colors.textPrimary,
      fontSize: moderateScale(20),
      fontWeight: '700' as const,
      marginTop: moderateScale(20),
      marginBottom: moderateScale(12),
      paddingBottom: moderateScale(8),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderSoft,
    },
    img: {
      borderRadius: moderateScale(8),
      marginVertical: moderateScale(12),
    },
  }), [colors, moderateScale]);

  const styles = useMemo(() => StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      flexDirection: 'row',
    },
    mainList: {
      flex: 1,
    },
    mainListContent: {
      paddingBottom: moderateScale(100),
    },
    // 文章头部
    headerContainer: {
      width: '100%',
      maxWidth: moderateScale(ARTICLE_MAX_WIDTH),
      alignSelf: 'center',
      paddingHorizontal: moderateScale(20),
      paddingTop: moderateScale(20),
    },
    banner: {
      width: '100%',
      backgroundColor: colors.surface,
      borderRadius: moderateScale(12),
      marginBottom: moderateScale(24),
      overflow: 'hidden',
    },
    title: {
      fontSize: moderateScale(32),
      fontWeight: 'bold',
      color: colors.textPrimary,
      lineHeight: moderateScale(42),
      marginBottom: moderateScale(16),
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: moderateScale(30),
    },
    authorAvatar: {
      width: moderateScale(40),
      height: moderateScale(40),
      borderRadius: moderateScale(20),
      marginRight: moderateScale(12),
    },
    authorName: {
      fontSize: moderateScale(16),
      fontWeight: '600',
      color: colors.textPrimary,
    },
    publishDate: {
      fontSize: moderateScale(14),
      color: colors.textSecondary,
      marginTop: moderateScale(2),
    },
    // 文章主体
    articleBody: {
      width: '100%',
    },
    // 文章尾部
    footerContainer: {
      width: '100%',
      maxWidth: moderateScale(ARTICLE_MAX_WIDTH),
      alignSelf: 'center',
      paddingHorizontal: moderateScale(20),
      marginTop: moderateScale(40),
    },
    copyrightBox: {
      padding: moderateScale(16),
      backgroundColor: colors.surface,
      borderRadius: moderateScale(8),
      borderLeftWidth: moderateScale(4),
      borderLeftColor: colors.accent,
      marginBottom: moderateScale(32),
    },
    copyrightText: {
      fontSize: moderateScale(14),
      color: colors.textSecondary,
      lineHeight: moderateScale(20),
    },
    actionRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: moderateScale(40),
      paddingVertical: moderateScale(20),
    },
    actionButton: {
      alignItems: 'center',
    },
    actionIcon: {
      width: moderateScale(56),
      height: moderateScale(56),
      borderRadius: moderateScale(28),
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: moderateScale(8),
    },
    actionText: {
      fontSize: moderateScale(14),
      color: colors.textSecondary,
    },
    // 侧边栏
    sidebar: {
      width: SIDEBAR_WIDTH,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: colors.borderSoft,
      backgroundColor: colors.background,
    },
    sidebarTabs: {
      flexDirection: 'row',
      height: moderateScale(50),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderSoft,
    },
    sidebarTab: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    sidebarTabText: {
      fontSize: moderateScale(15),
      color: colors.textSecondary,
    },
    sidebarTabTextActive: {
      color: colors.accent,
      fontWeight: 'bold',
    },
    sidebarTabIndicator: {
      position: 'absolute',
      bottom: 0,
      width: moderateScale(40),
      height: moderateScale(3),
      backgroundColor: colors.accent,
      borderRadius: moderateScale(2),
    },
    sidebarContent: {
      flex: 1,
    },
    // 评论样式
    commentItem: {
      padding: moderateScale(16),
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderSoft,
    },
    commentHeader: {
      flexDirection: 'row',
      marginBottom: moderateScale(8),
    },
    commentAvatar: {
      width: moderateScale(32),
      height: moderateScale(32),
      borderRadius: moderateScale(16),
      marginRight: moderateScale(10),
    },
    commentInfo: {
      flex: 1,
    },
    commentUname: {
      fontSize: moderateScale(14),
      fontWeight: '600',
      color: colors.textPrimary,
    },
    commentTime: {
      fontSize: moderateScale(12),
      color: colors.textSecondary,
      marginTop: moderateScale(2),
    },
    commentMessage: {
      fontSize: moderateScale(15),
      lineHeight: moderateScale(22),
      color: colors.textPrimary,
      paddingLeft: moderateScale(42),
    },
    // 相关推荐样式
    relatedItem: {
      padding: moderateScale(12),
      flexDirection: 'row',
    },
    relatedCover: {
      width: moderateScale(120),
      height: moderateScale(75),
      borderRadius: moderateScale(6),
      marginRight: moderateScale(12),
    },
    relatedInfo: {
      flex: 1,
      justifyContent: 'space-between',
    },
    relatedTitle: {
      fontSize: moderateScale(14),
      color: colors.textPrimary,
      fontWeight: '500',
    },
    relatedMeta: {
      fontSize: moderateScale(12),
      color: colors.textSecondary,
    },
    emptyState: {
      padding: moderateScale(40),
      alignItems: 'center',
    },
    emptyText: {
      color: colors.textSecondary,
      fontSize: moderateScale(14),
    },
    center: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    errorText: {
      color: colors.textSecondary,
      marginTop: moderateScale(12),
    },
    retryBtn: {
      marginTop: moderateScale(20),
      paddingHorizontal: moderateScale(24),
      paddingVertical: moderateScale(8),
      borderRadius: moderateScale(20),
      backgroundColor: colors.accent,
    },
    retryBtnText: {
      color: '#fff',
      fontWeight: '600',
    },
  }), [colors, moderateScale, SIDEBAR_WIDTH]);

  const renderHeader = () => {
    if (!data) return null;
    const banner = (data as any)?.banner || (data as any)?.image_urls?.[0];
    const authorName = (data as any)?.authorName || '匿名用户';
    const authorAvatar = (data as any)?.authorFace || '';
    const authorMid = (data as any)?.authorMid || 0;
    const publishDate = formatDate((data as any)?.ctime);

    return (
      <View style={styles.headerContainer}>
        {banner && (
          <View style={[styles.banner, bannerRatio ? { aspectRatio: bannerRatio } : { height: moderateScale(300) }]}>
            <SmartImage 
              uri={banner} 
              style={{ flex: 1 }}
              onLoad={(e) => {
                if (e.source.width && e.source.height) {
                  setBannerRatio(e.source.width / e.source.height);
                }
              }}
            />
          </View>
        )}
        <Text style={styles.title} selectable>{(data as any)?.title}</Text>
        <View style={styles.metaRow}>
          <Pressable onPress={() => handlePressUser(authorMid)}>
            <SmartImage uri={authorAvatar} style={styles.authorAvatar} />
          </Pressable>
          <View>
            <Text style={styles.authorName} onPress={() => handlePressUser(authorMid)}>{authorName}</Text>
            <Text style={styles.publishDate}>{publishDate}</Text>
          </View>
        </View>
        <View style={styles.articleBody}>
          <RenderHtml
            contentWidth={contentWidth}
            source={{ html: bodyHtml }}
            tagsStyles={tagsStyles}
            systemFonts={[...defaultSystemFonts]}
          />
        </View>
      </View>
    );
  };

  const renderFooter = () => {
    if (!data) return null;
    const authorName = (data as any)?.authorName || '匿名用户';
    return (
      <View style={styles.footerContainer}>
        <View style={styles.copyrightBox}>
          <Text style={styles.copyrightText}>
            本文作者：{authorName}{"\n"}
            本文链接：https://www.bilibili.com/read/cv{cvId}{"\n"}
            版权声明：自由转载-非商用-非衍生-保持署名 (创意共享3.0许可证)
          </Text>
        </View>

        <View style={actionRowStyles.actionRow}>
          <View style={actionRowStyles.actionButton}>
            <Animated.View style={[actionRowStyles.actionIcon, { transform: [{ scale: likeScale }] }]}>
              <Pressable onPress={() => { setLiked(!liked); runBounce(likeScale); }}>
                <MaterialCommunityIcons 
                  name={liked ? "thumb-up" : "thumb-up-outline"} 
                  size={moderateScale(28)} 
                  color={liked ? colors.accent : colors.textSecondary} 
                />
              </Pressable>
            </Animated.View>
            <Text style={actionRowStyles.actionText}>{formatCount((data as any)?.stats?.like || 0)}</Text>
          </View>

          <View style={actionRowStyles.actionButton}>
            <Animated.View style={[actionRowStyles.actionIcon, { transform: [{ scale: coinScale }] }]}>
              <Pressable onPress={() => { setCoined(true); runBounce(coinScale); }}>
                <MaterialCommunityIcons 
                  name={coined ? "database" : "database-outline"} 
                  size={moderateScale(28)} 
                  color={coined ? "#ffa726" : colors.textSecondary} 
                />
              </Pressable>
            </Animated.View>
            <Text style={actionRowStyles.actionText}>{formatCount((data as any)?.stats?.coin || 0)}</Text>
          </View>

          <View style={actionRowStyles.actionButton}>
            <Animated.View style={[actionRowStyles.actionIcon, { transform: [{ scale: favScale }] }]}>
              <Pressable onPress={() => { setFaved(!faved); runBounce(favScale); }}>
                <MaterialCommunityIcons 
                  name={faved ? "star" : "star-outline"} 
                  size={moderateScale(28)} 
                  color={faved ? "#fdd835" : colors.textSecondary} 
                />
              </Pressable>
            </Animated.View>
            <Text style={actionRowStyles.actionText}>{formatCount((data as any)?.stats?.favorite || 0)}</Text>
          </View>
        </View>
      </View>
    );
  };

  const actionRowStyles = useMemo(() => StyleSheet.create({
    actionRow: {
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: moderateScale(40),
      paddingVertical: moderateScale(20),
    },
    actionButton: {
      alignItems: 'center',
    },
    actionIcon: {
      width: moderateScale(56),
      height: moderateScale(56),
      borderRadius: moderateScale(28),
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: moderateScale(8),
    },
    actionText: {
      fontSize: moderateScale(14),
      color: colors.textSecondary,
    },
  }), [colors, moderateScale]);

  const renderComment = ({ item }: { item: CommentItem }) => (
    <View style={styles.commentItem}>
      <View style={styles.commentHeader}>
        <Pressable onPress={() => item.mid && handlePressUser(item.mid)}>
          <SmartImage uri={item.avatar} style={styles.commentAvatar} />
        </Pressable>
        <View style={styles.commentInfo}>
          <Text style={styles.commentUname} onPress={() => item.mid && handlePressUser(item.mid)}>{item.uname}</Text>
          <Text style={styles.commentTime}>{formatDate(item.ctime)}</Text>
        </View>
      </View>
      <EmojiText 
        textStyle={styles.commentMessage} 
        text={item.message} 
        emojiMap={{ ...emojiMap, ...item.emojiMap }}
        emojiSize={Math.floor(moderateScale(17))}
      />
    </View>
  );

  const renderRelatedItem = ({ item }: { item: any }) => {
    const title = item.title?.replace(/<em class="keyword">/g, '').replace(/<\/em>/g, '') || '无标题';
    const cover = item.image_urls?.[0] || item.cover || '';
    const date = formatDate(item.ctime || item.pub_time);
    const id = item.id || item.cvid || item.cv_id;
    return (
      <Pressable style={styles.relatedItem} onPress={() => handlePressArticle(id)}>
        <SmartImage uri={cover} style={styles.relatedCover} />
        <View style={styles.relatedInfo}>
          <Text style={styles.relatedTitle} numberOfLines={2}>{title}</Text>
          <Text style={styles.relatedMeta}>{date}</Text>
        </View>
      </Pressable>
    );
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (errorText) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <MaterialCommunityIcons name="alert-circle-outline" size={moderateScale(48)} color={colors.textSecondary} />
        <Text style={styles.errorText}>{errorText}</Text>
        <Pressable style={styles.retryBtn} onPress={() => setLoading(true)}>
          <Text style={styles.retryBtnText}>重试</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.mainList}
        contentContainerStyle={styles.mainListContent}
        showsVerticalScrollIndicator={false}
      >
        {renderHeader()}
        {renderFooter()}
      </ScrollView>

      <View style={styles.sidebar}>
        <View style={styles.sidebarTabs}>
          <Pressable style={styles.sidebarTab} onPress={() => setSidebarTab('comments')}>
            <Text style={[styles.sidebarTabText, sidebarTab === 'comments' && styles.sidebarTabTextActive]}>
              评论 {commentsTotal !== undefined ? `(${formatCount(commentsTotal)})` : ''}
            </Text>
            {sidebarTab === 'comments' && <View style={styles.sidebarTabIndicator} />}
          </Pressable>
          <Pressable style={styles.sidebarTab} onPress={() => setSidebarTab('related')}>
            <Text style={[styles.sidebarTabText, sidebarTab === 'related' && styles.sidebarTabTextActive]}>
              相关推荐
            </Text>
            {sidebarTab === 'related' && <View style={styles.sidebarTabIndicator} />}
          </Pressable>
        </View>

        <View style={styles.sidebarContent}>
          {sidebarTab === 'comments' ? (
            <FlashList
              data={comments}
              renderItem={renderComment}
              keyExtractor={item => String(item.id)}
              onEndReached={handleLoadMoreComments}
              onEndReachedThreshold={0.5}
              ListEmptyComponent={
                commentsLoading ? (
                  <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
                ) : (
                  <View style={styles.emptyState}><Text style={styles.emptyText}>暂无评论</Text></View>
                )
              }
              ListFooterComponent={
                commentsLoadingMore ? <ActivityIndicator style={{ padding: 20 }} color={colors.accent} /> : null
              }
            />
          ) : (
            <FlashList
              data={authorMore}
              renderItem={renderRelatedItem}
              keyExtractor={item => String(item.id || item.cvid || item.cv_id)}
              ListEmptyComponent={
                authorMoreLoading ? (
                  <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />
                ) : (
                  <View style={styles.emptyState}><Text style={styles.emptyText}>暂无相关推荐</Text></View>
                )
              }
            />
          )}
        </View>
      </View>
    </View>
  );
}
