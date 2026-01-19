import { FlashList } from '@shopify/flash-list';
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, StyleSheet, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { checkLogin, fetchFavFolders, fetchFavResources, fetchFavResourcesPage, fetchToViewList, type FavFolderItem } from '../api/bilibili';
import SmartImage from '@components/SmartImage';

type Privacy = 'public' | 'private' | undefined;
interface PlaylistItem {
  id: string; // 'toview' 或 收藏夹 media_id 的字符串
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [activeId, setActiveId] = useState<string>('toview');
  const [username, setUsername] = useState<string>('');
  const [headerCover, setHeaderCover] = useState<string | undefined>(undefined);
  const [page, setPage] = useState<number>(1);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [expectedTotal, setExpectedTotal] = useState<number | undefined>(undefined);
  const { width } = useWindowDimensions();
  const isNarrow = width < 1100;

  const active = useMemo(() => playlists.find((p) => p.id === activeId) || playlists[0], [activeId, playlists]);

  const formatCount = useCallback((v: number) => {
    if (!v) return '0';
    if (v >= 100000000) return (v / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    if (v >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(v);
  }, []);

  const formatDuration = useCallback((totalSeconds: number) => {
    if (!totalSeconds || totalSeconds <= 0) return '00:00';
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${String(h).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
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
    // 懒加载无封面的收藏夹封面（取首个视频封面），多取一些避免列表空白
    try {
      const targets = mapped.filter((p) => !p.cover && p.id !== 'toview').slice(0, 20);
      for (const p of targets) {
        const mediaId = Number(p.id);
        if (!mediaId) continue;
        const one = await fetchFavResources(mediaId, 1, 1);
        const cover = one?.[0]?.cover;
        if (cover) {
          setPlaylists((prev) => prev.map((x) => (x.id === p.id && !x.cover ? { ...x, cover } : x)));
        }
      }
    } catch {}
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
    const seen = new Set<string>();
    const deduped = mapped.filter((it) => {
      if (seen.has(it.id)) return false;
      seen.add(it.id);
      return true;
    });
    setVideos(deduped);
    setHeaderCover(mapped[0]?.cover);
    setPage(1);
    const total = playlists.find((p) => p.id === String(mediaId))?.count;
    setExpectedTotal(total);
    const wantMore = typeof total === 'number' ? (deduped.length < total) : pageResp.hasMore;
    setHasMore(!!wantMore);
    if (mapped[0]?.cover) {
      setPlaylists((prev) => prev.map((p) => (p.id === String(mediaId) && !p.cover ? { ...p, cover: mapped[0]!.cover } : p)));
    }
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
        let nextLen = 0;
        setVideos((prev) => {
          const existing = new Set<string>(prev.map((x) => x.id));
          const uniqueMapped = mapped.filter((it) => !existing.has(it.id));
          nextLen = prev.length + uniqueMapped.length;
          return [...prev, ...uniqueMapped];
        });
        setPage(next);
        const wantMore = typeof expectedTotal === 'number' ? (nextLen < expectedTotal) : pageResp.hasMore;
        setHasMore(!!wantMore);
      } else {
        setHasMore(false);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [activeId, page, loadingMore, hasMore, expectedTotal]);

  useEffect(() => {
    (async () => {
      try {
        const nav = await checkLogin();
        if (nav?.uname) setUsername(nav.uname);
        // 先加载“稍后观看”，避免列表初次渲染后再将其插入到顶部导致突变
        await loadToView();
        if (nav?.mid) await loadFolders(nav.mid);
      } catch {}
    })();
  }, [loadFolders, loadToView]);

  const onSelectPlaylist = useCallback(async (id: string) => {
    setActiveId(id);
    try {
      if (id === 'toview') {
        await loadToView();
      } else {
        const mediaId = Number(id);
        if (mediaId) await loadFolderVideos(mediaId);
      }
    } catch {}
  }, [loadFolderVideos, loadToView]);

  const onPressVideo = useCallback((v: VideoItem) => {
    const video = {
      aid: 0,
      bvid: v.id,
      title: v.title,
      cover: v.cover,
      upName: v.author,
      play: v.views,
      danmaku: 0,
      duration: v.durationSec,
      tag: '',
    };
    navigation.navigate('VideoDetail', { video });
  }, [navigation]);

  return (
    <View style={styles.root}>
      <View style={[styles.sidebar, isNarrow && styles.sidebarNarrow]}>
        <Text style={styles.sidebarHeader}>媒体库</Text>
        <ScrollView>
          {playlists.map((pl) => (
            <Pressable key={pl.id} style={[styles.plItem, pl.id === activeId && styles.plItemActive]} onPress={() => onSelectPlaylist(pl.id)}>
              {pl.cover ? (
                <SmartImage uri={pl.cover} variant="cover" style={styles.plThumb} />
              ) : (
                <View style={styles.plIconBox}>
                  <MaterialCommunityIcons name={(pl.icon || 'folder-music') as any} size={22} color={colors.textSecondary} />
                </View>
              )}
              <View style={styles.plInfo}>
                <Text style={styles.plTitle} numberOfLines={1}>{pl.title}</Text>
                <View style={styles.plMetaRow}>
                  {!!pl.privacy && (<Text style={styles.plMetaText}>{pl.privacy === 'private' ? '私享' : '公开'}</Text>)}
                  {typeof pl.count === 'number' && <Text style={styles.plMetaText}>{pl.count} 个视频</Text>}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={styles.main}>
        <View style={styles.headerRow}>
          <SmartImage uri={headerCover || active?.cover || FALLBACK_COVER} variant="cover" style={styles.coverLarge} />
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle}>{active?.title || '收藏夹'}</Text>
            <View style={styles.userRow}>
              <SmartImage uri="https://i0.hdslb.com/bfs/face/member/noface.jpg" variant="avatar" style={styles.userAvatar} />
              <Text style={styles.userName}>{username || '—'}</Text>
            </View>
            <View style={styles.statsRow}>
              {typeof active?.count === 'number' && <Text style={styles.statsText}>{active?.count} 个视频</Text>}
              {active?.privacy && <Text style={styles.statsDot}>•</Text>}
              {active?.privacy && <MaterialCommunityIcons name={(active.privacy === 'private' ? 'lock' : 'earth') as any} size={14} color="#ffffff" />}
              {active?.privacy && <Text style={styles.statsText}>{active.privacy === 'private' ? '私享' : '公开'}</Text>}
            </View>
            <View style={styles.actions}>
              <Pressable style={[styles.btn, styles.btnPlay]}>
                <MaterialCommunityIcons name="play" size={18} color="#000" />
                <Text style={styles.btnPlayText}>全部播放</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnGlass]}>
                <MaterialCommunityIcons name="shuffle-variant" size={18} color={colors.textPrimary} />
                <Text style={styles.btnText}>随机播放</Text>
              </Pressable>
              <Pressable style={[styles.btn, styles.btnRound, styles.btnGlass]}>
                <MaterialCommunityIcons name="dots-horizontal" size={18} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>
        </View>
        <FlashList
          style={styles.list}
          data={videos}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={(
            <View style={styles.toolbar}>
              <MaterialCommunityIcons name="sort-variant" size={18} color={colors.textPrimary} />
              <Text style={styles.toolbarText}>排序</Text>
            </View>
          )}
          renderItem={({ item, index }) => (
            <Pressable style={styles.videoRow} onPress={() => onPressVideo(item)}>
              <View style={styles.colIndex}>
                <Text style={styles.indexNum}>{index + 1}</Text>
                <MaterialCommunityIcons name="play" size={16} color={colors.textPrimary} style={styles.playIcon} />
              </View>
              <View style={styles.colThumb}>
                <SmartImage uri={item.cover || active?.cover || headerCover || FALLBACK_COVER} variant="cover" style={styles.videoThumb} />
                <View style={styles.timeBadge}><Text style={styles.timeText}>{formatDuration(item.durationSec)}</Text></View>
              </View>
              <View style={styles.colInfo}>
                <Text style={styles.videoTitle} numberOfLines={2}>{item.title}</Text>
                <View style={styles.videoMetaRow}>
                  <Text style={styles.videoMetaText}>{item.author || '—'}</Text>
                  <Text style={styles.videoMetaDot}>•</Text>
                  <Text style={styles.videoMetaText}>{formatCount(item.views)}次观看</Text>
                </View>
              </View>
              <View style={styles.colMenu}>
                <MaterialCommunityIcons name="dots-vertical" size={18} color={colors.textPrimary} />
              </View>
            </Pressable>
          )}
          onEndReachedThreshold={0.3}
          onEndReached={loadMoreFolder}
          ListFooterComponent={loadingMore ? (
            <View style={styles.footerLoading}><Text style={styles.footerText}>加载中…</Text></View>
          ) : !hasMore ? (
            <View style={styles.footerDone}><Text style={styles.footerText}>没有更多了</Text></View>
          ) : null}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  sidebar: {
    width: 360,
    backgroundColor: colors.background,
    borderRightWidth: 1,
    borderRightColor: colors.borderSoft,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  sidebarNarrow: {
    width: 320,
  },
  sidebarHeader: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  plItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    marginBottom: 6,
  },
  plItemActive: {
    backgroundColor: '#3f3f3f',
  },
  plThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 16,
  },
  plIconBox: {
    width: 48,
    height: 48,
    borderRadius: 8,
    marginRight: 16,
    backgroundColor: '#333',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plInfo: {
    flex: 1,
  },
  plTitle: {
    fontSize: 15,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  plMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  } as any,
  plMetaText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginRight: 8,
  },
  main: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingBottom: 60,
  },
  list: {
    flex: 1,
  },
  mainContent: {
    paddingBottom: 60,
  },
  headerRow: {
    flexDirection: 'row',
    paddingHorizontal: 40,
    paddingTop: 30,
    paddingBottom: 20,
    gap: 32,
    alignItems: 'flex-start',
  } as any,
  coverLarge: {
    width: 280,
    aspectRatio: 16 / 9,
    borderRadius: 16,
  },
  headerInfo: {
    flex: 1,
    paddingTop: 10,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  } as any,
  userAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  userName: {
    fontSize: 14,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  } as any,
  statsText: {
    fontSize: 12,
    color: '#ffffff',
    opacity: 0.7,
  },
  statsDot: {
    marginHorizontal: 6,
    color: '#ffffff',
    opacity: 0.7,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  } as any,
  btn: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  } as any,
  btnPlay: {
    backgroundColor: colors.textPrimary,
  },
  btnPlayText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
  btnGlass: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  btnText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  btnRound: {
    width: 40,
    paddingHorizontal: 0,
    justifyContent: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
  } as any,
  toolbarText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  videoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  colIndex: {
    width: 40,
    alignItems: 'center',
  },
  indexNum: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  playIcon: {
    position: 'absolute',
    opacity: 0,
  },
  colThumb: {
    width: 160,
    height: 90,
    marginHorizontal: 16,
  },
  videoThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  timeBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  timeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  colInfo: {
    flex: 1,
  },
  videoTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  videoMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  videoMetaText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  videoMetaDot: {
    marginHorizontal: 6,
    color: colors.textSecondary,
  },
  colMenu: {
    width: 40,
    alignItems: 'center',
  },
  footerLoading: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  footerDone: {
    paddingVertical: 12,
    alignItems: 'center',
    opacity: 0.6,
  },
  footerText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
});
