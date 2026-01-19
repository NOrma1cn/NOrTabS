import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
  Text,
  Pressable,
  RefreshControl,
} from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/RootNavigator';
import { fetchPopularVideos } from '../api/bilibili';
import { useAuth } from '../auth/AuthContext';
import { VideoCard as VideoCardType } from '../types/video';
import { colors } from '../theme/colors';
import SmartImage from '@components/SmartImage';

type Navigation = NativeStackNavigationProp<RootStackParamList>;

const TAGS = ['全部', '动画', '科技', '游戏', '影视', '生活', 'Vlog', '鬼畜'];

export default function HomeScreen() {
  const navigation = useNavigation<Navigation>();
  const { authInfo } = useAuth();
  const [videos, setVideos] = useState<VideoCardType[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTag, setActiveTag] = useState<string>('全部');
  const [guestMode, setGuestMode] = useState(false);
  const [loginHold, setLoginHold] = useState(false);
  const [offline, setOffline] = useState(false);
  const [hasCheckedOnline, setHasCheckedOnline] = useState(false);
  const { width } = useWindowDimensions();
  const cardRefs = useRef<Record<string, View | null>>({});

  const loggedIn = authInfo?.isLogin ?? false;
  const effectiveLoggedIn = loggedIn && !guestMode && !loginHold && !offline;
  const isNarrow = width < 900;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchPopularVideos();
      setVideos(list);
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      setHasCheckedOnline(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    load();
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  const handlePressVideo = useCallback((video: VideoCardType) => {
    const ref = cardRefs.current[video.bvid];
    if (ref) {
      ref.measureInWindow((x, y, width, height) => {
        navigation.navigate('VideoDetail', {
          video,
          sourceLayout: { x, y, width, height }
        });
      });
    } else {
      navigation.navigate('VideoDetail', { video });
    }
  }, [navigation]);

  const filteredVideos = useMemo(() => {
    if (activeTag === '全部') return videos;
    return videos.filter((v) => v.tag === activeTag);
  }, [activeTag, videos]);

  return (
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
              <View
                style={styles.thumbnailBox}
                ref={(ref) => { cardRefs.current[item.bvid] = ref; }}
              >
                <SmartImage uri={item.cover} variant="cover" style={styles.thumbnailImg} />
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  contentColumn: {
    alignSelf: 'flex-end',
    width: '96%',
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
