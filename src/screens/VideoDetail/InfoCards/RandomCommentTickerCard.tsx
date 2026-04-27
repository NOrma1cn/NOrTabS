import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { Image, StyleSheet, Text, View, Pressable, Linking } from 'react-native';
import Animated, {
  Easing,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { EmojiText } from '../../../components/EmojiText';
import { colors } from '../../../theme/colors';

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

const CARD_HEIGHT = 100;
const SLIDE_TIMING_OPTS = { duration: 400, easing: Easing.bezier(0.25, 0.1, 0.25, 1) };
const AUTO_PLAY_INTERVAL = 5000; 

interface RandomCommentTickerCardProps {
  comments: TickerComment[];
  commentsTotal?: number;
  onPress: () => void;
  onPressMusic?: () => void;
  onPressSubtitle?: () => void;
  onActiveChange?: (comment: TickerComment | null) => void;
  bgmTag?: { tagName?: string; musicId?: string; jumpUrl?: string };
  subtitles?: SubtitleInfo[];
}

export const RandomCommentTickerCard: React.FC<RandomCommentTickerCardProps> = ({
  comments,
  commentsTotal = 0,
  onPress,
  onPressMusic,
  onPressSubtitle,
  bgmTag,
  subtitles,
}) => {
  const [page, setPage] = useState(0);
  const [commentIndex, setCommentIndex] = useState(0);
  const [width, setWidth] = useState(0);
  
  const slideX = useSharedValue(0);
  const commentOpacity = useSharedValue(1);
  const autoPlayTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  const hasMusic = !!(bgmTag?.tagName);
  const hasSubtitle = Array.isArray(subtitles) && subtitles.length > 0;

  const pages: Array<'comment' | 'music' | 'subtitle'> = useMemo(() => {
    const p: Array<'comment' | 'music' | 'subtitle'> = ['comment'];
    if (hasMusic) p.push('music');
    if (hasSubtitle) p.push('subtitle');
    return p;
  }, [hasMusic, hasSubtitle]);

  const pageCount = pages.length;
  const safeComments = useMemo(() => (Array.isArray(comments) ? comments.filter(Boolean) : []), [comments]);

  // 当评论列表变化时重置索引（通过第一条评论的 ID 来检测）
  const firstCommentId = safeComments[0]?.id;
  useEffect(() => {
    setCommentIndex(0);
  }, [firstCommentId]);

  const activeComment = safeComments[commentIndex] || null;

  // 辅助函数：切换到下一条评论
  const goToNextComment = useCallback(() => {
    setCommentIndex((prev) => (prev + 1) % safeComments.length);
  }, [safeComments.length]);

  // 1. 评论自动轮播逻辑
  useEffect(() => {
    if (pages[page] === 'comment' && safeComments.length > 1) {
      autoPlayTimerRef.current = setInterval(() => {
        commentOpacity.value = withTiming(0, { duration: 300 }, (finished) => {
          if (finished) {
            runOnJS(goToNextComment)();
            commentOpacity.value = withTiming(1, { duration: 300 });
          }
        });
      }, AUTO_PLAY_INTERVAL);
    }
    return () => {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    };
  }, [page, safeComments.length, pages, goToNextComment]);

  // 2. 页面水平切换动画
  useEffect(() => {
    if (width > 0) {
      // 确保 page 索引不越界
      const safePage = Math.min(page, pageCount - 1);
      if (safePage !== page) setPage(safePage);
      
      slideX.value = withTiming(-safePage * width, SLIDE_TIMING_OPTS);
      commentOpacity.value = 1; 
    }
  }, [page, width, pageCount]);

  const handlePress = useCallback(() => {
    const type = pages[page];
    if (type === 'music') {
      if (bgmTag?.jumpUrl) Linking.openURL(bgmTag.jumpUrl).catch(() => {});
      onPressMusic?.();
    } else if (type === 'subtitle') {
      onPressSubtitle?.();
    } else {
      onPress();
    }
  }, [pages, page, bgmTag, onPress, onPressMusic, onPressSubtitle]);

  const onPageChange = useCallback((dir: 'next' | 'prev') => {
    setPage((prev) => {
      if (dir === 'next') return (prev + 1) % pageCount;
      return (prev - 1 + pageCount) % pageCount;
    });
  }, [pageCount]);

  const panGesture = Gesture.Pan()
    .enabled(pageCount > 1)
    .activeOffsetX([-20, 20])
    .onEnd((e) => {
      if (e.translationX < -50) {
        runOnJS(onPageChange)('next');
      } else if (e.translationX > 50) {
        runOnJS(onPageChange)('prev');
      }
    });

  const sliderStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX.value }],
  }));

  const commentContentStyle = useAnimatedStyle(() => ({
    opacity: commentOpacity.value,
  }));

  const currentLabel = useMemo(() => {
    const type = pages[page] || 'comment';
    if (type === 'music') {
      const cleanedName = bgmTag?.tagName?.replace(/^发现\s*/, '').replace(/[《》]/g, '') || '背景音乐';
      return `发现 ${cleanedName}`;
    }
    if (type === 'subtitle') return 'CC 字幕';
    return `评论 ${formatCount(commentsTotal)}`;
  }, [pages, page, commentsTotal, bgmTag?.tagName]);

  const renderCommentPage = () => {
    const hasComments = safeComments.length > 0;
    const displayMessage = hasComments
      ? activeComment?.message
      : (commentsTotal > 0 ? '评论加载中...' : '期待你的评论...');

    return (
      <View style={[styles.page, { width: width || 300 }]}>
        <Animated.View style={[styles.commentInner, commentContentStyle]}>
          <View style={styles.commentHeader}>
            <View style={styles.authorContainer}>
              <Image
                source={{ uri: activeComment?.avatar || 'https://i0.hdslb.com/bfs/face/member/noface.jpg' }}
                style={styles.authorAvatar}
              />
              <Text style={styles.authorName} numberOfLines={1}>{activeComment?.uname || '游客'}</Text>
            </View>
            <View style={styles.metaContainer}>
              <MaterialCommunityIcons name="thumb-up-outline" size={12} color={colors.textSecondary} />
              <Text style={styles.metaText}>{formatCount(activeComment?.like || 0)}</Text>
            </View>
          </View>
          <View style={styles.commentBody}>
            <EmojiText
              text={displayMessage || '期待你的评论...'}
              textStyle={styles.messageText}
              numberOfLines={2}
              emojiMap={hasComments ? activeComment?.emojiMap : undefined}
            />
          </View>
        </Animated.View>
        <View style={styles.chipContainer}>
           <Text style={styles.chipText}>
             {hasComments ? `热门评论 · ${commentIndex + 1}/${safeComments.length}` : '热门评论'}
           </Text>
        </View>
      </View>
    );
  };

  const renderMusicPage = () => (
    <View style={[styles.page, { width: width || 300 }]}>
      <View style={styles.mediaRow}>
        <View style={[styles.mediaIconBox, { backgroundColor: 'rgba(255, 64, 129, 0.1)' }]}>
          <MaterialCommunityIcons name="music-note" size={24} color="#FF4081" />
        </View>
        <View style={styles.mediaContent}>
          <Text style={styles.mediaTitle} numberOfLines={1}>
            {bgmTag?.tagName?.replace(/^发现\s*/, '').replace(/[《》]/g, '')}
          </Text>
          <Text style={styles.mediaSubtitle}>背景音乐已识别</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
      </View>
    </View>
  );

  const renderSubtitlePage = () => (
    <View style={[styles.page, { width: width || 300 }]}>
      <View style={styles.mediaRow}>
        <View style={[styles.mediaIconBox, { backgroundColor: 'rgba(78, 156, 255, 0.1)' }]}>
          <MaterialCommunityIcons name="closed-caption" size={24} color="#4e9cff" />
        </View>
        <View style={styles.mediaContent}>
          <Text style={styles.mediaTitle} numberOfLines={1}>
            {subtitles?.map(s => s.lan_doc).join(' · ')}
          </Text>
          <Text style={styles.mediaSubtitle}>智能识别字幕 ({subtitles?.length})</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
      </View>
    </View>
  );

  return (
    <GestureDetector gesture={panGesture}>
      <View 
        style={styles.outerContainer} 
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        <View style={styles.legendContainer}>
          <Text style={styles.legendText} numberOfLines={1}>{currentLabel}</Text>
        </View>

        <Pressable 
          onPress={handlePress} 
          style={styles.cardContainer}
          android_ripple={{ color: 'rgba(255, 255, 255, 0.08)' }}
        >
          <Animated.View style={[styles.slider, sliderStyle, { width: (width || 300) * pageCount, flexDirection: 'row' }]}>
            {pages.map((type) => {
              if (type === 'comment') return <View key="comment">{renderCommentPage()}</View>;
              if (type === 'music') return <View key="music">{renderMusicPage()}</View>;
              if (type === 'subtitle') return <View key="subtitle">{renderSubtitlePage()}</View>;
              return null;
            })}
          </Animated.View>

          {pageCount > 1 && (
            <View style={styles.cornerIndicators}>
              {pages.map((_, i) => (
                <View 
                  key={i} 
                  style={[styles.cDot, page === i && styles.cDotActive]} 
                />
              ))}
            </View>
          )}
        </Pressable>
      </View>
    </GestureDetector>
  );
};

