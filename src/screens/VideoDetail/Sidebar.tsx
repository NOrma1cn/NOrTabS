import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Dimensions, FlatList } from 'react-native';
import ReAnimated, { useSharedValue, useAnimatedStyle, withTiming, runOnJS, Easing, withSpring } from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import SmartImage from '@components/SmartImage';
import { colors } from '../../theme/colors';
import type { VideoCard } from '../../types/video';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CommentsPanel } from './SidebarRoutes/CommentsPanel';
import { NativeMusicPlayer } from './SidebarRoutes/NativeMusicPlayer';
import { SubtitlePanel } from './SidebarRoutes/SubtitlePanel';
import { EmojiText } from '../../components/EmojiText';
import { UpNextCard } from './InfoCards/UpNextCard';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface SidebarProps {
  upNext: VideoCard[];
  onSelectVideo: (video: VideoCard) => void;
  primaryInfo?: any;
  mode?: 'upnext' | 'desc' | 'comments' | 'music' | 'subtitle';
  musicAid?: number;
  musicCid?: number;
  musicTagName?: string;
  subtitles?: any[];
  commentOid?: number;
  comments?: any[];
  commentsLoading?: boolean;
  commentsTotal?: number;
  onBackFromComments: () => void;
  onBackFromMusic?: () => void;
  onBackFromSubtitle?: () => void;
  onClose?: () => void;
  currentCid?: number;
  currentBvid?: string;
  onPressUser?: (mid: number) => void;
  sidebarWidth?: number;
}

const FollowupList: React.FC<any> = ({ oid, totalCount, initialItems }) => {
  const [expanded, setExpanded] = useState(false);
  if (!oid || (!expanded && (!initialItems || initialItems.length <= 0))) return null;
  return (
    <View style={styles.followupBox}>
      {(initialItems || []).slice(0, expanded ? undefined : 2).map((x: any) => (
        <View key={x.id} style={styles.followupItem}>
          <View style={styles.followupItemRow}>
            <View style={styles.followupItemBody}>
              <Text style={styles.followupName} numberOfLines={1}>{x.uname}</Text>
              <EmojiText text={x.message || ''} textStyle={styles.followupText} atStyle={styles.atUserText} emojiMap={x.emojiMap} />
            </View>
          </View>
        </View>
      ))}
      {!expanded && totalCount > 2 && (
        <Pressable onPress={() => setExpanded(true)} style={styles.followupExpandBtn}>
          <Text style={styles.followupExpandText}>展开更多追评 ↓</Text>
        </Pressable>
      )}
    </View>
  );
};

