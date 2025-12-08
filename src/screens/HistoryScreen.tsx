import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, SectionList, Image, Pressable, ActivityIndicator } from 'react-native';
import { colors } from '../theme/colors';
import { fetchHistory } from '../api/bilibili';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';

interface RawHistoryItem {
  [key: string]: any;
}

interface HistoryItemVM {
  id: string;
  bvid?: string;
  title: string;
  upName: string;
  cover: string;
  viewAt: number; // seconds
  progress: number; // seconds
  duration: number; // seconds
  device?: string;
}

interface HistorySection {
  title: string; // 今天 / 昨天 / yyyy-MM-dd
  data: HistoryItemVM[];
}

function toHttps(u?: string): string {
  if (!u) return '';
  if (u.startsWith('//')) return 'https:' + u;
  if (u.startsWith('http://')) return u.replace('http://', 'https://');
  if (!u.startsWith('http')) return 'https://' + u;
  return u;
}

function formatDateLabel(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  const isSame = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (isSame(d, today)) return '今天';
  if (isSame(d, yest)) return '昨天';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function formatTimeHM(tsSec: number): string {
  const d = new Date(tsSec * 1000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function mapRaw(it: RawHistoryItem): HistoryItemVM | null {
  const bvid = it?.bvid || it?.history?.bvid || '';
  const id = bvid || String(it?.aid || it?.id || it?.history?.oid || Math.random());
  const title = String(it?.title || it?.title_name || it?.history?.title || '');
  const coverRaw = String(it?.pic || it?.cover || it?.cover_url || it?.cover_url_web || '');
  const cover = coverRaw ? toHttps(coverRaw) : 'https://i0.hdslb.com/bfs/face/member/noface.jpg';
  const upName = String(it?.author_name || it?.owner?.name || it?.upper?.name || it?.uname || '');
  const viewAt = Number(it?.view_at || it?.history?.view_at || 0);
  const progress = Number(it?.progress || it?.history?.progress || 0);
  const duration = Number(it?.duration || it?.history?.duration || 0);
  const device = String(it?.device || '');
  if (!title || !viewAt) return null;
  return { id, bvid, title, upName, cover, viewAt, progress, duration, device };
}

export default function HistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [items, setItems] = useState<HistoryItemVM[]>([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const sections = useMemo<HistorySection[]>(() => {
    const map: Record<string, HistoryItemVM[]> = {};
    for (const it of items) {
      const key = formatDateLabel(it.viewAt);
      if (!map[key]) map[key] = [];
      map[key].push(it);
    }
    const keys = Object.keys(map);
    // Sort by date desc: 今天, 昨天, then others by date value desc
    const order = (k: string): number => {
      if (k === '今天') return 0;
      if (k === '昨天') return 1;
      return 2;
    };
    const rest = keys.filter(k => k !== '今天' && k !== '昨天').sort((a, b) => (a > b ? -1 : 1));
    const ordered = ['今天', '昨天', ...rest.filter(k => k !== '今天' && k !== '昨天' && k)].filter(k => map[k]);
    return ordered.map(k => ({ title: k, data: map[k] }));
  }, [items]);

  const loadPage = useCallback(async (pn: number) => {
    try {
      if (pn === 1) {
        setLoading(true);
        setError(null);
      }
      const list: any[] = await fetchHistory(pn, 30, true);
      const mapped = list.map(mapRaw).filter(Boolean) as HistoryItemVM[];
      try {
        console.log('[HistoryScreen] fetch pn', pn, 'rawCount', list?.length, 'mappedCount', mapped?.length, 'sample', mapped?.[0]);
      } catch {}
      if (pn === 1) setItems(mapped);
      else setItems(prev => [...prev, ...mapped]);
      setHasMore(mapped.length >= 30);
      setPage(pn);
    } catch (e: any) {
      setError(e?.message || '加载失败');
      if (pn === 1) {
        setItems([]);
        setHasMore(false);
      }
    } finally {
      if (pn === 1) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPage(1);
  }, [loadPage]);

  const onEndReached = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    loadPage(page + 1).finally(() => setLoadingMore(false));
  }, [loadingMore, hasMore, page, loadPage]);

  const onPressItem = useCallback((it: HistoryItemVM) => {
    const video = {
      aid: 0,
      bvid: it.bvid || '',
      title: it.title,
      cover: it.cover,
      upName: it.upName,
      play: 0,
      danmaku: 0,
      duration: it.duration || 0,
      tag: '',
    };
    navigation.navigate('VideoDetail', { video });
  }, [navigation]);

  const renderSectionHeader = useCallback(({ section }: { section: HistorySection }) => (
    <View style={styles.sectionHeaderWrap}>
      <View style={styles.sectionHeaderPill}>
        <Text style={styles.sectionHeaderText}>{section.title}</Text>
      </View>
    </View>
  ), []);

  const renderItem = useCallback(({ item }: { item: HistoryItemVM }) => {
    const percent = item.duration > 0 ? Math.max(0, Math.min(100, Math.round((item.progress / item.duration) * 100))) : 0;
    return (
      <View style={styles.itemRow}>
        <Pressable style={styles.cardBody} onPress={() => onPressItem(item)}>
          <View style={styles.thumbBox}>
            <Image source={{ uri: item.cover }} style={styles.thumbImg} />
            <View style={styles.progressBg}>
              <View style={[styles.progressFill, { width: `${percent}%` }]} />
            </View>
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
            <View style={styles.upRow}>
              <Image source={{ uri: 'https://i0.hdslb.com/bfs/face/member/noface.jpg' }} style={styles.upAvatar} />
              <Text style={styles.upName}>{item.upName || '—'}</Text>
            </View>
            <Text style={styles.deviceInfo}>{item.device ? item.device : (percent >= 100 ? '已看完' : (percent > 0 ? `观看至 ${percent}%` : '刚开始看'))}</Text>
            <Text style={styles.timeInfo}>{formatTimeHM(item.viewAt)}</Text>
          </View>
        </Pressable>
      </View>
    );
  }, [onPressItem]);

  return (
    <View style={styles.root}>
      {loading ? (
        <View style={styles.centerBox}><ActivityIndicator color={colors.textSecondary} /></View>
      ) : items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{error ? `加载失败：${error}` : '暂无历史记录'}</Text>
          {!error && <Text style={styles.emptySub}>观看视频后会出现在这里</Text>}
        </View>
      ) : (
        <SectionList
          style={styles.list}
          sections={sections}
          keyExtractor={(item) => item.id}
          renderSectionHeader={renderSectionHeader}
          stickySectionHeadersEnabled
          renderItem={renderItem}
          onEndReachedThreshold={0.2}
          onEndReached={onEndReached}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20, paddingTop: 16 },
  list: { flex: 1 },
  sectionHeaderWrap: { paddingLeft: 0, paddingTop: 10, paddingBottom: 14, backgroundColor: 'transparent' },
  sectionHeaderPill: { alignSelf: 'flex-start', backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: '#333' },
  sectionHeaderText: { color: colors.textPrimary, fontWeight: '700', fontSize: 16 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  cardBody: { flex: 1, flexDirection: 'row', padding: 10, backgroundColor: 'transparent', borderRadius: 12 },
  thumbBox: { width: 190, height: 107, borderRadius: 8, overflow: 'hidden', position: 'relative' },
  thumbImg: { width: '100%', height: '100%' },
  progressBg: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.6)' },
  progressFill: { height: '100%', backgroundColor: '#FB7299' },
  infoBox: { flex: 1, paddingLeft: 16 },
  title: { color: colors.textPrimary, fontSize: 16, fontWeight: '600' },
  upRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 } as any,
  upAvatar: { width: 18, height: 18, borderRadius: 9 },
  upName: { color: colors.textSecondary, fontSize: 13 },
  deviceInfo: { marginTop: 6, color: '#444', fontSize: 12 },
  timeInfo: { marginTop: 4, color: colors.textSecondary, fontSize: 12 },
  listContent: { paddingBottom: 60 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyBox: { paddingVertical: 40, alignItems: 'center' },
  emptyText: { color: colors.textPrimary, fontSize: 14, marginBottom: 6 },
  emptySub: { color: colors.textSecondary, fontSize: 12 },
});
