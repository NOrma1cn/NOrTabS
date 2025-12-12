import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, Animated, Easing, PanResponder, Linking } from 'react-native';

type TickerComment = {
  id: number;
  uname: string;
  avatar?: string;
  message: string;
  like: number;
  ctime?: number;
};

const CARD_HEIGHT = 54;

interface RandomCommentTickerCardProps {
  comments: TickerComment[];
  intervalMs?: number;
  onPress: () => void;
  onPressMusic?: () => void;
  onActiveChange?: (comment: TickerComment | null) => void;
  bgmTagName?: string;
  bgmMusicId?: string;
  bgmJumpUrl?: string;
}

export const RandomCommentTickerCard: React.FC<RandomCommentTickerCardProps> = ({
  comments,
  intervalMs = 6000,
  onPress,
  onPressMusic,
  onActiveChange,
  bgmTagName,
  bgmMusicId,
  bgmJumpUrl,
}) => {
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;
  const textTranslateY = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(0)).current;
  const onActiveChangeRef = useRef<RandomCommentTickerCardProps['onActiveChange']>(onActiveChange);
  const [page, setPage] = useState<0 | 1>(0);
  const draggingRef = useRef(false);
  const grantTsRef = useRef(0);

  const hasMusic = !!bgmTagName;
  const pageCount = hasMusic ? 2 : 1;

  const commentLayerOpacity = useMemo(
    () =>
      slideY.interpolate({
        inputRange: [-CARD_HEIGHT, 0],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [slideY]
  );
  const musicLayerOpacity = useMemo(
    () =>
      slideY.interpolate({
        inputRange: [-CARD_HEIGHT, 0],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    [slideY]
  );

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

  useEffect(() => {
    if (!hasMusic && page !== 0) setPage(0);
  }, [hasMusic, page]);

  useEffect(() => {
    const toValue = page === 1 ? -CARD_HEIGHT : 0;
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
        if (!hasMusic) return false;
        const dy = Math.abs(g.dy);
        const dx = Math.abs(g.dx);
        return dy > 2 && dy > dx;
      },
      onMoveShouldSetPanResponder: (_, g) => {
        if (!hasMusic) return false;
        const dy = Math.abs(g.dy);
        const dx = Math.abs(g.dx);
        return dy > 4 && dy > dx;
      },
      onShouldBlockNativeResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        grantTsRef.current = Date.now();
        draggingRef.current = false;
        slideY.stopAnimation();
      },
      onPanResponderMove: (_, g) => {
        if (!hasMusic) return;
        if (Math.abs(g.dy) > 2) draggingRef.current = true;
        const base = page === 1 ? -CARD_HEIGHT : 0;
        const next = Math.max(-CARD_HEIGHT, Math.min(0, base + g.dy));
        slideY.setValue(next);
      },
      onPanResponderRelease: (_, g) => {
        const isTap = !draggingRef.current && Math.abs(g.dx) < 3 && Math.abs(g.dy) < 3;
        if (isTap) {
          handlePress();
          return;
        }

        if (!hasMusic) return;
        const shouldGoMusic = g.dy < -12 || (page === 0 && g.vy < -0.35);
        const shouldGoComment = g.dy > 12 || (page === 1 && g.vy > 0.35);
        if (shouldGoMusic) setPage(1);
        else if (shouldGoComment) setPage(0);
        else {
          // 回弹到当前页
          const toValue = page === 1 ? -CARD_HEIGHT : 0;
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
  }, [hasMusic, page, slideY]);

  const handlePress = () => {
    if (page === 1 && typeof onPressMusic === 'function') {
      onPressMusic();
      return;
    }
    onPress();
  };

  return (
    <View style={styles.card} {...panResponder.panHandlers}>
      <Animated.View pointerEvents="none" style={[styles.bgLayer, styles.bgLayerComment, { opacity: commentLayerOpacity }]} />
      <Animated.View pointerEvents="none" style={[styles.bgLayer, styles.bgLayerMusic, { opacity: musicLayerOpacity }]} />
      <View style={styles.row}>
        <View style={styles.avatarWrap}>
          <Animated.View style={[styles.avatarLayer, { opacity: commentLayerOpacity }]}>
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

          <Animated.View style={[styles.avatarLayer, { opacity: musicLayerOpacity }]}>
            <View style={[styles.avatarPlaceholder, styles.musicAvatarPlaceholder]}>
              <Text style={styles.musicAvatarText}>音</Text>
            </View>
          </Animated.View>
        </View>

        <View style={styles.contentArea}>
          <Animated.View style={[styles.pages, { transform: [{ translateY: slideY }] }]}>
            <View style={styles.page}>
              <Animated.View style={[styles.textGroup, { opacity, transform: [{ translateY: textTranslateY }] }]}>
                <View style={styles.metaLine}>
                  <View style={[styles.typeDot, { backgroundColor: '#fb7299' }]} />
                  <Text style={styles.metaText}>热评</Text>
                  <Text style={styles.metaTextSub}>{active ? `· ${formatCount(active.like)} 赞` : '· 暂无评论'}</Text>
                </View>
                <Text style={styles.mainLine} numberOfLines={1}>
                  {active ? `“${active.message}”` : '暂时还没有评论'}
                </Text>
              </Animated.View>
            </View>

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
          </Animated.View>
        </View>

        {pageCount > 1 ? (
          <View style={styles.levelDots}>
            <View style={[styles.levelDot, page === 0 && styles.levelDotActive]} />
            <View style={[styles.levelDot, page === 1 && styles.levelDotActive]} />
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
