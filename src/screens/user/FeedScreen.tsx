import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, ActivityIndicator, FlatList } from 'react-native';
import Reanimated, { FadeInDown } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { useGlobalPlayerActions } from '../../context/GlobalPlayerContext';
import { colors } from '../../theme/colors';
import { checkLogin, fetchFollowings, fetchDynamicAll, fetchSpaceVideos, type FollowingItem } from '../../api/bilibili';
import type { VideoCard as VideoCardType } from '../../types/video';
import SmartImage from '@components/SmartImage';
import { useResponsive } from '../../utils/responsive';

const DEFAULT_FACE = 'https://i0.hdslb.com/bfs/face/member/noface.jpg';
const DEFAULT_COVER = 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg';

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '00:00';
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${String(h).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

const FeedScreen = React.memo(function FeedScreen() {
  const { moderateScale, width: screenWidth } = useResponsive();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { openVideo } = useGlobalPlayerActions();
  
  const [selfMid, setSelfMid] = useState<number | null>(null);
  const [followings, setFollowings] = useState<FollowingItem[]>([]);
  const [selectedMid, setSelectedMid] = useState<number | null>(null);
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // 用 Ref 存储状态以打破依赖循环
  const isRequestingRef = useRef(false);
  const offsetRef = useRef<string | undefined>(undefined);
  const pageRef = useRef(1);
  const activeRequestIdRef = useRef<string | number | 'all'>('all');

  const isNarrow = screenWidth < 1100;
  const sidebarWidth = moderateScale(isNarrow ? 220 : 260, 0.3);
  const availableWidth = screenWidth - sidebarWidth;
  
  const numColumns = useMemo(() => {
    const baseCardWidth = moderateScale(280, 0.3);
    const cols = Math.floor(availableWidth / baseCardWidth);
    return Math.max(2, Math.min(6, cols));
  }, [availableWidth, moderateScale]);

  const followingMap = useMemo(() => {
    const map = new Map<number, FollowingItem>();
    followings.forEach((f) => { if (f?.mid) map.set(f.mid, f); });
    return map;
  }, [followings]);

  const applyVideoFallbacks = useCallback((list: VideoCardType[], ownerMid?: number) => {
    const owner = ownerMid ? followingMap.get(ownerMid) : undefined;
    return list.map((v) => {
      const fromFollow = v.upMid ? followingMap.get(v.upMid) : undefined;
      const face = v.upFace || fromFollow?.face || owner?.face || DEFAULT_FACE;
      const name = v.upName || fromFollow?.uname || owner?.uname || '';
      return { ...v, cover: v.cover || DEFAULT_COVER, upFace: face, upName: name, upMid: v.upMid ?? fromFollow?.mid ?? owner?.mid };
    });
  }, [followingMap]);

  const loadFeedAll = useCallback(async (isLoadMore = false) => {
    const requestId = 'all';
    if (isRequestingRef.current) return;
    
    if (!isLoadMore) {
      activeRequestIdRef.current = requestId;
      setLoading(true);
      setVideos([]);
      offsetRef.current = undefined;
    } else {
      if (!hasMore) return;
      setLoadingMore(true);
    }

    isRequestingRef.current = true;
    try {
      let accumulatedItems: VideoCardType[] = [];
      let currentOffset = isLoadMore ? offsetRef.current : undefined;
      const { items, nextOffset } = await fetchDynamicAll(currentOffset);
      
      if (activeRequestIdRef.current !== requestId) return;

      const mapped = applyVideoFallbacks(items);
      accumulatedItems = mapped;
      offsetRef.current = nextOffset;
      setHasMore(!!nextOffset);
      
      if (isLoadMore) setVideos(prev => [...prev, ...accumulatedItems]);
      else setVideos(accumulatedItems);
    } catch (e) {
      console.error(e);
    } finally {
      isRequestingRef.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, [applyVideoFallbacks, hasMore]);

  const loadFeedOf = useCallback(async (mid: number, p = 1) => {
    const requestId = mid;
    if (isRequestingRef.current) return;

    if (p === 1) {
      activeRequestIdRef.current = requestId;
      setLoading(true);
      setVideos([]);
      pageRef.current = 1;
    } else {
      if (!hasMore) return;
      setLoadingMore(true);
    }

    isRequestingRef.current = true;
    try {
      const items = await fetchSpaceVideos(mid, p, 30);
      if (activeRequestIdRef.current !== requestId) return;
      const mapped = applyVideoFallbacks(items, mid);
      
      if (p > 1) setVideos(prev => [...prev, ...mapped]);
      else setVideos(mapped);
      
      pageRef.current = p;
      setHasMore(items.length >= 30);
    } catch (e) {
      console.error(e);
    } finally {
      isRequestingRef.current = false;
      setLoading(false);
      setLoadingMore(false);
    }
  }, [applyVideoFallbacks, hasMore]);

  useEffect(() => {
    (async () => {
      try {
        const nav = await checkLogin();
        if (nav?.isLogin && nav.mid) {
          setSelfMid(nav.mid);
          const list = await fetchFollowings(nav.mid, 1, 50);
          setFollowings(list);
        }
      } catch {}
    })();
  }, []);

  // 核心 Effect：只监听 selectedMid 的变化
  useEffect(() => {
    if (selectedMid) loadFeedOf(selectedMid, 1);
    else loadFeedAll(false);
  }, [selectedMid]); // 移除了对加载函数的依赖，因为它们现在是稳定的

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (selectedMid) await loadFeedOf(selectedMid, 1);
      else await loadFeedAll(false);
    } finally {
      setRefreshing(false);
    }
  }, [selectedMid, loadFeedAll, loadFeedOf]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    if (selectedMid) loadFeedOf(selectedMid, pageRef.current + 1);
    else loadFeedAll(true);
  }, [loading, loadingMore, hasMore, selectedMid, loadFeedOf, loadFeedAll]);

  const sidebarItems = useMemo(() => [{ mid: 0, uname: '全部', face: DEFAULT_FACE } as FollowingItem, ...followings], [followings]);

  return (
    <View style={styles.root}>
      <View style={[styles.sidebar, { width: sidebarWidth, marginLeft: moderateScale(12, 0.2) }]}>        
        <ScrollView style={styles.sidebarScroll} contentContainerStyle={styles.sidebarContent}>
          {sidebarItems.map((u, idx) => {
            const isAll = idx === 0;
            const active = isAll ? selectedMid === null : selectedMid === u.mid;
            const avatarSize = moderateScale(32, 0.2);
            return (
              <Pressable
                key={isAll ? 'all' : String(u.mid)}
                style={[
                  styles.item,
                  { height: moderateScale(48, 0.2), paddingHorizontal: moderateScale(10, 0.2) },
                  active && styles.itemActive,
                  isAll && styles.itemAll
                ]}
                onPress={() => (isAll ? setSelectedMid(null) : setSelectedMid(u.mid))}
              >
                <View style={[styles.avatarBox, { width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }, isAll && styles.iconBox]}>
                  {isAll ? (
                    <Text style={[styles.iconText, { fontSize: moderateScale(13, 0.2) }]}>全</Text>
                  ) : (
                    <SmartImage
                      uri={u.face || DEFAULT_FACE}
                      fallbackUri={DEFAULT_FACE}
                      variant="avatar"
                      style={{ width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 }}   
                    />
                  )}
                </View>
                <Text style={[styles.itemText, { fontSize: moderateScale(13, 0.2) }]} numberOfLines={1}>{u.uname}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.content}>
        {loading && videos.length === 0 ? (
          <View style={styles.centerLoading}><ActivityIndicator size="large" color={colors.accent} /></View>
        ) : (
          <FlatList
            key={`feed-list-${numColumns}`}
            data={videos}
            keyExtractor={(item, index) => `${item.bvid}_${index}`}
            renderItem={({ item, index }) => (
              <VideoCardItem item={item} index={index} numColumns={numColumns} onPress={openVideo} />
            )}
            numColumns={numColumns}
            contentContainerStyle={[styles.flashListContent, { padding: moderateScale(8, 0.2) }]}
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.5}
            removeClippedSubviews={true}
            maxToRenderPerBatch={10}
            windowSize={5}
            ListFooterComponent={loadingMore ? <View style={styles.footerLoading}><ActivityIndicator color={colors.accent} /></View> : null}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
          />
        )}
      </View>
    </View>
  );
});

const VideoCardItem = React.memo(({ item, index, numColumns, onPress }: { 
  item: VideoCardType; index: number; numColumns: number; onPress: (v: VideoCardType) => void;
}) => {
  const { moderateScale } = useResponsive();
  const responsive = {
    titleSize: moderateScale(14, 0.2),
    metaSize: moderateScale(11, 0.2),
    avatarSize: moderateScale(28, 0.2),
    radius: moderateScale(12, 0.2),
    gap: moderateScale(8, 0.2),
  };
  return (
    <Reanimated.View entering={FadeInDown.delay(Math.min((index % 9) * 50, 450)).duration(400)} style={[styles.card, { maxWidth: `${100 / numColumns}%` }]}>
      <Pressable onPress={() => onPress(item)}>
        <View style={[styles.thumbBox, { borderRadius: responsive.radius }]}>
          <SmartImage uri={item.cover} fallbackUri={DEFAULT_COVER} variant="cover" style={styles.thumbImg} />
          <View style={styles.durationPill}><Text style={styles.durationText}>{formatDuration(item.duration)}</Text></View>
        </View>
        <View style={[styles.cardInfo, { marginTop: moderateScale(8, 0.2), columnGap: responsive.gap }]}>
          <SmartImage uri={item.upFace} fallbackUri={DEFAULT_FACE} variant="avatar" style={[styles.upAvatar, { width: responsive.avatarSize, height: responsive.avatarSize, borderRadius: responsive.avatarSize / 2 }]} />
          <View style={styles.details}>
            <Text style={[styles.title, { fontSize: responsive.titleSize, lineHeight: responsive.titleSize * 1.2 }]} numberOfLines={2}>{item.title}</Text>
            <View style={styles.metaRow}><Text style={[styles.meta, { fontSize: responsive.metaSize }]} numberOfLines={1}>{item.upName}</Text></View>
          </View>
        </View>
      </Pressable>
    </Reanimated.View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  sidebar: { height: '94%', alignSelf: 'center', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surface },
  sidebarScroll: { flex: 1 },
  sidebarContent: { paddingVertical: 10 },
  item: { flexDirection: 'row', alignItems: 'center', marginBottom: 4, borderRadius: 10 },
  itemActive: { backgroundColor: colors.surfaceMuted },
  itemAll: { marginBottom: 8 },
  avatarBox: { marginRight: 10, overflow: 'hidden', backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  iconBox: { backgroundColor: '#FF6C9F' },
  iconText: { color: '#fff', fontWeight: '700' },
  avatar: { backgroundColor: colors.surfaceMuted },
  itemText: { color: colors.textPrimary, flex: 1 },
  content: { flex: 1 },
  centerLoading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flashListContent: { },
  card: { flex: 1, padding: 6 },
  thumbBox: { width: '100%', aspectRatio: 16/9, overflow: 'hidden', backgroundColor: '#222', borderWidth: 1, borderColor: colors.borderSoft },
  thumbImg: { width: '100%', height: '100%' },
  durationPill: { position: 'absolute', right: 6, bottom: 6, paddingHorizontal: 5, paddingVertical: 2, borderRadius: 4, backgroundColor: 'rgba(0,0,0,0.7)' },
  durationText: { fontSize: 10, color: '#fff' },
  cardInfo: { flexDirection: 'row' },
  upAvatar: { backgroundColor: colors.surfaceMuted },
  details: { flex: 1 },
  title: { color: colors.textPrimary, fontWeight: '500' },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  meta: { color: colors.textSecondary },
  footerLoading: { paddingVertical: 20, alignItems: 'center' },
});

export default FeedScreen;
