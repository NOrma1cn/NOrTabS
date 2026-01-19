import { FlashList } from '@shopify/flash-list';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, useWindowDimensions, ScrollView, Pressable, RefreshControl } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/RootNavigator';
import { colors } from '../../theme/colors';
import { checkLogin, fetchFollowings, fetchDynamicAll, fetchSpaceVideos, type FollowingItem } from '../../api/bilibili';
import type { VideoCard as VideoCardType } from '../../types/video';
import SmartImage from '@components/SmartImage';

const DEFAULT_FACE = 'https://i0.hdslb.com/bfs/face/member/noface.jpg';
const DEFAULT_COVER = 'https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg';

function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    const hh = String(hours).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

const FeedScreen = React.memo(function FeedScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { width } = useWindowDimensions();
  const [selfMid, setSelfMid] = useState<number | null>(null);
  const [followings, setFollowings] = useState<FollowingItem[]>([]);
  const [selectedMid, setSelectedMid] = useState<number | null>(null);
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isNarrow = width < 1100;
  const sidebarWidth = isNarrow ? 260 : 300;

  const loadProfile = useCallback(async () => {
    try {
      const nav = await checkLogin();
      if (nav?.isLogin && nav.mid) setSelfMid(nav.mid);
    } catch {}
  }, []);

  const loadFollowings = useCallback(async (mid: number) => {
    try {
      const list = await fetchFollowings(mid, 1, 50);
      setFollowings(list);
    } catch {}
  }, []);

  const followingMap = useMemo(() => {
    const map = new Map<number, FollowingItem>();
    followings.forEach((f) => {
      if (f?.mid) map.set(f.mid, f);
    });
    return map;
  }, [followings]);

  const applyVideoFallbacks = useCallback(
    (list: VideoCardType[], ownerMid?: number) => {
      const owner = ownerMid ? followingMap.get(ownerMid) : undefined;
      return list.map((v) => {
        const fromFollow = v.upMid ? followingMap.get(v.upMid) : undefined;
        const face = v.upFace || fromFollow?.face || owner?.face || DEFAULT_FACE;
        const name = v.upName || fromFollow?.uname || owner?.uname || '';
        const cover = v.cover || DEFAULT_COVER;
        return {
          ...v,
          cover,
          upFace: face,
          upName: name,
          upMid: v.upMid ?? fromFollow?.mid ?? owner?.mid,
        };
      });
    },
    [followingMap]
  );

  const loadFeedAll = useCallback(async () => {
    setLoading(true);
    try {
      try { console.log('[FeedScreen] loadFeedAll'); } catch {}
      const { items } = await fetchDynamicAll();
      try { console.log('[FeedScreen] loadFeedAll result count', items?.length); } catch {}
      setVideos(applyVideoFallbacks(items));
    } catch {
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [applyVideoFallbacks]);

  const loadFeedOf = useCallback(async (mid: number) => {
    setLoading(true);
    try {
      try { console.log('[FeedScreen] loadFeedOf mid', mid); } catch {}
      const items = await fetchSpaceVideos(mid, 1, 30);
      try { console.log('[FeedScreen] loadFeedOf result count', items?.length); } catch {}
      setVideos(applyVideoFallbacks(items, mid));
    } catch {
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [applyVideoFallbacks]);

  const onSelectAll = useCallback(() => {
    try { console.log('[FeedScreen] select ALL'); } catch {}
    setSelectedMid(null);
  }, []);

  const onSelectUser = useCallback((mid: number) => {
    try { console.log('[FeedScreen] select user mid', mid); } catch {}
    setSelectedMid(mid);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (selectedMid) await loadFeedOf(selectedMid);
      else await loadFeedAll();
    } finally {
      setRefreshing(false);
    }
  }, [selectedMid, loadFeedAll, loadFeedOf]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (selfMid) {
      try { console.log('[FeedScreen] selfMid', selfMid); } catch {}
      loadFollowings(selfMid);
    }
  }, [selfMid, loadFollowings]);

  useEffect(() => {
    try { console.log('[FeedScreen] effect selectedMid', selectedMid); } catch {}
    if (selectedMid) loadFeedOf(selectedMid);
    else loadFeedAll();
  }, [selectedMid, loadFeedAll, loadFeedOf]);

  const handlePressVideo = useCallback((video: VideoCardType) => {
    navigation.navigate('VideoDetail', { video });
  }, [navigation]);

  const sidebarItems = useMemo(() => {
    try { console.log('[FeedScreen] followings length', followings?.length); } catch {}
    return [{ mid: 0, uname: '全部', face: DEFAULT_FACE } as FollowingItem, ...followings];
  }, [followings]);

  return (
    <View style={styles.root}>
      <View style={[styles.sidebar, { width: sidebarWidth }]}>        
        <ScrollView style={styles.sidebarScroll} contentContainerStyle={styles.sidebarContent}>
          {sidebarItems.map((u, idx) => {
            const isAll = idx === 0;
            const active = isAll ? selectedMid === null : selectedMid === u.mid;
            return (
              <Pressable
                key={isAll ? 'all' : String(u.mid)}
                style={[styles.item, active && styles.itemActive, isAll && styles.itemAll]}
                onPress={() => (isAll ? onSelectAll() : onSelectUser(u.mid))}
              >
                <View style={[styles.avatarBox, isAll && styles.iconBox]}>
                  {isAll ? (
                    <Text style={styles.iconText}>全</Text>
                  ) : (
                    <Pressable
                      onPress={(e) => {
                        try { (e as any)?.stopPropagation?.(); } catch {}
                        const m = Number(u.mid);
                        if (Number.isFinite(m) && m > 0) {
                          try {
                            navigation.push('UserSpace', { mid: m });
                          } catch {}
                        }
                      }}
                    >
                      <SmartImage
                        uri={u.face || DEFAULT_FACE}
                        fallbackUri={DEFAULT_FACE}
                        variant="avatar"
                        style={styles.avatar}
                      />
                    </Pressable>
                  )}
                </View>
                <Text style={styles.itemText} numberOfLines={1}>{u.uname}</Text>
                <View style={styles.trailing} />
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.content}>
        <FlashList
          data={videos}
          keyExtractor={(item) => item.bvid}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => handlePressVideo(item)}>
              <View style={styles.thumbBox}>
                <SmartImage uri={item.cover} fallbackUri="https://i0.hdslb.com/bfs/archive/121008544c092661c94411135293d052d96c1410.jpg" variant="cover" style={styles.thumbImg} />
                <View style={styles.durationPill}><Text style={styles.durationText}>{formatDuration(item.duration)}</Text></View>
              </View>
              <View style={styles.cardInfo}>
                <SmartImage
                  uri={item.upFace}
                  fallbackUri="https://i0.hdslb.com/bfs/face/member/noface.jpg"
                  variant="avatar"
                  style={styles.upAvatar}
                />
                <View style={styles.details}>
                  <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.meta} numberOfLines={1}>{item.upName}</Text>
                  </View>
                </View>
              </View>
            </Pressable>
          )}
          numColumns={3}
          contentContainerStyle={styles.flashListContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing || loading}
              onRefresh={onRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  sidebar: { height: '90%', alignSelf: 'center', borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSoft, backgroundColor: colors.surface },
  sidebarScroll: { flex: 1 },
  sidebarContent: { paddingVertical: 12 },
  item: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 56, marginBottom: 6, borderRadius: 12 },
  itemActive: { backgroundColor: colors.surfaceMuted },
  itemAll: { marginBottom: 10 },
  avatarBox: { width: 40, height: 40, marginRight: 12, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  iconBox: { backgroundColor: '#FF6C9F' },
  iconText: { color: '#fff', fontWeight: '700' },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceMuted },
  itemText: { color: colors.textPrimary, fontSize: 14, flex: 1 },
  trailing: { width: 16 },
  content: { flex: 1 },
  flashListContent: { padding: 8 },
  card: { padding: 8 },
  thumbBox: { width: '100%', aspectRatio: 16/9, borderRadius: 14, overflow: 'hidden', backgroundColor: '#222', borderWidth: 1, borderColor: colors.borderSoft },
  thumbImg: { width: '100%', height: '100%' },
  durationPill: { position: 'absolute', right: 8, bottom: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.7)' },
  durationText: { fontSize: 11, color: '#fff' },
  cardInfo: { flexDirection: 'row', marginTop: 8, columnGap: 10 },
  upAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surfaceMuted },
  details: { flex: 1 },
  title: { color: colors.textPrimary, fontSize: 15, lineHeight: 18, fontWeight: '500' },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  meta: { color: colors.textSecondary, fontSize: 12 },
});

export default FeedScreen;
