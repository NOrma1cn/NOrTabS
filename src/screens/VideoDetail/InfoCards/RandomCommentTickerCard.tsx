import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, Animated, Easing, PanResponder, Linking } from 'react-native';
import { EmojiText } from '../../../components/EmojiText';

type TickerComment = {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  emojiMap?: Record<string, string>;
  like: number;
  ctime?: number;
};

export type SubtitleInfo = {
  id: number;
  lan: string;
  lan_doc: string;
  subtitle_url: string;
};

const CARD_HEIGHT = 54;

interface RandomCommentTickerCardProps {
  comments: TickerComment[];
  intervalMs?: number;
  onPress: () => void;
  onPressMusic?: () => void;
  onPressSubtitle?: () => void;
  onActiveChange?: (comment: TickerComment | null) => void;
  bgmTagName?: string;
  bgmMusicId?: string;
  bgmJumpUrl?: string;
  subtitles?: SubtitleInfo[];
}

export const RandomCommentTickerCard: React.FC<RandomCommentTickerCardProps> = ({
  comments,
  intervalMs = 6000,
  onPress,
  onPressMusic,
  onPressSubtitle,
  onActiveChange,
  bgmTagName,
  bgmMusicId,
  bgmJumpUrl,
  subtitles,
}) => {
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;
  const textTranslateY = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(0)).current;
  const onActiveChangeRef = useRef<RandomCommentTickerCardProps['onActiveChange']>(onActiveChange);
  const [page, setPage] = useState(0);
  const draggingRef = useRef(false);
  const grantTsRef = useRef(0);

  const hasMusic = !!bgmTagName;
  const hasSubtitle = Array.isArray(subtitles) && subtitles.length > 0;

  // 计算页面：0=评论, 1=音乐(如果有), 2=字幕(如果有)
  // 实际页面索引映射
  const pages: Array<'comment' | 'music' | 'subtitle'> = useMemo(() => {
    const p: Array<'comment' | 'music' | 'subtitle'> = ['comment'];
    if (hasMusic) p.push('music');
    if (hasSubtitle) p.push('subtitle');
    return p;
  }, [hasMusic, hasSubtitle]);

  const pageCount = pages.length;
  const currentPageType = pages[page] || 'comment';

  // 根据当前页计算 slideY 目标值
  const getSlideYForPage = (p: number) => -p * CARD_HEIGHT;

  const safeComments = useMemo(() => (Array.isArray(comments) ? comments.filter(Boolean) : []), [comments]);

  const active = useMemo(() => {
    if (!safeComments.length) return null;
    const i = Math.max(0, Math.min(index, safeComments.length - 1));
    return safeComments[i];
  }, [index, safeComments]);

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange;
  }, [onActiveChange]);

  useEffect(() => {
    const fn = onActiveChangeRef.current;
    if (typeof fn !== 'function') return;
    fn(active);
  }, [active]);

  useEffect(() => {
    if (!safeComments.length) {
      setIndex(0);
      return;
    }
    setIndex(Math.floor(Math.random() * safeComments.length));
  }, [safeComments.length]);

  useEffect(() => {
    if (!safeComments.length) return;
    const id = setInterval(() => {
      setTick((t) => t + 1);
      setIndex((prev) => {
        if (safeComments.length <= 1) return prev;
        let next = prev;
        let guard = 0;
        while (next === prev && guard < 10) {
          next = Math.floor(Math.random() * safeComments.length);
          guard++;
        }
        return next;
      });
    }, Math.max(1500, intervalMs));
    return () => clearInterval(id);
  }, [intervalMs, safeComments]);

  useEffect(() => {
    opacity.stopAnimation();
    textTranslateY.stopAnimation();
    opacity.setValue(0);
    textTranslateY.setValue(6);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textTranslateY, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [index, opacity, textTranslateY]);

  // 确保 page 在有效范围内
  useEffect(() => {
    if (page >= pageCount) setPage(Math.max(0, pageCount - 1));
  }, [pageCount, page]);

  useEffect(() => {
    const toValue = getSlideYForPage(page);
    Animated.timing(slideY, {
      toValue,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [page, slideY]);

  const panResponder = useMemo(() => {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: (_, g) => {
        if (pageCount <= 1) return false;
        const dy = Math.abs(g.dy);
        const dx = Math.abs(g.dx);
        return dy > 10 && dy > dx + 4;
      },
      onMoveShouldSetPanResponder: (_, g) => {
        if (pageCount <= 1) return false;
        const dy = Math.abs(g.dy);
        const dx = Math.abs(g.dx);
        return dy > 14 && dy > dx + 6;
      },
      onShouldBlockNativeResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        grantTsRef.current = Date.now();
        draggingRef.current = false;
        slideY.stopAnimation();
      },
      onPanResponderMove: (_, g) => {
        if (pageCount <= 1) return;
        if (Math.abs(g.dy) > 10) draggingRef.current = true;
        const base = getSlideYForPage(page);
        const minY = getSlideYForPage(pageCount - 1);
        const next = Math.max(minY, Math.min(0, base + g.dy));
        slideY.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        const isTap = !draggingRef.current && Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8;
        if (isTap) {
          handlePress();
          return;
        }

        if (pageCount <= 1) return;

        // 判断滑动方向
        const shouldGoNext = g.dy < -12 || g.vy < -0.35;
        const shouldGoPrev = g.dy > 12 || g.vy > 0.35;

        let newPage = page;
        if (shouldGoNext && page < pageCount - 1) {
          newPage = page + 1;
        } else if (shouldGoPrev && page > 0) {
          newPage = page - 1;
        }

        setPage(newPage);

        if (newPage === page) {
          // 回弹到当前页
          const toValue = getSlideYForPage(page);
          Animated.timing(slideY, {
            toValue,
            duration: 180,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start();
        }

        setTimeout(() => {
          draggingRef.current = false;
        }, 120);
      },
      onPanResponderTerminate: () => {
        setTimeout(() => {
          draggingRef.current = false;
        }, 120);
      },
    });
  }, [pageCount, page, slideY]);

  const handlePress = () => {
    const pageType = pages[page];
    if (pageType === 'music' && typeof onPressMusic === 'function') {
      onPressMusic();
      return;
    }
    if (pageType === 'subtitle' && typeof onPressSubtitle === 'function') {
      onPressSubtitle();
      return;
    }
    onPress();
  };

  // 字幕信息
  const subtitleLanguages = useMemo(() => {
    if (!subtitles || subtitles.length === 0) return '';
    return subtitles.map(s => s.lan_doc).join('、');
  }, [subtitles]);

  // 计算各层透明度
  const getLayerOpacity = (targetPage: number) => {
    return slideY.interpolate({
      inputRange: [getSlideYForPage(targetPage + 0.5), getSlideYForPage(targetPage), getSlideYForPage(targetPage - 0.5)],
      outputRange: [0, 1, 0],
      extrapolate: 'clamp',
    });
  };

  const commentIndex = pages.indexOf('comment');
  const musicIndex = pages.indexOf('music');
  const subtitleIndex = pages.indexOf('subtitle');

  return (
    <View style={styles.card} {...panResponder.panHandlers}>
      {/* 背景层 */}
      {commentIndex >= 0 && (
        <Animated.View pointerEvents="none" style={[styles.bgLayer, styles.bgLayerComment, { opacity: getLayerOpacity(commentIndex) }]} />
      )}
      {musicIndex >= 0 && (
        <Animated.View pointerEvents="none" style={[styles.bgLayer, styles.bgLayerMusic, { opacity: getLayerOpacity(musicIndex) }]} />
      )}
      {subtitleIndex >= 0 && (
        <Animated.View pointerEvents="none" style={[styles.bgLayer, styles.bgLayerSubtitle, { opacity: getLayerOpacity(subtitleIndex) }]} />
      )}

      <View style={styles.row}>
        <View style={styles.avatarWrap}>
          {/* 评论头像 */}
          {commentIndex >= 0 && (
            <Animated.View style={[styles.avatarLayer, { opacity: getLayerOpacity(commentIndex) }]}>
              {active?.avatar ? (
                <Image
                  source={{ uri: active.avatar }}
                  style={styles.avatar}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarPlaceholderText}>评</Text>
                </View>
              )}
            </Animated.View>
          )}

          {/* 音乐头像 */}
          {musicIndex >= 0 && (
            <Animated.View style={[styles.avatarLayer, { opacity: getLayerOpacity(musicIndex) }]}>
              <View style={[styles.avatarPlaceholder, styles.musicAvatarPlaceholder]}>
                <Text style={styles.musicAvatarText}>音</Text>
              </View>
            </Animated.View>
          )}

          {/* 字幕头像 */}
          {subtitleIndex >= 0 && (
            <Animated.View style={[styles.avatarLayer, { opacity: getLayerOpacity(subtitleIndex) }]}>
              <View style={[styles.avatarPlaceholder, styles.subtitleAvatarPlaceholder]}>
                <Text style={styles.subtitleAvatarText}>字</Text>
              </View>
            </Animated.View>
          )}
        </View>

        <View style={styles.contentArea}>
          <Animated.View style={[styles.pages, { transform: [{ translateY: slideY }] }]}>
            {/* 评论页 */}
            <View style={styles.page}>
              <Animated.View style={[styles.textGroup, { opacity, transform: [{ translateY: textTranslateY }] }]}>
                <View style={styles.metaLine}>
                  <View style={[styles.typeDot, { backgroundColor: '#fb7299' }]} />
                  <Text style={styles.metaText}>热评</Text>
                  <Text style={styles.metaTextSub}>{active ? `· ${formatCount(active.like)} 赞` : '· 暂无评论'}</Text>
                </View>
                <EmojiText
                  text={active ? `"${active.message}"` : '暂时还没有评论'}
                  textStyle={styles.mainLine}
                  numberOfLines={1}
                  emojiMap={active?.emojiMap}
                />
              </Animated.View>
            </View>

            {/* 音乐页 */}
            {hasMusic && (
              <View style={styles.page}>
                <View style={styles.textGroup}>
                  <View style={styles.metaLine}>
                    <View style={[styles.typeDot, { backgroundColor: '#4e9cff' }]} />
                    <Text style={styles.metaText}>听歌识曲</Text>
                    {!!bgmMusicId && <Text style={styles.metaTextSub} numberOfLines={1}>{`· ${bgmMusicId}`}</Text>}
                  </View>
                  <Text style={styles.mainLine} numberOfLines={1}>
                    {bgmTagName || '未识别到背景音乐'}
                  </Text>
                </View>
              </View>
            )}

            {/* 字幕页 */}
            {hasSubtitle && (
              <View style={styles.page}>
                <View style={styles.textGroup}>
                  <View style={styles.metaLine}>
                    <View style={[styles.typeDot, { backgroundColor: '#10b981' }]} />
                    <Text style={styles.metaText}>CC 字幕</Text>
                    <Text style={styles.metaTextSub} numberOfLines={1}>{`· ${subtitles!.length} 种语言`}</Text>
                  </View>
                  <Text style={styles.mainLine} numberOfLines={1}>
                    {subtitleLanguages}
                  </Text>
                </View>
              </View>
            )}
          </Animated.View>
        </View>

        {pageCount > 1 ? (
          <View style={styles.levelDots}>
            {pages.map((_, i) => (
              <View key={i} style={[styles.levelDot, page === i && styles.levelDotActive]} />
            ))}
          </View>
        ) : (
          <View style={styles.levelDotsSpacer} />
        )}
      </View>
    </View>
  );
};

function formatCount(num: number): string {
  if (!num || num <= 0) return '0';
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return String(num);
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    height: CARD_HEIGHT,
    borderRadius: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    borderBottomColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  bgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bgLayerComment: {
    backgroundColor: '#0a0a0a',
  },
  bgLayerMusic: {
    backgroundColor: '#08121f',
  },
  bgLayerSubtitle: {
    backgroundColor: '#051210',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingRight: 10,
    gap: 12,
  },
  avatarWrap: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#222',
    overflow: 'hidden',
    opacity: 0.8,
  },
  avatarLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholderText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
  },
  musicAvatarPlaceholder: {
    backgroundColor: 'rgba(78, 156, 255, 0.18)',
  },
  musicAvatarText: {
    fontSize: 12,
    color: '#4e9cff',
    fontWeight: '700',
  },
  subtitleAvatarPlaceholder: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
  },
  subtitleAvatarText: {
    fontSize: 12,
    color: '#10b981',
    fontWeight: '700',
  },
  textGroup: {
    flex: 1,
    minWidth: 0,
  },
  contentArea: {
    flex: 1,
    minWidth: 0,
    height: CARD_HEIGHT,
    overflow: 'hidden',
  },
  pages: {
    width: '100%',
  },
  page: {
    height: CARD_HEIGHT,
    justifyContent: 'flex-start',
    paddingTop: 4,
  },
  levelDots: {
    width: 10,
    height: CARD_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    opacity: 0.75,
  },
  levelDotsSpacer: {
    width: 10,
    height: CARD_HEIGHT,
  },
  levelDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  levelDotActive: {
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  typeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  metaText: {
    fontSize: 10,
    color: '#555',
  },
  metaTextSub: {
    fontSize: 10,
    color: '#555',
    opacity: 0.5,
  },
  mainLine: {
    fontSize: 13,
    color: '#d0d0d0',
    lineHeight: 18,
  },
});
