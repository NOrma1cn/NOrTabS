import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import Reanimated, { FadeInDown } from 'react-native-reanimated';
import {
  View,
  StyleSheet,
  ScrollView,
  Text,
  Pressable,
  ActivityIndicator,
  FlatList,
} from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { fetchPopularVideos } from '../api/bilibili';
import { VideoCard as VideoCardType } from '../types/video';
import { colors } from '../theme/colors';
import SmartImage from '@components/SmartImage';
import { useResponsive } from '../utils/responsive';
import { useGlobalPlayerActions } from '../context/GlobalPlayerContext';

const TAGS = ['全部', '动画', '科技', '游戏', '影视', '生活', 'Vlog', '鬼畜'];

export default function HomeScreen() {
  const { moderateScale, width } = useResponsive();
  const { openVideo } = useGlobalPlayerActions();
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTag, setActiveTag] = useState<string>('全部');

  const numColumns = useMemo(() => {
    // Small tablet optimization: allow more columns if cards are smaller
    const baseCardWidth = moderateScale(280, 0.3); 
    const cols = Math.floor(width / baseCardWidth);
    return Math.max(2, Math.min(6, cols));
  }, [width, moderateScale]);

  const load = useCallback(async (p = 1) => {
    if (p === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const list = await fetchPopularVideos(p);
      if (p === 1) setVideos(list);
      else setVideos(prev => [...prev, ...list]);
      setHasMore(list.length > 0);
      setPage(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    load(1);
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try { await load(1); } finally { setRefreshing(false); }
  }, [load]);

  const handleLoadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore && activeTag === '全部') {
      load(page + 1);
    }
  }, [loading, loadingMore, hasMore, page, load, activeTag]);

  const filteredVideos = useMemo(() => {
    if (activeTag === '全部') return videos;
    return videos.filter((v) => v.tag === activeTag);
  }, [activeTag, videos]);

  return (
    <FlatList
      key={`home-list-${numColumns}`} // Force re-render when columns change
      data={filteredVideos}
      numColumns={numColumns}
      renderItem={({ item, index }) => (
        <VideoCardItem
          item={item}
          index={index}
          numColumns={numColumns}
          onPress={openVideo}
        />
      )}
      keyExtractor={(item) => item.bvid}
      columnWrapperStyle={[styles.columnWrapper, { columnGap: moderateScale(18, 0.3) }]}
      refreshing={refreshing}
      onRefresh={onRefresh}
      onEndReached={handleLoadMore}
      onEndReachedThreshold={0.5}
      contentContainerStyle={[styles.scrollContent, { paddingHorizontal: moderateScale(16, 0.4) }]}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.tagsRow, { marginBottom: moderateScale(20, 0.3) }]}>
            {TAGS.map((tag) => (
              <Pressable
                key={tag}
                style={[styles.tag, { paddingHorizontal: moderateScale(20, 0.3), paddingVertical: moderateScale(8, 0.3), borderRadius: moderateScale(12, 0.3) }, activeTag === tag && styles.tagActive]}
                onPress={() => setActiveTag(tag)}
              >
                <Text style={[styles.tagText, { fontSize: moderateScale(14, 0.3) }, activeTag === tag && styles.tagTextActive]}>{tag}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      }
      ListFooterComponent={loadingMore ? <ActivityIndicator style={styles.loader} color={colors.accent} /> : null}
    />
  );
}

const VideoCardItem = React.memo(({ item, index, numColumns, onPress }: { 
  item: VideoCardType; 
  index: number; 
  numColumns: number;
  onPress: (v: VideoCardType) => void;
}) => {
  const { moderateScale } = useResponsive();
  
  const responsive = {
    titleSize: moderateScale(15, 0.2),
    metaSize: moderateScale(12, 0.2),
    avatarSize: moderateScale(36, 0.2),
    radius: moderateScale(16, 0.2),
    gap: moderateScale(12, 0.2),
  };

  return (
    <Reanimated.View
      entering={FadeInDown.delay(Math.min(index * 50, 600)).duration(400)}
      style={[styles.card, { maxWidth: `${100 / numColumns}%` }]}
    >
      <Pressable onPress={() => onPress(item)}>
        <View style={[styles.thumbnailBox, { borderRadius: responsive.radius }]}>
          <SmartImage uri={item.cover} variant="cover" style={styles.thumbnailImg} />
          <View style={styles.durationPill}>
            <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
          </View>
        </View>
        <View style={[styles.cardInfo, { columnGap: responsive.gap }]}>
          <View style={[styles.avatar, { width: responsive.avatarSize, height: responsive.avatarSize, borderRadius: responsive.avatarSize / 2 }]} />
          <View style={styles.details}>
            <Text style={[styles.title, { fontSize: responsive.titleSize, lineHeight: responsive.titleSize * 1.2 }]} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, { fontSize: responsive.metaSize }]} numberOfLines={1}>{item.upName}</Text>
              <View style={styles.metaDot} />
              <Text style={[styles.metaText, { fontSize: responsive.metaSize }]}>{formatCount(item.play)}播放</Text>
            </View>
          </View>
        </View>
      </Pressable>
    </Reanimated.View>
  );
});

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '00:00';
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return h > 0 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatCount(value: number): string {
  if (value >= 100000000) return (value / 100000000).toFixed(1) + '亿';
  if (value >= 10000) return (value / 10000).toFixed(1) + '万';
  return String(value ?? 0);
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 24 },
  listHeader: { paddingHorizontal: 4, paddingTop: 12 },
  tagsRow: { },
  tag: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderSoft, marginRight: 12 },
  tagActive: { backgroundColor: colors.textPrimary },
  tagText: { color: colors.textSecondary },
  tagTextActive: { color: colors.background, fontWeight: '600' },
  card: { flex: 1, marginBottom: 24, paddingHorizontal: 4 },
  columnWrapper: { paddingHorizontal: 4 },
  thumbnailBox: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#333', overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSoft },
  thumbnailImg: { width: '100%', height: '100%' },
  durationPill: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.7)' },
  durationText: { fontSize: 11, color: '#fff' },
  cardInfo: { flexDirection: 'row', marginTop: 10 },
  avatar: { backgroundColor: colors.surfaceMuted },
  details: { flex: 1 },
  title: { fontWeight: '500', color: colors.textPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  metaText: { color: colors.textSecondary },
  metaDot: { width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#555', marginHorizontal: 6 },
  loader: { paddingVertical: 20 },
});
