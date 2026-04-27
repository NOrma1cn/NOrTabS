import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, Pressable, useWindowDimensions, Animated } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import SmartImage from '../components/SmartImage';
import { colors } from '../theme/colors';
import { fetchHistory, deleteHistoryItem } from '../api/bilibili';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { useGlobalPlayerActions } from '../context/GlobalPlayerContext';
import type { VideoCard } from '../types/video';

interface HistoryItemVM {
  id: string;
  bvid?: string;
  aid?: number;
  title: string;
  upName: string;
  cover: string;
  viewAt: number;
  progress: number;
  duration: number;
  device?: string;
  business: 'archive' | 'pgc' | 'live' | 'article' | 'article-list' | 'unknown';
  oid?: number;
  epid?: number;
  ssid?: number;
}

interface HistoryGroup {
  title: string;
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

function formatCount(num: number): string {
  if (num >= 100000000) return (num / 100000000).toFixed(1) + '亿';
  if (num >= 10000) return (num / 10000).toFixed(1) + '万';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
  return String(num);
}

function mapRaw(it: any): HistoryItemVM | null {
  const business = (it?.history?.business || it?.business || 'unknown') as HistoryItemVM['business'];
  const bvid = it?.bvid || it?.history?.bvid || '';
  const aid = Number(it?.aid || it?.history?.oid || 0);
  const oid = Number(it?.history?.oid || it?.oid || 0);
  const epid = Number(it?.history?.epid || it?.epid || 0);
  const ssid = Number(it?.kid || it?.season_id || 0);
  const viewAt = Number(it?.view_at || it?.history?.view_at || 0);

  const idCore = bvid || (aid > 0 ? `aid${aid}` : '') || (oid > 0 ? `oid${oid}` : '') || (epid > 0 ? `ep${epid}` : '') || (ssid > 0 ? `ss${ssid}` : 'unknown');
  const id = `${business}-${idCore}-${viewAt || 0}`;
  const title = String(it?.title || it?.show_title || it?.history?.title || '');
  const coverRaw = String(it?.cover || it?.pic || it?.cover_url || '');
  const cover = coverRaw ? toHttps(coverRaw) : 'https://i0.hdslb.com/bfs/face/member/noface.jpg';
  const upName = String(it?.author_name || it?.owner?.name || it?.upper?.name || it?.uname || '');
  const progress = Number(it?.progress || it?.history?.progress || 0);
  const duration = Number(it?.duration || it?.history?.duration || 0);
  const device = String(it?.history?.dt === 1 ? '手机' : it?.history?.dt === 2 ? '电脑' : it?.history?.dt === 3 ? 'PAD' : it?.history?.dt === 4 ? 'TV' : it?.history?.dt === 33 ? '车机' : '');

  if (!title || !viewAt) return null;
  return { id, bvid, aid, title, upName, cover, viewAt, progress, duration, device, business, oid, epid, ssid };
}

function getDeleteKid(item: HistoryItemVM): string {
  switch (item.business) {
    case 'archive': return `archive_${item.aid || item.oid}`;
    case 'pgc': return `pgc_${item.epid}`;
    case 'live': return `live_${item.oid}`;
    case 'article':
    case 'article-list': return `article_${item.oid}`;
    default: return '';
  }
}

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

function getBadgeInfo(business: HistoryItemVM['business']): { text: string; bg: string } | null {
  switch (business) {
    case 'pgc': return { text: '番剧', bg: 'rgba(78,156,255,0.9)' };
    case 'live': return { text: '直播', bg: 'rgba(251,114,153,0.9)' };
    case 'article':
    case 'article-list': return { text: '专栏', bg: 'rgba(100,180,100,0.9)' };
    default: return null;
  }
}

function getProgressText(item: HistoryItemVM): string {
  if (item.business === 'live') return '直播间';
  if (item.business === 'article' || item.business === 'article-list') return '阅读';
  if (item.device) return item.device;
  const pct = item.duration > 0 ? Math.round((item.progress / item.duration) * 100) : 0;
  if (pct >= 100) return '已看完';
  if (pct > 0) return '观看至 ' + pct + '%';
  return '刚开始看';
}

const HistoryCard = React.memo(function HistoryCard({ item, onPress, onDelete }: { item: HistoryItemVM; onPress: () => void; onDelete: () => void }) {
  const translateX = useRef(new Animated.Value(0)).current;
  const [showDelete, setShowDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const pan = useRef(new Animated.Value(0)).current;

  const handlePress = () => {
    if (showDelete) {
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start(() => setShowDelete(false));
    } else {
      onPress();
    }
  };

  const handleLongPress = () => {
    if (!showDelete) {
      Animated.spring(translateX, { toValue: -80, useNativeDriver: true }).start(() => setShowDelete(true));
    }
  };

  const handleDelete = () => {
    setIsDeleting(true);
    Animated.timing(translateX, { toValue: -160, duration: 200, useNativeDriver: true }).start(() => {
      onDelete();
    });
  };

  const badgeInfo = getBadgeInfo(item.business);
  const progressText = getProgressText(item);
  const progressWidth = item.duration > 0 ? Math.min(100, (item.progress / item.duration) * 100) : 0;

  if (isDeleting) return null;

  return (
    <View style={styles.cardWrapper}>
      <Animated.View style={[styles.card, { transform: [{ translateX }] }]}>
        <Pressable onPress={handlePress} onLongPress={handleLongPress} style={styles.cardPressable}>
          <View style={styles.thumbBox}>
            <SmartImage uri={item.cover} variant="cover" style={styles.thumbImg} />
            {badgeInfo && <View style={[styles.badge, { backgroundColor: badgeInfo.bg }]}><Text style={styles.badgeText}>{badgeInfo.text}</Text></View>}
            {item.business === 'archive' && progressWidth > 0 && progressWidth < 100 && (
              <View style={styles.progressBar}><View style={[styles.progressFill, { width: `${progressWidth}%`}]} /></View>
            )}
            <View style={styles.durationBadge}><Text style={styles.durationText}>{formatDuration(item.duration)}</Text></View>
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
            <View style={styles.upRow}>
              <SmartImage uri={item.cover} variant="avatar" style={styles.upAvatar} />
              <Text style={styles.upName} numberOfLines={1}>{item.upName}</Text>
            </View>
            <Text style={styles.metaText}>{progressText} · {formatCount(item.progress || 0)}</Text>
          </View>
        </Pressable>
      </Animated.View>
      <Animated.View style={[styles.deleteZone, { transform: [{ translateX }] }]}>
        <Pressable onPress={handleDelete} style={styles.deleteBtn}>
          <Text style={styles.deleteText}>删除</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
});

const SectionHeader = React.memo(function SectionHeader({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
});

export default function HistoryScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { openVideo } = useGlobalPlayerActions();
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<HistoryItemVM[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const pageRef = useRef(1);
  const deletingIds = useRef<Set<string>>(new Set());

  const loadPage = useCallback(async (pn: number) => {
    try {
      if (pn === 1) {
        setLoading(true);
        setError(null);
      } else {
        setLoadingMore(true);
      }
      const list: any[] = await fetchHistory(pn, 30, 'all');
      const mapped = list.map(mapRaw).filter(Boolean) as HistoryItemVM[];

      const withLabels = mapped.map(it => ({
        ...it,
        dateLabel: formatDateLabel(it.viewAt),
        timeHM: formatTimeHM(it.viewAt),
      }));

      if (pn === 1) {
        setItems(withLabels);
      } else {
        setItems(prev => [...prev, ...withLabels]);
      }

      setHasMore(mapped.length >= 30);
      pageRef.current = pn;
    } catch (e: any) {
      setError(e?.message || '加载失败');
      if (pn === 1) setItems([]);
    } finally {
      if (pn === 1) setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadPage(1);
  }, [loadPage]);

  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      loadPage(pageRef.current + 1);
    }
  }, [loadingMore, hasMore, loadPage]);

  const handleNavigate = useCallback((item: HistoryItemVM) => {
    if (item.business === 'archive' && item.bvid) {
      const video: VideoCard = {
        bvid: item.bvid || '',
        aid: item.aid || 0,
        title: item.title,
        cover: item.cover,
        upName: item.upName,
        play: item.progress || 0,
        danmaku: 0,
        duration: item.duration,
        publishDate: String(item.viewAt),
      };
      openVideo(video);
    } else if (item.business === 'pgc' && item.epid) {
      navigation.navigate('BangumiDetail', { ep_id: item.epid });
    } else if (item.business === 'live' && item.oid) {
      navigation.navigate('LiveRoom', { roomid: item.oid });
    } else if ((item.business === 'article' || item.business === 'article-list') && item.oid) {
      navigation.navigate('Article', { cvId: item.oid });
    }
  }, [navigation]);

  const handleDelete = useCallback(async (item: HistoryItemVM) => {
    if (deletingIds.current.has(item.id)) return;
    deletingIds.current.add(item.id);

    setItems(prev => prev.filter(i => i.id !== item.id));

    const kid = getDeleteKid(item);
    if (kid) {
      try {
        const csrf = '';
        await deleteHistoryItem(kid, csrf);
      } catch (e) {
        console.error('[HistoryScreen] Delete API failed:', e);
      }
    }
  }, []);

  const groups = useMemo(() => {
    const groupMap = new Map<string, HistoryItemVM[]>();
    items.forEach(item => {
      const dateLabel = formatDateLabel(item.viewAt);
      if (!groupMap.has(dateLabel)) {
        groupMap.set(dateLabel, []);
      }
      groupMap.get(dateLabel)?.push(item);
    });
    return Array.from(groupMap.entries()).map(([title, data]) => ({ title, data }));
  }, [items]);

  const flatData = useMemo(() => {
    const result: Array<{ type: 'header'; title: string } | { type: 'item'; item: HistoryItemVM }> = [];
    groups.forEach(group => {
      result.push({ type: 'header', title: group.title });
      group.data.forEach(item => {
        result.push({ type: 'item', item });
      });
    });
    return result;
  }, [groups]);

  const keyExtractor = useCallback((item: { type: string; title?: string; item?: HistoryItemVM }) => {
    if (item.type === 'header') return `header-${item.title}`;
    return item.item?.id || '';
  }, []);

  const renderItem = useCallback(({ item }: { item: { type: string; title?: string; item?: HistoryItemVM } }) => {
    if (item.type === 'header') {
      return <SectionHeader title={item.title!} />;
    }
    return (
      <HistoryCard
        item={item.item!}
        onPress={() => handleNavigate(item.item!)}
        onDelete={() => handleDelete(item.item!)}
      />
    );
  }, [handleNavigate, handleDelete]);

  if (loading) {
    return (
      <View style={styles.root}>
        <View style={styles.centerBox}>
          <ActivityIndicator color={colors.textSecondary} />
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.root}>
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>加载失败：{error}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlashList
        data={flatData}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoading}><ActivityIndicator size="small" color={colors.textSecondary} /></View>
          ) : !hasMore && items.length > 0 ? (
            <Text style={styles.footerText}>没有更多了</Text>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>暂无历史记录</Text>
            <Text style={styles.emptySubText}>观看视频后会出现在这里</Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: colors.textPrimary, fontSize: 14 },
  listContent: { paddingHorizontal: 20, paddingBottom: 60 },
  sectionHeader: { paddingVertical: 14, paddingTop: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  cardWrapper: { marginBottom: 16, position: 'relative', overflow: 'hidden' },
  deleteZone: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 80, backgroundColor: '#FF4757', justifyContent: 'center', alignItems: 'center' },
  deleteBtn: { padding: 16 },
  deleteText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  card: { flexDirection: 'row', backgroundColor: colors.background, height: 107, position: 'relative' },
  cardSwiped: { transform: [{ translateX: -80 }] },
  cardPressable: { flexDirection: 'row', height: '100%', flex: 1 },
  thumbBox: { width: 190, height: 107, position: 'relative' },
  thumbImg: { width: '100%', height: '100%' },
  badge: { position: 'absolute', top: 6, left: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  progressBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: 'rgba(0,0,0,0.6)' },
  progressFill: { height: '100%', backgroundColor: '#FB7299' },
  durationBadge: { position: 'absolute', right: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: 'rgba(0,0,0,0.7)' },
  durationText: { color: '#fff', fontSize: 11 },
  infoBox: { flex: 1, paddingLeft: 16, justifyContent: 'flex-start', paddingTop: 8, overflow: 'hidden' },
  title: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, lineHeight: 20 },
  upRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  upAvatar: { width: 18, height: 18, borderRadius: 9, marginRight: 6 },
  upName: { fontSize: 13, color: colors.textSecondary },
  metaText: { fontSize: 12, color: colors.textSecondary, marginTop: 6 },
  footerLoading: { paddingVertical: 20, alignItems: 'center' },
  footerText: { paddingVertical: 20, color: colors.textSecondary, fontSize: 13, textAlign: 'center' },
  emptyBox: { paddingVertical: 60, alignItems: 'center' },
  emptyText: { color: colors.textSecondary, fontSize: 14 },
  emptySubText: { color: colors.textSecondary, fontSize: 12, marginTop: 6 },
});
