import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  Text,
  Pressable,
  Image,
  RefreshControl,
} from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { fetchPopularVideos } from '../api/bilibili';
import { VideoCard as VideoCardType } from '../types/video';
import { colors } from '../theme/colors';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const TAGS = ['全部', '动画', '科技', '游戏', '影视', '生活', 'Vlog', '鬼畜'];

export default function HomeScreen() {
  const navigation = useNavigation<Navigation>();
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTag, setActiveTag] = useState<string>('全部');
  const { width } = useWindowDimensions();

  const isNarrow = width < 900;

  const ensureLandscape = useCallback(async () => {
    try {
      await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
    } catch {
      // ignore
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPopularVideos();
      setVideos(list);
    } catch (e) {
      console.warn('load popular error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    ensureLandscape();
    load();
  }, [ensureLandscape, load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const filteredVideos = useMemo(() => {
    if (activeTag === '全部') return videos;
    return videos.filter((v) => v.tag === activeTag);
  }, [activeTag, videos]);

  const handlePressVideo = (video: VideoCardType) => {
    navigation.navigate('VideoDetail', { video });
  };

  return (
    <View style={[styles.root, isNarrow && styles.rootNarrow]}>
      <View style={styles.sidebar}>
        <Pressable
          style={[styles.navItem, styles.navItemActive]}
          onPress={() => navigation.navigate('Home')}
        />
        <Pressable
          style={styles.navItem}
          onPress={() => navigation.navigate('Search')}
        />
        <View style={styles.navItem} />
        <View style={styles.navItemSpacer} />
        <Pressable
          style={styles.navItem}
          onPress={() => navigation.navigate('Account')}
        />
      </View>
      <View style={styles.mainContainer}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing || loading}
              onRefresh={onRefresh}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          <View style={styles.contentColumn}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.tagsRow}
              contentContainerStyle={styles.tagsContent}
            >
              {TAGS.map((tag) => (
                <Pressable
                  key={tag}
                  style={[styles.tag, activeTag === tag && styles.tagActive]}
                  onPress={() => setActiveTag(tag)}
                >
                  <Text style={[styles.tagText, activeTag === tag && styles.tagTextActive]}>{tag}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.videoGrid}>
              {filteredVideos.map((item) => (
                <Pressable
                  key={item.bvid}
                  style={styles.card}
                  onPress={() => handlePressVideo(item)}
                >
                  <View style={styles.thumbnailBox}>
                    <Image source={{ uri: item.cover }} style={styles.thumbnailImg} />
                    <View style={styles.durationPill}>
                      <Text style={styles.durationText}>{formatDuration(item.duration)}</Text>
                    </View>
                  </View>
                  <View style={styles.cardInfo}>
                    <View style={styles.avatar} />
                    <View style={styles.details}>
                      <Text style={styles.title} numberOfLines={2}>
                        {item.title}
                      </Text>
                      <View style={styles.metaRow}>
                        <Text style={styles.metaText} numberOfLines={1}>
                          {item.upName}
                        </Text>
                        <View style={styles.metaDot} />
                        <Text style={styles.metaText}>{formatCount(item.play)}播放</Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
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

function formatCount(value: number): string {
  if (value >= 100000000) return (value / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
  if (value >= 10000) return (value / 10000).toFixed(1).replace(/\.0$/, '') + '万';
  return String(value ?? 0);
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.background,
  },
  rootNarrow: {
    flexDirection: 'column',
  },
  sidebar: {
    width: 80,
    marginVertical: '2%',
    marginLeft: 16,
    marginRight: 16,
    backgroundColor: 'rgba(17,19,24,0.85)',
    borderRadius: 40,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    alignItems: 'center',
    paddingVertical: 30,
  },
  navItem: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginBottom: 24,
    backgroundColor: colors.surfaceMuted,
    opacity: 0.6,
  },
  navItemActive: {
    backgroundColor: colors.surface,
    opacity: 1,
  },
  navItemSpacer: {
    flex: 1,
  },
  mainContainer: {
    flex: 1,
    paddingVertical: '2%',
    paddingRight: 24,
  },
  contentColumn: {
    alignSelf: 'flex-end',
    width: '96%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    minWidth: 220,
  },
  searchIcon: {
    fontSize: 14,
    color: colors.textSecondary,
    marginRight: 8,
  },
  searchText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  dynamicIsland: {
    backgroundColor: '#000',
    borderRadius: 30,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    overflow: 'hidden',
  },
  dynamicIslandPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  islandIndicator: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  islandContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  islandAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    marginRight: 8,
  },
  islandTextCol: {
    flex: 1,
  },
  islandTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#fff',
  },
  islandSubtitle: {
    fontSize: 11,
    color: '#888',
  },
  waveBox: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 16,
    marginLeft: 10,
  },
  waveBar: {
    width: 3,
    marginHorizontal: 1,
    borderRadius: 2,
    backgroundColor: colors.accent,
    height: 10,
  },
  waveBarMiddle: {
    height: 14,
  },
  waveBarTall: {
    height: 18,
  },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.surfaceMuted,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  tagsRow: {
    marginBottom: 20,
  },
  tagsContent: {
    paddingRight: 24,
  },
  tag: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginRight: 12,
  },
  tagActive: {
    backgroundColor: colors.textPrimary,
  },
  tagText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  tagTextActive: {
    color: colors.background,
    fontWeight: '600',
  },
  videoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    rowGap: 24,
    columnGap: 18,
  },
  card: {
    width: '31%',
  },
  thumbnailBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    backgroundColor: '#333',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },
  durationPill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  durationText: {
    fontSize: 11,
    color: '#fff',
  },
  cardInfo: {
    flexDirection: 'row',
    marginTop: 10,
    columnGap: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceMuted,
  },
  details: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    lineHeight: 18,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  metaText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#555',
    marginHorizontal: 6,
  },
});
