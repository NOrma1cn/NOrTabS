import { FlashList } from '@shopify/flash-list';
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useGlobalPlayerActions } from '../context/GlobalPlayerContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { checkLogin, fetchFavFolders, fetchFavResources, fetchFavResourcesPage, fetchToViewList, type FavFolderItem } from '../api/bilibili';
import SmartImage from '@components/SmartImage';
import { useResponsive } from '../utils/responsive';

type Privacy = 'public' | 'private' | undefined;
interface PlaylistItem {
  id: string;
  title: string;
  count?: number;
  privacy?: Privacy;
  cover?: string;
  icon?: string;
}

interface VideoItem {
  id: string;
  title: string;
  author: string;
  views: number;
  cover: string;
  durationSec: number;
}

const FALLBACK_COVER = 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg';

export default function FavoritesScreen() {
  const { moderateScale, width: screenWidth } = useResponsive();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { openVideo } = useGlobalPlayerActions();
  
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [activeId, setActiveId] = useState<string>('toview');
  const [username, setUsername] = useState<string>('');
  const [headerCover, setHeaderCover] = useState<string | undefined>(undefined);
  const [page, setPage] = useState<number>(1);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [expectedTotal, setExpectedTotal] = useState<number | undefined>(undefined);

  const isNarrow = screenWidth < 1100;
  const active = useMemo(() => playlists.find((p) => p.id === activeId) || playlists[0], [activeId, playlists]);

  // NEW COMPACT BASELINES for Small Tablets
  const sidebarWidth = moderateScale(isNarrow ? 220 : 260, 0.3);
  const coverSize = moderateScale(200, 0.3); // Reduced from 280
  const rowThumbWidth = moderateScale(140, 0.3); // Reduced from 160
  const rowThumbHeight = (rowThumbWidth * 9) / 16;

  const formatCount = useCallback((v: number) => {
    if (!v) return '0';
    if (v >= 100000000) return (v / 100000000).toFixed(1) + '亿';
    if (v >= 10000) return (v / 10000).toFixed(1) + '万';
    return String(v);
  }, []);

  const formatDuration = useCallback((totalSeconds: number) => {
    if (!totalSeconds || totalSeconds <= 0) return '00:00';
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return h > 0 ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }, []);

  const loadToView = useCallback(async () => {
    const list = await fetchToViewList();
    const mapped: VideoItem[] = list.map((v) => ({
      id: v.bvid || String(v.aid),
      title: v.title,
      author: v.upName || '',
      views: v.play || 0,
      cover: v.cover,
      durationSec: v.duration || 0,
    }));
    setVideos(mapped);
    setHeaderCover(mapped[0]?.cover);
    setPage(1);
    setHasMore(false);
    setExpectedTotal(mapped.length);
    setPlaylists((prev) => {
      const others = prev.filter((p) => p.id !== 'toview');
      return [{ id: 'toview', title: '稍后观看', count: mapped.length, privacy: 'private', cover: mapped[0]?.cover }, ...others];
    });
  }, []);

  const loadFolders = useCallback(async (mid: number) => {
    const folders = await fetchFavFolders(mid);
    const mapped: PlaylistItem[] = folders.map((f: FavFolderItem) => ({
      id: String(f.id || f.fid || ''),
      title: f.title,
      count: f.media_count,
      cover: f.cover,
      privacy: undefined,
    }));
    setPlaylists((prev) => {
      const hasToView = prev.find((p) => p.id === 'toview');
      return hasToView ? [hasToView, ...mapped] : mapped;
    });
  }, []);

  const loadFolderVideos = useCallback(async (mediaId: number) => {
    const pageResp = await fetchFavResourcesPage(mediaId, 1, 30);
    const mapped: VideoItem[] = pageResp.list.map((v) => ({
      id: v.bvid || String(v.aid),
      title: v.title,
      author: v.upName || '',
      views: v.play || 0,
      cover: v.cover,
      durationSec: v.duration || 0,
    }));
    setVideos(mapped);
    setHeaderCover(mapped[0]?.cover);
    setPage(1);
    const total = playlists.find((p) => p.id === String(mediaId))?.count;
    setExpectedTotal(total);
    setHasMore(mapped.length < (total || 0) || pageResp.hasMore);
  }, [playlists]);

  const loadMoreFolder = useCallback(async () => {
    if (activeId === 'toview' || loadingMore || !hasMore) return;
    const mediaId = Number(activeId);
    if (!mediaId) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const pageResp = await fetchFavResourcesPage(mediaId, next, 30);
      if (pageResp.list.length > 0) {
        const mapped: VideoItem[] = pageResp.list.map((v) => ({
          id: v.bvid || String(v.aid),
          title: v.title,
          author: v.upName || '',
          views: v.play || 0,
          cover: v.cover,
          durationSec: v.duration || 0,
        }));
        setVideos(prev => [...prev, ...mapped]);
        setPage(next);
        setHasMore(videos.length + mapped.length < (expectedTotal || 0) || pageResp.hasMore);
      } else {
        setHasMore(false);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [activeId, page, loadingMore, hasMore, expectedTotal, videos.length]);

  useEffect(() => {
    (async () => {
      try {
        const nav = await checkLogin();
        if (nav?.uname) setUsername(nav.uname);
        await loadToView();
        if (nav?.mid) await loadFolders(nav.mid);
      } catch {}
    })();
  }, []);

  const onSelectPlaylist = useCallback(async (id: string) => {
    setActiveId(id);
    try {
      if (id === 'toview') await loadToView();
      else {
        const mediaId = Number(id);
        if (mediaId) await loadFolderVideos(mediaId);
      }
    } catch {}
  }, [loadFolderVideos, loadToView]);

  return (
    <View style={styles.root}>
      <View style={[styles.sidebar, { width: sidebarWidth }]}>
        <Text style={[styles.sidebarHeader, { fontSize: moderateScale(16, 0.2) }]}>媒体库</Text>
        <ScrollView>
          {playlists.map((pl) => (
            <Pressable key={pl.id} style={[styles.plItem, pl.id === activeId && styles.plItemActive]} onPress={() => onSelectPlaylist(pl.id)}>
              {pl.cover ? (
                <SmartImage uri={pl.cover} variant="cover" style={[styles.plThumb, { width: moderateScale(36, 0.2), height: moderateScale(36, 0.2) }]} />
              ) : (
                <View style={[styles.plIconBox, { width: moderateScale(36, 0.2), height: moderateScale(36, 0.2) }]}>
                  <MaterialCommunityIcons name={(pl.icon || 'folder-music') as any} size={moderateScale(18, 0.2)} color={colors.textSecondary} />
                </View>
              )}
              <View style={styles.plInfo}>
                <Text style={[styles.plTitle, { fontSize: moderateScale(13, 0.2) }]} numberOfLines={1}>{pl.title}</Text>
                <View style={styles.plMetaRow}>
                  {typeof pl.count === 'number' && <Text style={[styles.plMetaText, { fontSize: moderateScale(11, 0.2) }]}>{pl.count} 视频</Text>}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.main}>
        <View style={[styles.headerRow, { paddingHorizontal: moderateScale(24, 0.2), paddingVertical: moderateScale(20, 0.2), gap: moderateScale(24, 0.2) }]}>
          <SmartImage uri={headerCover || active?.cover || FALLBACK_COVER} variant="cover" style={[styles.coverLarge, { width: coverSize }]} />
          <View style={styles.headerInfo}>
            <Text style={[styles.headerTitle, { fontSize: moderateScale(24, 0.2) }]}>{active?.title || '收藏夹'}</Text>
            <View style={[styles.statsRow, { gap: moderateScale(8, 0.2), marginBottom: moderateScale(12, 0.2) }]}>
              {typeof active?.count === 'number' && <Text style={[styles.statsText, { fontSize: moderateScale(12, 0.2) }]}>{active?.count} 个视频</Text>}
              {active?.privacy && <Text style={styles.statsDot}>•</Text>}
              <Text style={[styles.statsText, { fontSize: moderateScale(12, 0.2) }]}>{active?.privacy === 'private' ? '私享' : '公开'}</Text>
            </View>
            <View style={[styles.actions, { gap: moderateScale(10, 0.2) }]}>
              <Pressable style={[styles.btn, styles.btnPlay, { height: moderateScale(36, 0.2), paddingHorizontal: moderateScale(16, 0.2) }]}>
                <MaterialCommunityIcons name="play" size={moderateScale(16, 0.2)} color="#000" />
                <Text style={[styles.btnPlayText, { fontSize: moderateScale(13, 0.2) }]}>全部播放</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnGlass, { height: moderateScale(36, 0.2), paddingHorizontal: moderateScale(16, 0.2) }]}>
                <MaterialCommunityIcons name="shuffle-variant" size={moderateScale(16, 0.2)} color={colors.textPrimary} />
                <Text style={[styles.btnText, { fontSize: moderateScale(13, 0.2) }]}>随机</Text>
              </Pressable>
            </View>
          </View>
        </View>
        <FlashList
          style={styles.list}
          data={videos}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Pressable style={styles.videoRow} onPress={() => {
              openVideo({ aid: 0, bvid: item.id, title: item.title, cover: item.cover, upName: item.author, play: item.views, danmaku: 0, duration: item.durationSec, tag: '' });
            }}>
              <View style={[styles.colIndex, { width: moderateScale(30, 0.2) }]}>
                <Text style={[styles.indexNum, { fontSize: moderateScale(12, 0.2) }]}>{index + 1}</Text>
              </View>
              <View style={[styles.colThumb, { width: rowThumbWidth, height: rowThumbHeight, marginHorizontal: moderateScale(12, 0.2) }]}>
                <SmartImage uri={item.cover} variant="cover" style={styles.videoThumb} />
                <View style={styles.timeBadge}><Text style={[styles.timeText, { fontSize: moderateScale(10, 0.2) }]}>{formatDuration(item.durationSec)}</Text></View>
              </View>
              <View style={styles.colInfo}>
                <Text style={[styles.videoTitle, { fontSize: moderateScale(14, 0.2) }]} numberOfLines={2}>{item.title}</Text>
                <View style={styles.videoMetaRow}>
                  <Text style={[styles.videoMetaText, { fontSize: moderateScale(11, 0.2) }]}>{item.author}</Text>
                  <Text style={styles.videoMetaDot}>•</Text>
                  <Text style={[styles.videoMetaText, { fontSize: moderateScale(11, 0.2) }]}>{formatCount(item.views)}次</Text>
                </View>
              </View>
            </Pressable>
          )}
          onEndReachedThreshold={0.3}
          onEndReached={loadMoreFolder}
          ListFooterComponent={loadingMore ? <ActivityIndicator style={{ padding: 20 }} color={colors.accent} /> : null}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  sidebar: { backgroundColor: colors.background, borderRightWidth: 1, borderRightColor: colors.borderSoft, paddingHorizontal: 10, paddingTop: 12 },
  sidebarHeader: { fontWeight: '700', color: colors.textPrimary, paddingHorizontal: 8, marginBottom: 10 },
  plItem: { flexDirection: 'row', alignItems: 'center', padding: 8, borderRadius: 8, marginBottom: 4 },
  plItemActive: { backgroundColor: '#3f3f3f' },
  plThumb: { borderRadius: 6, marginRight: 12 },
  plIconBox: { borderRadius: 6, marginRight: 12, backgroundColor: '#333', alignItems: 'center', justifyContent: 'center' },
  plInfo: { flex: 1 },
  plTitle: { color: colors.textPrimary },
  plMetaRow: { flexDirection: 'row', alignItems: 'center' },
  plMetaText: { color: colors.textSecondary },
  main: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start' },
  coverLarge: { aspectRatio: 16 / 9, borderRadius: 12 },
  headerInfo: { flex: 1 },
  headerTitle: { fontWeight: '800', color: colors.textPrimary, marginBottom: 8 },
  statsRow: { flexDirection: 'row', alignItems: 'center' },
  statsText: { color: '#ffffff', opacity: 0.7 },
  statsDot: { marginHorizontal: 6, color: '#ffffff', opacity: 0.7 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  btn: { borderRadius: 18, flexDirection: 'row', alignItems: 'center' },
  btnPlay: { backgroundColor: colors.textPrimary },
  btnPlayText: { color: '#000', fontWeight: '600' },
  btnGlass: { backgroundColor: 'rgba(255,255,255,0.1)' },
  btnText: { color: colors.textPrimary, fontWeight: '600' },
  videoRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6 },
  colIndex: { alignItems: 'center' },
  indexNum: { color: colors.textSecondary },
  colThumb: { position: 'relative' },
  videoThumb: { width: '100%', height: '100%', borderRadius: 6 },
  timeBadge: { position: 'absolute', right: 4, bottom: 4, backgroundColor: 'rgba(0,0,0,0.8)', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3 },
  timeText: { color: '#fff', fontWeight: '500' },
  colInfo: { flex: 1 },
  videoTitle: { color: colors.textPrimary, fontWeight: '500' },
  videoMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  videoMetaText: { color: colors.textSecondary },
  videoMetaDot: { marginHorizontal: 4, color: colors.textSecondary },
});