function formatCount(num: number): string {
  if (!num || num <= 0) return '0';
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return String(num);
}

const styles = StyleSheet.create({
  outerContainer: { width: '100%', paddingTop: 10, position: 'relative' },
  legendContainer: { position: 'absolute', top: 0, left: 16, zIndex: 10, backgroundColor: colors.background, paddingHorizontal: 8 },
  legendText: { fontSize: 10, fontWeight: '600', color: colors.textSecondary, letterSpacing: 0.3 },
  cardContainer: { height: CARD_HEIGHT, width: '100%', borderRadius: 12, backgroundColor: 'rgba(255, 255, 255, 0.02)', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.08)' },
  slider: { height: CARD_HEIGHT },
  page: { height: CARD_HEIGHT, padding: 14, justifyContent: 'space-between' },
  commentInner: { flex: 1 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  authorContainer: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 },
  authorAvatar: { width: 20, height: 20, borderRadius: 10, marginRight: 8, backgroundColor: 'rgba(255,255,255,0.1)' },
  authorName: { fontSize: 12, color: colors.textSecondary, fontWeight: '500' },
  metaContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, gap: 4 },
  metaText: { fontSize: 11, color: colors.textSecondary, fontWeight: '500' },
  commentBody: { flex: 1, justifyContent: 'center', marginTop: 2, marginBottom: 2 },
  messageText: { fontSize: 14, lineHeight: 20, color: 'rgba(255, 255, 255, 0.92)', fontWeight: '400' },
  chipContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chipText: { fontSize: 10, color: 'rgba(255, 255, 255, 0.4)', fontWeight: '600', letterSpacing: 0.5, backgroundColor: 'rgba(255,255,255,0.06)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  mediaRow: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  mediaIconBox: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  mediaContent: { flex: 1, justifyContent: 'center' },
  mediaTitle: { fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginBottom: 4 },
  mediaSubtitle: { fontSize: 12, color: colors.textSecondary },
  cornerIndicators: { position: 'absolute', bottom: 12, right: 14, flexDirection: 'row', alignItems: 'center', gap: 5 },
  cDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.15)' },
  cDotActive: { backgroundColor: colors.accent, width: 8, height: 3, borderRadius: 2 },
});