export const Sidebar: React.FC<SidebarProps> = (props) => {
  const {
    upNext,
    onSelectVideo,
    primaryInfo,
    mode = 'upnext',
    musicAid,
    musicCid,
    musicTagName,
    subtitles,
    commentOid,
    comments,
    commentsLoading,
    commentsTotal,
    onBackFromComments,
    onBackFromMusic,
    onBackFromSubtitle,
    onClose,
    currentCid,
    currentBvid,
    onPressUser,
    sidebarWidth = 340
  } = props;

  const isOverlayActive = mode !== 'upnext';
  const translateY = useSharedValue(SCREEN_HEIGHT);
  const context = useSharedValue(0);
  const numColumns = sidebarWidth > 500 ? 2 : 1;

  // 滚动检测：滚动时显示时长，静止时显示播放量
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleScroll = useCallback(() => {
    if (!isScrolling) setIsScrolling(true);
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => setIsScrolling(false), 200);
  }, [isScrolling]);

  // 清理定时器
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    translateY.value = withTiming(isOverlayActive ? 0 : SCREEN_HEIGHT, { duration: 350, easing: Easing.out(Easing.quad) });
  }, [isOverlayActive, mode]);

  const panGesture = Gesture.Pan()
    .onStart(() => {
      context.value = translateY.value;
    })
    .onUpdate((event) => {
      if (isOverlayActive) {
        // 只允许向下拖动
        const nextY = context.value + event.translationY;
        translateY.value = nextY < 0 ? 0 : nextY;
      }
    })
    .onEnd((event) => {
      if (isOverlayActive) {
        if (event.translationY > 100 || event.velocityY > 500) {
          if (onClose) {
            runOnJS(onClose)();
          } else {
            runOnJS(onBackFromComments)();
          }
        } else {
          // 不再回弹，直接重置
          translateY.value = withTiming(0, { duration: 150 });
        }
      }
    });

  const renderActivePanel = () => {
    switch (mode) {
      case 'desc':
        return (
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} contentContainerStyle={styles.descScrollContent}>
            <View style={styles.descCoverContainer}>
              <SmartImage uri={primaryInfo?.cover || ''} variant="cover" style={styles.descCover} />
            </View>
            <View style={styles.descStatsRow}>
              <View style={styles.descStatItem}>
                <MaterialCommunityIcons name="play-circle" size={22} color={colors.accent} />
                <Text style={styles.descStatValue}>{formatCount(primaryInfo?.playCount || 0)}</Text>
              </View>
              <View style={styles.descStatItem}>
                <MaterialCommunityIcons name="comment-processing" size={22} color="#00AEEC" />
                <Text style={styles.descStatValue}>{formatCount(primaryInfo?.danmakuCount || 0)}</Text>
              </View>
              <View style={styles.descStatItem}>
                <MaterialCommunityIcons name="calendar-clock" size={22} color="#F3A034" />
                <Text style={styles.descStatValue}>{primaryInfo?.publishDate || '01-21'}</Text>
              </View>
            </View>
            <View style={styles.descUpCard}>
              <SmartImage uri={primaryInfo?.upFace || ''} variant="avatar" style={styles.descUpAvatar} />
              <View style={styles.descUpInfo}>
                <Text style={styles.descUpName}>{primaryInfo?.upName}</Text>
              </View>
              <Pressable style={styles.descFollowBtn}>
                <Text style={styles.descFollowBtnText}>关注</Text>
              </Pressable>
            </View>
            <View style={styles.descMainBox}>
              <Text style={styles.descMainText}>{primaryInfo?.desc || '暂无简介'}</Text>
            </View>
          </ScrollView>
        );
      case 'comments':
        return (
          <View style={styles.commentsRoot}>
            <CommentsPanel
              comments={comments}
              loading={commentsLoading}
              total={commentsTotal}
              commentOid={commentOid}
              onBack={onBackFromComments}
              FollowupListComponent={FollowupList as any}
              onPressUser={onPressUser}
            />
          </View>
        );
      case 'music':
        return musicAid && musicCid && (
          <NativeMusicPlayer
            aid={musicAid}
            cid={musicCid}
            bgmTagName={musicTagName}
            onBack={onBackFromMusic || onBackFromComments}
          />
        );
      case 'subtitle':
        return (
          <SubtitlePanel
            subtitles={subtitles || []}
            aid={primaryInfo?.aid || 0}
            cid={currentCid || 0}
            bvid={currentBvid || ''}
            onBack={onBackFromSubtitle || onBackFromComments}
          />
        );
      default:
        return null;
    }
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }]
  }));

  return (
    <View style={styles.root}>
      <FlatList
        key={numColumns}
        data={upNext}
        numColumns={numColumns}
        renderItem={({ item }) => (
          <View style={{ flex: 1 / numColumns, paddingHorizontal: numColumns > 1 ? 6 : 0 }}>
            <UpNextCard item={item} onPress={onSelectVideo} showDuration={isScrolling} />
          </View>
        )}
        keyExtractor={(item) => item.bvid || String(item.aid)}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: 12, paddingHorizontal: numColumns > 1 ? 10 : 12 }]}
        removeClippedSubviews={Platform.OS === 'android'}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      />
      <ReAnimated.View style={[styles.panelContainer, animatedStyle]}>
        <GestureDetector gesture={panGesture}>
          <View style={styles.panelHeader}>
            <View style={styles.panelHandle} />
          </View>
        </GestureDetector>
        <View style={[styles.panelContent, !(mode === 'comments' || mode === 'music') && styles.panelContentWithPadding]}>
          {renderActivePanel()}
        </View>
      </ReAnimated.View>
    </View>
  );
};

function formatCount(num: number): string {
  if (num >= 1e8) return (num / 1e8).toFixed(1) + '亿';
  if (num >= 1e4) return (num / 1e4).toFixed(1) + '万';
  return num.toString();
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, position: 'relative' },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 80, paddingHorizontal: 12 },
  panelContainer: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.background, zIndex: 100, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' },
  panelHeader: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, height: 32, alignItems: 'center', justifyContent: 'center' },
  panelHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)' },
  panelContent: { flex: 1, paddingTop: 32 },
  panelContentWithPadding: { paddingHorizontal: 16 },
  descScrollContent: { paddingBottom: 40 },
  descCoverContainer: { width: '100%', aspectRatio: 16 / 9, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surfaceMuted, marginBottom: 16 },
  descCover: { width: '100%', height: '100%' },
  descStatsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: 16, paddingVertical: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginBottom: 20 },
  descStatItem: { alignItems: 'center', gap: 6 },
  descStatValue: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
  descStatLabel: { fontSize: 11, color: colors.textSecondary },
  descUpCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.borderSoft, marginBottom: 16 },
  descUpAvatar: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  descUpInfo: { flex: 1 },
  descUpName: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  descFollowBtn: { backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  descFollowBtnText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  descMainBox: { paddingHorizontal: 4, marginBottom: 20 },
  descMainText: { fontSize: 16, lineHeight: 26, color: colors.textPrimary },
  atUserText: { fontSize: 12, color: colors.accent },
  followupBox: { marginTop: 8, padding: 10, backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: 8 },
  followupItem: { paddingVertical: 4 },
  followupItemRow: { flexDirection: 'row' },
  followupItemBody: { flex: 1 },
  followupName: { fontSize: 11, color: colors.textSecondary, fontWeight: '600' },
  followupText: { fontSize: 12, color: colors.textPrimary },
  followupExpandBtn: { marginTop: 6 },
  followupExpandText: { fontSize: 12, color: colors.accent },
  commentsRoot: { flex: 1 },
});
